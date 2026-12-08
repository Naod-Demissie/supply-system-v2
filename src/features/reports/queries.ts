import { db } from "@/lib/db";
import { getCachedActiveWarehouses } from "@/lib/cache";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import { Prisma, Role, SaleStatus, SupplierInvoiceStatus } from "@prisma/client";

export interface DateRangeFilter {
  dateFrom?: Date;
  dateTo?: Date;
}

function getProductName(p: {
  name?: string;
  brandName?: string | null;
  size?: string | null;
  genericName?: string | null;
  medicineDetails?: { genericName: string; strength?: string | null } | null;
}) {
  if (p.name) return p.name;
  const gen = p.medicineDetails?.genericName || p.genericName || "";
  return p.brandName ? `${p.brandName} (${gen})` : gen;
}

export async function getSalesReport(params: {
  warehouseId?: string;
  dateFrom?: Date;
  dateTo?: Date;
  soldById?: string;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  const effectiveSoldById = user.role === Role.SALES ? user.id : params.soldById;

  if (user.role === Role.SALES) {
    // Sales reps view their own sales performance across their van/sales
  } else if (params.warehouseId && params.warehouseId !== "ALL") {
    await assertWarehouseAccess(user, params.warehouseId);
  } else if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    throw new Error("Only Admin, System Admin, and Accountant can view aggregated reports across all warehouses");
  }

  const where: Prisma.SaleWhereInput = {
    status: SaleStatus.COMPLETED,
  };

  if (params.warehouseId && params.warehouseId !== "ALL" && user.role !== Role.SALES) {
    where.warehouseId = params.warehouseId;
  }

  if (effectiveSoldById) {
    where.soldById = effectiveSoldById;
  }

  if (params.soldById) {
    where.soldById = params.soldById;
  }

  if (params.dateFrom || params.dateTo) {
    where.soldAt = {};
    if (params.dateFrom) where.soldAt.gte = params.dateFrom;
    if (params.dateTo) where.soldAt.lte = params.dateTo;
  }

  const sales = await db.sale.findMany({
    where,
    include: {
      soldBy: { select: { id: true, name: true } },
      warehouse: { select: { id: true, name: true, code: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brandName: true,
              size: true,
              sku: true,
            },
          },
        },
      },
    },
    orderBy: { soldAt: "desc" },
  });

  let totalSubtotal = new Prisma.Decimal(0);
  let totalVat = new Prisma.Decimal(0);
  let totalGross = new Prisma.Decimal(0);
  let totalCollected = new Prisma.Decimal(0);
  let totalCredit = new Prisma.Decimal(0);

  const paymentBreakdown: Record<string, Prisma.Decimal> = {};
  const productSalesMap = new Map<
    string,
    { id: string; name: string; sku: string; quantity: number; revenue: Prisma.Decimal }
  >();

  for (const sale of sales) {
    totalSubtotal = totalSubtotal.plus(sale.subtotal);
    totalVat = totalVat.plus(sale.vatAmount);
    totalGross = totalGross.plus(sale.total);

    if (sale.paymentMethod !== "CREDIT") {
      const prev = paymentBreakdown[sale.paymentMethod] || new Prisma.Decimal(0);
      paymentBreakdown[sale.paymentMethod] = prev.plus(sale.amountPaid);
      totalCollected = totalCollected.plus(sale.amountPaid);
    }

    // Account for outstanding credit balance if sale was credit
    if (sale.amountDue && Number(sale.amountDue) > 0) {
      const creditDue = new Prisma.Decimal(sale.amountDue);
      totalCredit = totalCredit.plus(creditDue);
      const prevCredit = paymentBreakdown["CREDIT"] || new Prisma.Decimal(0);
      paymentBreakdown["CREDIT"] = prevCredit.plus(creditDue);
    }

    for (const item of sale.items) {
      const prodName = getProductName(item.product);
      const sku = item.product.sku || item.product.id.slice(-6);
      const existing = productSalesMap.get(item.productId);
      if (existing) {
        existing.quantity += item.quantity;
        existing.revenue = existing.revenue.plus(item.lineTotal);
      } else {
        productSalesMap.set(item.productId, {
          id: item.productId,
          name: prodName,
          sku,
          quantity: item.quantity,
          revenue: new Prisma.Decimal(item.lineTotal),
        });
      }
    }
  }

  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue.minus(a.revenue).toNumber())
    .slice(0, 10)
    .map((p) => ({
      ...p,
      revenue: p.revenue.toFixed(2),
    }));

  return {
    salesCount: sales.length,
    totalSubtotal: totalSubtotal.toFixed(2),
    totalVat: totalVat.toFixed(2),
    totalGross: totalGross.toFixed(2),
    totalCollected: totalCollected.toFixed(2),
    totalCredit: totalCredit.toFixed(2),
    paymentBreakdown: Object.fromEntries(
      Object.entries(paymentBreakdown).map(([m, val]) => [m, val.toFixed(2)])
    ),
    topProducts,
    sales: sales.map((s) => ({
      id: s.id,
      receiptNo: s.number,
      soldAt: s.soldAt,
      soldByName: s.soldBy.name,
      warehouseName: s.warehouse.name,
      subtotal: s.subtotal.toFixed(2),
      vatAmount: s.vatAmount.toFixed(2),
      total: s.total.toFixed(2),
      payments: [
        {
          method: s.paymentMethod,
          amount: s.total.toFixed(2),
        },
      ],
    })),
  };
}

export async function getProfitReport(params: {
  warehouseId?: string;
  dateFrom?: Date;
  dateTo?: Date;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    throw new Error("Profit reports are restricted to authorized staff");
  }

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Only Admin and System Admin can view aggregated profit across all warehouses");
  }

  const saleWhere: Prisma.SaleWhereInput = {
    status: SaleStatus.COMPLETED,
  };
  const expenseWhere: Prisma.ExpenseWhereInput = {};

  if (params.warehouseId && params.warehouseId !== "ALL") {
    saleWhere.warehouseId = params.warehouseId;
    expenseWhere.warehouseId = params.warehouseId;
  }

  if (params.dateFrom || params.dateTo) {
    saleWhere.soldAt = {};
    expenseWhere.expenseDate = {};
    if (params.dateFrom) {
      saleWhere.soldAt.gte = params.dateFrom;
      expenseWhere.expenseDate.gte = params.dateFrom;
    }
    if (params.dateTo) {
      saleWhere.soldAt.lte = params.dateTo;
      expenseWhere.expenseDate.lte = params.dateTo;
    }
  }

  const warehouseSql =
    params.warehouseId && params.warehouseId !== "ALL"
      ? Prisma.sql`AND s."warehouseId" = ${params.warehouseId}`
      : Prisma.empty;
  const dateFromSql = params.dateFrom
    ? Prisma.sql`AND s."soldAt" >= ${params.dateFrom}`
    : Prisma.empty;
  const dateToSql = params.dateTo
    ? Prisma.sql`AND s."soldAt" <= ${params.dateTo}`
    : Prisma.empty;

  const [salesGroups, cogsRows, expenseGroups, warehouses] = await Promise.all([
    db.sale.groupBy({
      by: ["warehouseId"],
      where: saleWhere,
      _sum: { subtotal: true },
    }),
    db.$queryRaw<Array<{ warehouseId: string; cogs: string }>>`
      SELECT s."warehouseId", COALESCE(SUM(si."unitCostSnapshot" * si."baseQuantity"), 0)::text AS cogs
      FROM "SaleItem" si
      INNER JOIN "Sale" s ON s."id" = si."saleId"
      WHERE s."status" = 'COMPLETED'
      ${warehouseSql}
      ${dateFromSql}
      ${dateToSql}
      GROUP BY s."warehouseId"
    `,
    db.expense.groupBy({
      by: ["warehouseId"],
      where: expenseWhere,
      _sum: { amount: true },
    }),
    getCachedActiveWarehouses(),
  ]);

  let totalRevenueExVat = new Prisma.Decimal(0);
  let totalCogs = new Prisma.Decimal(0);
  let totalExpenses = new Prisma.Decimal(0);

  // Group by warehouse
  const warehouseMap = new Map<
    string,
    {
      warehouseId: string;
      warehouseName: string;
      revenue: Prisma.Decimal;
      cogs: Prisma.Decimal;
      expenses: Prisma.Decimal;
    }
  >();

  for (const b of warehouses) {
    if (params.warehouseId && params.warehouseId !== "ALL" && b.id !== params.warehouseId) {
      continue;
    }
    warehouseMap.set(b.id, {
      warehouseId: b.id,
      warehouseName: b.name,
      revenue: new Prisma.Decimal(0),
      cogs: new Prisma.Decimal(0),
      expenses: new Prisma.Decimal(0),
    });
  }

  for (const group of salesGroups) {
    const rev = group._sum.subtotal ?? new Prisma.Decimal(0);
    totalRevenueExVat = totalRevenueExVat.plus(rev);
    const bEntry = warehouseMap.get(group.warehouseId);
    if (bEntry) {
      bEntry.revenue = bEntry.revenue.plus(rev);
    }
  }

  for (const row of cogsRows) {
    const cogs = new Prisma.Decimal(row.cogs);
    totalCogs = totalCogs.plus(cogs);
    const bEntry = warehouseMap.get(row.warehouseId);
    if (bEntry) {
      bEntry.cogs = bEntry.cogs.plus(cogs);
    }
  }

  for (const group of expenseGroups) {
    const amount = group._sum.amount ?? new Prisma.Decimal(0);
    totalExpenses = totalExpenses.plus(amount);
    const bEntry = warehouseMap.get(group.warehouseId);
    if (bEntry) {
      bEntry.expenses = bEntry.expenses.plus(amount);
    }
  }

  const grossProfit = totalRevenueExVat.minus(totalCogs);
  const netProfit = grossProfit.minus(totalExpenses);
  const grossMarginPct = totalRevenueExVat.gt(0)
    ? grossProfit.div(totalRevenueExVat).mul(100).toNumber()
    : 0;

  const branchBreakdown = Array.from(warehouseMap.values()).map((b) => {
    const bGrossProfit = b.revenue.minus(b.cogs);
    const bNetProfit = bGrossProfit.minus(b.expenses);
    const bGrossMargin = b.revenue.gt(0)
      ? bGrossProfit.div(b.revenue).mul(100).toNumber()
      : 0;

    return {
      warehouseId: b.warehouseId,
      warehouseName: b.warehouseName,
      revenue: b.revenue.toFixed(2),
      cogs: b.cogs.toFixed(2),
      grossProfit: bGrossProfit.toFixed(2),
      grossMarginPct: Number(bGrossMargin.toFixed(2)),
      expenses: b.expenses.toFixed(2),
      netProfit: bNetProfit.toFixed(2),
    };
  });

  return {
    revenueExVat: totalRevenueExVat.toFixed(2),
    cogs: totalCogs.toFixed(2),
    grossProfit: grossProfit.toFixed(2),
    grossMarginPct: Number(grossMarginPct.toFixed(2)),
    operatingExpenses: totalExpenses.toFixed(2),
    netProfit: netProfit.toFixed(2),
    branchBreakdown,
  };
}

export async function getInventoryValuationReport(params: { warehouseId?: string }) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Aggregated inventory valuation across all warehouses requires Admin access");
  }

  const where: Prisma.StockBatchWhereInput = {
    quantityOnHand: { gt: 0 },
  };

  if (params.warehouseId && params.warehouseId !== "ALL") {
    where.warehouseId = params.warehouseId;
  }

  const batches = await db.stockBatch.findMany({
    where,
    include: {
      product: {
        select: {
          id: true,
          name: true,
          brandName: true,
          sku: true,
          size: true,
        },
      },
      warehouse: { select: { id: true, name: true, code: true } },
    },
    orderBy: [{ warehouse: { name: "asc" } }, { product: { name: "asc" } }, { expiryDate: "asc" }],
  });

  let totalValuation = new Prisma.Decimal(0);
  let totalQuantity = 0;

  const items = batches.map((batch) => {
    const lineValuation = batch.unitCost.mul(batch.quantityOnHand);
    totalValuation = totalValuation.plus(lineValuation);
    totalQuantity += batch.quantityOnHand;

    return {
      id: batch.id,
      warehouseName: batch.warehouse.name,
      productId: batch.productId,
      productName: getProductName(batch.product),
      genericName: "",
      sku: batch.product.sku || batch.product.id.slice(-6),
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      quantityOnHand: batch.quantityOnHand,
      unitCost: batch.unitCost.toFixed(4),
      valuation: lineValuation.toFixed(2),
    };
  });

  return {
    totalQuantity,
    totalValuation: totalValuation.toFixed(2),
    items,
  };
}

export async function getExpiryReport(params: {
  warehouseId?: string;
  alertDays?: number;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Aggregated expiry reports across all warehouses require Admin access");
  }

  let alertDays = params.alertDays;
  if (!alertDays) {
    const setting = await db.setting.findFirst({
      select: { defaultExpiryAlertDays: true },
    });
    alertDays = setting?.defaultExpiryAlertDays ?? 90;
  }

  const now = new Date();
  const thresholdDate = new Date();
  thresholdDate.setDate(now.getDate() + alertDays);

  const where: Prisma.StockBatchWhereInput = {
    quantityOnHand: { gt: 0 },
    expiryDate: { lte: thresholdDate },
  };

  if (params.warehouseId && params.warehouseId !== "ALL") {
    where.warehouseId = params.warehouseId;
  }

  const batches = await db.stockBatch.findMany({
    where,
    include: {
      product: {
        select: {
          id: true,
          name: true,
          brandName: true,
          sku: true,
          size: true,
        },
      },
      warehouse: { select: { id: true, name: true, code: true } },
    },
    orderBy: { expiryDate: "asc" },
  });

  let totalValueAtRisk = new Prisma.Decimal(0);
  let expiredCount = 0;
  let expiringSoonCount = 0;

  const items = batches.map((batch) => {
    const valueAtRisk = batch.unitCost.mul(batch.quantityOnHand);
    totalValueAtRisk = totalValueAtRisk.plus(valueAtRisk);

    const isExpired = batch.expiryDate < now;
    if (isExpired) {
      expiredCount++;
    } else {
      expiringSoonCount++;
    }

    const diffMs = batch.expiryDate.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    return {
      id: batch.id,
      warehouseName: batch.warehouse.name,
      productId: batch.productId,
      productName: getProductName(batch.product),
      genericName: "",
      sku: batch.product.sku || batch.product.id.slice(-6),
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      daysRemaining,
      isExpired,
      quantityOnHand: batch.quantityOnHand,
      unitCost: batch.unitCost.toFixed(4),
      valueAtRisk: valueAtRisk.toFixed(2),
    };
  });

  return {
    alertDays,
    expiredCount,
    expiringSoonCount,
    totalBatches: batches.length,
    totalValueAtRisk: totalValueAtRisk.toFixed(2),
    items,
  };
}

export async function getLowStockReport(params: { warehouseId?: string }) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Aggregated low stock report across all warehouses requires Admin access");
  }

  const branchProductWhere: Prisma.WarehouseProductWhereInput = {
    isListed: true,
  };

  if (params.warehouseId && params.warehouseId !== "ALL") {
    branchProductWhere.warehouseId = params.warehouseId;
  }

  const now = new Date();
  const [warehouseProducts, batchGroups] = await Promise.all([
    db.warehouseProduct.findMany({
      where: branchProductWhere,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            brandName: true,
            sku: true,
            size: true,
            category: { select: { name: true } },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    }),
    db.stockBatch.groupBy({
      by: ["warehouseId", "productId"],
      where: {
        quantityOnHand: { gt: 0 },
        expiryDate: { gt: now },
        ...(params.warehouseId && params.warehouseId !== "ALL"
          ? { warehouseId: params.warehouseId }
          : {}),
      },
      _sum: { quantityOnHand: true },
    }),
  ]);

  const onHandMap = new Map<string, number>();
  for (const b of batchGroups) {
    onHandMap.set(
      `${b.warehouseId}:${b.productId}`,
      b._sum.quantityOnHand ?? 0
    );
  }

  const lowStockItems = [];

  for (const bp of warehouseProducts) {
    const key = `${bp.warehouseId}:${bp.productId}`;
    const onHand = onHandMap.get(key) || 0;

    if (onHand <= bp.reorderLevel) {
      lowStockItems.push({
        id: bp.id,
        warehouseName: bp.warehouse.name,
        productId: bp.productId,
        productName: getProductName(bp.product),
        genericName: "",
        sku: bp.product.sku || bp.product.id.slice(-6),
        categoryName: bp.product.category?.name || "Uncategorized",
        onHand,
        reorderLevel: bp.reorderLevel,
        deficit: Math.max(0, bp.reorderLevel - onHand),
      });
    }
  }

  return {
    totalLowStock: lowStockItems.length,
    items: lowStockItems.sort((a, b) => b.deficit - a.deficit),
  };
}

export async function getPayablesReport(params: { warehouseId?: string }) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    throw new Error("Payables reports are restricted to authorized staff");
  }

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Aggregated payables across all warehouses require Admin access");
  }

  const where: Prisma.SupplierInvoiceWhereInput = {
    status: { in: [SupplierInvoiceStatus.UNPAID, SupplierInvoiceStatus.PARTIALLY_PAID] },
  };

  if (params.warehouseId && params.warehouseId !== "ALL") {
    where.warehouseId = params.warehouseId;
  }

  const invoices = await db.supplierInvoice.findMany({
    where,
    include: {
      supplier: { select: { id: true, name: true, phone: true } },
      warehouse: { select: { id: true, name: true, code: true } },
    },
    orderBy: { dueDate: "asc" },
  });

  const now = new Date();
  let totalBalanceDue = new Prisma.Decimal(0);
  let overdueCount = 0;

  const items = invoices.map((inv) => {
    const balanceDue = inv.amount.minus(inv.paidAmount);
    totalBalanceDue = totalBalanceDue.plus(balanceDue);

    const isOverdue = inv.dueDate ? inv.dueDate < now : false;
    if (isOverdue) overdueCount++;

    return {
      id: inv.id,
      invoiceNo: inv.invoiceNo,
      warehouseName: inv.warehouse.name,
      supplierName: inv.supplier.name,
      supplierPhone: inv.supplier.phone,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      amount: inv.amount.toFixed(2),
      paidAmount: inv.paidAmount.toFixed(2),
      balanceDue: balanceDue.toFixed(2),
      status: inv.status,
      isOverdue,
    };
  });

  return {
    totalInvoices: invoices.length,
    overdueCount,
    totalBalanceDue: totalBalanceDue.toFixed(2),
    items,
  };
}

export async function getCreditReceivableReport(params: { warehouseId?: string }) {
  const user = await requireActiveUser();
  requirePermission(user, "report:view");

  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    throw new Error("Credit receivable reports are restricted to authorized staff");
  }

  if (params.warehouseId && params.warehouseId !== "ALL") {
    assertWarehouseAccess(user, params.warehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) {
    throw new Error("Aggregated credit receivables across all warehouses require Admin access");
  }

  const where: Prisma.CustomerWhereInput = {
    balance: { gt: 0 },
  };

  const accounts = await db.customer.findMany({
    where,
    include: {
      route: { select: { name: true } },
      payments: {
        orderBy: { receivedAt: "desc" },
        take: 1,
        select: { receivedAt: true, amount: true },
      },
    },
    orderBy: { balance: "desc" },
  });

  const now = new Date();
  let totalReceivable = new Prisma.Decimal(0);

  const items = accounts.map((acc) => {
    totalReceivable = totalReceivable.plus(acc.balance);
    const lastPayment = acc.payments[0] || null;
    const daysSincePayment = lastPayment
      ? Math.floor((now.getTime() - lastPayment.receivedAt.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    return {
      id: acc.id,
      name: acc.businessName,
      phone: acc.phone,
      warehouseName: acc.route?.name || "-",
      balance: acc.balance.toFixed(2),
      lastPaymentDate: lastPayment?.receivedAt || null,
      lastPaymentAmount: lastPayment ? lastPayment.amount.toFixed(2) : null,
      daysSincePayment,
    };
  });

  return {
    totalAccounts: accounts.length,
    totalReceivable: totalReceivable.toFixed(2),
    items,
  };
}
