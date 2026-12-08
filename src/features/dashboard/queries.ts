import { db } from "@/lib/db";
import { getCachedActiveWarehouses } from "@/lib/cache";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import {
  Prisma,
  Role,
  SaleStatus,
  PurchaseOrderStatus,
  SupplierInvoiceStatus,
} from "@prisma/client";

export type SalesTrendPeriod = "week" | "month" | "quarter";

export type SalesTrendPoint = {
  date: string;
  fullDate: string;
  sales: number;
};

function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getSalesTrendStartDate(period: SalesTrendPeriod, now: Date): Date {
  if (period === "week") {
    const diffToMonday = (now.getDay() + 6) % 7;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
  }
  if (period === "month") {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
  return new Date(now.getFullYear(), quarterStartMonth, 1);
}

function getWeekBucketStart(date: Date, minDate: Date): Date {
  const diffToMonday = (date.getDay() + 6) % 7;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - diffToMonday);
  return monday < minDate
    ? new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())
    : monday;
}

export function buildSalesTrendData(
  sales: Array<{ soldAt: Date; total: Prisma.Decimal }>,
  period: SalesTrendPeriod,
  now: Date
): SalesTrendPoint[] {
  const startDate = getSalesTrendStartDate(period, now);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const bucketMap = new Map<string, number>();

  if (period === "quarter") {
    let cursor = getWeekBucketStart(startDate, startDate);
    while (cursor <= endOfToday) {
      bucketMap.set(formatLocalDateKey(cursor), 0);
      const nextMondayOffset = cursor.getDay() === 1 ? 7 : ((8 - cursor.getDay()) % 7) || 7;
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + nextMondayOffset);
    }

    for (const s of sales) {
      const bucketDate = getWeekBucketStart(s.soldAt, startDate);
      const key = formatLocalDateKey(bucketDate);
      bucketMap.set(key, (bucketMap.get(key) || 0) + s.total.toNumber());
    }
  } else {
    const cursor = new Date(startDate);
    while (cursor <= endOfToday) {
      bucketMap.set(formatLocalDateKey(cursor), 0);
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const s of sales) {
      const key = formatLocalDateKey(s.soldAt);
      if (bucketMap.has(key)) {
        bucketMap.set(key, (bucketMap.get(key) || 0) + s.total.toNumber());
      }
    }
  }

  return Array.from(bucketMap.entries()).map(([date, totalSales]) => ({
    date: date.slice(5),
    fullDate: date,
    sales: Math.round(totalSales * 100) / 100,
  }));
}

export async function getDashboardSalesTrend(
  period: SalesTrendPeriod,
  selectedWarehouseId?: string
): Promise<SalesTrendPoint[]> {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");

  if (selectedWarehouseId && selectedWarehouseId !== "ALL") {
    await assertWarehouseAccess(user, selectedWarehouseId);
  } else if (user.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Access denied");
  }

  const now = new Date();
  const startDate = getSalesTrendStartDate(period, now);

  const sales = await db.sale.findMany({
    where: {
      status: SaleStatus.COMPLETED,
      ...(selectedWarehouseId && selectedWarehouseId !== "ALL"
        ? { warehouseId: selectedWarehouseId }
        : {}),
      soldAt: { gte: startDate },
    },
    select: { soldAt: true, total: true },
    orderBy: { soldAt: "asc" },
  });

  return buildSalesTrendData(sales, period, now);
}

export async function getSystemAdminDashboardData(selectedWarehouseId?: string) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");
  if (user.role !== Role.SYSTEM_ADMIN) {
    throw new Error("Access denied");
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfWeek = getSalesTrendStartDate("week", now);

  const thresholdDate = new Date(now);
  thresholdDate.setDate(now.getDate() + 90);

  const warehouseFilter: Prisma.SaleWhereInput = {
    status: SaleStatus.COMPLETED,
    ...(selectedWarehouseId && selectedWarehouseId !== "ALL"
      ? { warehouseId: selectedWarehouseId }
      : {}),
  };

  const isAllWarehouses = !selectedWarehouseId || selectedWarehouseId === "ALL";
  const batchWarehouseFilter = !isAllWarehouses
    ? { warehouseId: selectedWarehouseId }
    : {};

  // Run all independent top-level dashboard queries concurrently in one round trip
  const [
    todaySalesAgg,
    pastWeekSales,
    allBranchSalesGroups,
    allBranchCogsRows,
    monthExpensesAgg,
    expiringSoonCount,
    lowStockBranches,
    batchGroups,
    unpaidInvoices,
    creditAccountsAgg,
    activeWarehouses,
  ] = await Promise.all([
    // 1. Today's sales aggregation (done in DB)
    db.sale.aggregate({
      where: {
        ...warehouseFilter,
        soldAt: { gte: startOfToday },
      },
      _sum: { total: true },
      _count: true,
    }),

    // 2. This week's sales trend
    db.sale.findMany({
      where: {
        ...warehouseFilter,
        soldAt: { gte: startOfWeek },
      },
      select: { soldAt: true, total: true },
      orderBy: { soldAt: "asc" },
    }),

    // 3. Month's Sales grouped by warehouse in DB (covers both summary & branch comparison)
    db.sale.groupBy({
      by: ["warehouseId"],
      where: {
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startOfMonth },
      },
      _sum: { subtotal: true, total: true },
      _count: { id: true },
    }),

    // 4. Month's COGS grouped by warehouse in DB
    db.$queryRaw<Array<{ warehouseId: string; cogs: string }>>`
      SELECT s."warehouseId", COALESCE(SUM(si."unitCostSnapshot" * si."baseQuantity"), 0)::text AS cogs
      FROM "SaleItem" si
      INNER JOIN "Sale" s ON s."id" = si."saleId"
      WHERE s."status" = 'COMPLETED' AND s."soldAt" >= ${startOfMonth}
      GROUP BY s."warehouseId"
    `,

    // 5. Month's Expenses aggregation (done in DB)
    db.expense.aggregate({
      where: {
        ...batchWarehouseFilter,
        expenseDate: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),

    // 6. Alerts: Expiring soon (within 90 days) count (done in DB)
    db.stockBatch.count({
      where: {
        quantityOnHand: { gt: 0 },
        expiryDate: { lte: thresholdDate },
        ...batchWarehouseFilter,
      },
    }),

    // 7. Low stock warehouse products
    db.warehouseProduct.findMany({
      where: {
        isListed: true,
        ...batchWarehouseFilter,
      },
      select: {
        warehouseId: true,
        productId: true,
        reorderLevel: true,
      },
    }),

    // 8. Active non-expired stock batches grouped in DB
    db.stockBatch.groupBy({
      by: ["warehouseId", "productId"],
      where: {
        quantityOnHand: { gt: 0 },
        expiryDate: { gt: now },
        ...batchWarehouseFilter,
      },
      _sum: { quantityOnHand: true },
    }),

    // 9. Unpaid Supplier Invoices (Payables)
    db.supplierInvoice.findMany({
      where: {
        status: { in: [SupplierInvoiceStatus.UNPAID, SupplierInvoiceStatus.PARTIALLY_PAID] },
        ...batchWarehouseFilter,
      },
      select: { amount: true, paidAmount: true },
    }),

    // 10. Credit Receivable aggregation (done in DB)
    db.customer.aggregate({
      where: {
        balance: { gt: 0 },
      },
      _sum: { balance: true },
    }),

    // 11. Multi-Warehouse list (cached)
    getCachedActiveWarehouses(),
  ]);

  const todayGrossSales = todaySalesAgg._sum.total ?? new Prisma.Decimal(0);
  const todaySalesCount = todaySalesAgg._count;

  // Process this week's trend
  const trendData = buildSalesTrendData(pastWeekSales, "week", now);

  // Build per-warehouse COGS lookup
  const cogsByWarehouse = new Map<string, Prisma.Decimal>();
  for (const row of allBranchCogsRows) {
    cogsByWarehouse.set(row.warehouseId, new Prisma.Decimal(row.cogs));
  }

  // Process Month's Profit and Multi-Warehouse Comparison from DB aggregates
  let monthRevenueExVat = new Prisma.Decimal(0);
  let monthCogs = new Prisma.Decimal(0);

  const branchSalesMap = new Map<
    string,
    {
      salesCount: number;
      grossSales: Prisma.Decimal;
      grossProfit: Prisma.Decimal;
    }
  >();

  for (const group of allBranchSalesGroups) {
    const subtotal = group._sum.subtotal ?? new Prisma.Decimal(0);
    const total = group._sum.total ?? new Prisma.Decimal(0);
    const cogs = cogsByWarehouse.get(group.warehouseId) ?? new Prisma.Decimal(0);

    branchSalesMap.set(group.warehouseId, {
      salesCount: group._count.id,
      grossSales: total,
      grossProfit: subtotal.minus(cogs),
    });

    if (isAllWarehouses || group.warehouseId === selectedWarehouseId) {
      monthRevenueExVat = monthRevenueExVat.plus(subtotal);
      monthCogs = monthCogs.plus(cogs);
    }
  }

  const monthExpensesTotal = monthExpensesAgg._sum.amount ?? new Prisma.Decimal(0);
  const monthGrossProfit = monthRevenueExVat.minus(monthCogs);
  const monthNetProfit = monthGrossProfit.minus(monthExpensesTotal);

  // Process Low Stock alerts
  const onHandMap = new Map<string, number>();
  for (const b of batchGroups) {
    onHandMap.set(
      `${b.warehouseId}:${b.productId}`,
      b._sum.quantityOnHand ?? 0
    );
  }

  const lowStockProductIds = new Set<string>();
  for (const bp of lowStockBranches) {
    const onHand = onHandMap.get(`${bp.warehouseId}:${bp.productId}`) || 0;
    if (onHand <= bp.reorderLevel) {
      lowStockProductIds.add(bp.productId);
    }
  }
  const lowStockCount = lowStockProductIds.size;

  // Process Payables & Receivables
  let totalPayables = new Prisma.Decimal(0);
  for (const inv of unpaidInvoices) {
    totalPayables = totalPayables.plus(inv.amount.minus(inv.paidAmount));
  }

  const totalReceivable = creditAccountsAgg._sum.balance ?? new Prisma.Decimal(0);

  const branchStats = activeWarehouses.map((b) => {
    const stats = branchSalesMap.get(b.id);
    return {
      id: b.id,
      name: b.name,
      code: b.code || "",
      salesCount: stats?.salesCount || 0,
      grossSales: (stats?.grossSales || new Prisma.Decimal(0)).toFixed(2),
      grossProfit: (stats?.grossProfit || new Prisma.Decimal(0)).toFixed(2),
    };
  });

  return {
    todayGrossSales: todayGrossSales.toFixed(2),
    todaySalesCount,
    trendData,
    monthRevenueExVat: monthRevenueExVat.toFixed(2),
    monthNetProfit: monthNetProfit.toFixed(2),
    monthGrossMarginPct: monthRevenueExVat.gt(0)
      ? Math.round(monthGrossProfit.div(monthRevenueExVat).mul(100).toNumber() * 10) / 10
      : 0,
    expiringSoonCount,
    lowStockCount,
    totalPayables: totalPayables.toFixed(2),
    totalReceivable: totalReceivable.toFixed(2),
    branchStats,
  };
}

export async function getAdminDashboardData(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");
  assertWarehouseAccess(user, warehouseId);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfWeek = getSalesTrendStartDate("week", now);

  const thresholdDate = new Date(now);
  thresholdDate.setDate(now.getDate() + 90);

  const warehouseFilter: Prisma.SaleWhereInput = {
    warehouseId,
    status: SaleStatus.COMPLETED,
  };

  const [
    todaySalesAgg,
    pastWeekSales,
    monthSalesAgg,
    monthCogsRows,
    monthExpensesAgg,
    expiringSoonCount,
    warehouseProducts,
    batchGroups,
    unpaidInvoices,
    creditAccountsAgg,
  ] = await Promise.all([
    db.sale.aggregate({
      where: { ...warehouseFilter, soldAt: { gte: startOfToday } },
      _sum: { total: true },
      _count: true,
    }),
    db.sale.findMany({
      where: { ...warehouseFilter, soldAt: { gte: startOfWeek } },
      select: { soldAt: true, total: true },
      orderBy: { soldAt: "asc" },
    }),
    db.sale.aggregate({
      where: { ...warehouseFilter, soldAt: { gte: startOfMonth } },
      _sum: { subtotal: true },
    }),
    db.$queryRaw<Array<{ cogs: string }>>`
      SELECT COALESCE(SUM(si."unitCostSnapshot" * si."baseQuantity"), 0)::text AS cogs
      FROM "SaleItem" si
      INNER JOIN "Sale" s ON s."id" = si."saleId"
      WHERE s."warehouseId" = ${warehouseId}
        AND s."status" = 'COMPLETED'
        AND s."soldAt" >= ${startOfMonth}
    `,
    db.expense.aggregate({
      where: { warehouseId, expenseDate: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    db.stockBatch.count({
      where: {
        warehouseId,
        quantityOnHand: { gt: 0 },
        expiryDate: { lte: thresholdDate },
      },
    }),
    db.warehouseProduct.findMany({
      where: { warehouseId, isListed: true },
      select: { productId: true, reorderLevel: true },
    }),
    db.stockBatch.groupBy({
      by: ["productId"],
      where: { warehouseId, quantityOnHand: { gt: 0 }, expiryDate: { gt: now } },
      _sum: { quantityOnHand: true },
    }),
    db.supplierInvoice.findMany({
      where: {
        warehouseId,
        status: { in: [SupplierInvoiceStatus.UNPAID, SupplierInvoiceStatus.PARTIALLY_PAID] },
      },
      select: { amount: true, paidAmount: true },
    }),
    db.customer.aggregate({
      where: { balance: { gt: 0 } },
      _sum: { balance: true },
    }),
  ]);

  const todayGrossSales = todaySalesAgg._sum.total ?? new Prisma.Decimal(0);
  const todaySalesCount = todaySalesAgg._count;

  const trendData = buildSalesTrendData(pastWeekSales, "week", now);

  const monthRevenueExVat = monthSalesAgg._sum.subtotal ?? new Prisma.Decimal(0);
  const monthCogs = new Prisma.Decimal(monthCogsRows[0]?.cogs ?? 0);

  const monthExpensesTotal = monthExpensesAgg._sum.amount ?? new Prisma.Decimal(0);
  const monthGrossProfit = monthRevenueExVat.minus(monthCogs);
  const monthNetProfit = monthGrossProfit.minus(monthExpensesTotal);

  const onHandMap = new Map<string, number>();
  for (const b of batchGroups) {
    onHandMap.set(b.productId, b._sum.quantityOnHand ?? 0);
  }

  let lowStockCount = 0;
  for (const bp of warehouseProducts) {
    const onHand = onHandMap.get(bp.productId) || 0;
    if (onHand <= bp.reorderLevel) lowStockCount++;
  }

  let totalPayables = new Prisma.Decimal(0);
  for (const inv of unpaidInvoices) {
    totalPayables = totalPayables.plus(inv.amount.minus(inv.paidAmount));
  }

  const totalReceivable = creditAccountsAgg._sum.balance ?? new Prisma.Decimal(0);

  return {
    todayGrossSales: todayGrossSales.toFixed(2),
    todaySalesCount,
    trendData,
    monthRevenueExVat: monthRevenueExVat.toFixed(2),
    monthNetProfit: monthNetProfit.toFixed(2),
    monthGrossMarginPct: monthRevenueExVat.gt(0)
      ? Math.round(monthGrossProfit.div(monthRevenueExVat).mul(100).toNumber() * 10) / 10
      : 0,
    expiringSoonCount,
    lowStockCount,
    totalPayables: totalPayables.toFixed(2),
    totalReceivable: totalReceivable.toFixed(2),
  };
}

export async function getStoreKeeperDashboardData(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");
  assertWarehouseAccess(user, warehouseId);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thresholdDate = new Date(now);
  thresholdDate.setDate(now.getDate() + 90);

  const [todaySalesCount, pendingPoCount, expiringBatches, totalExpiringBatchesCount, warehouseProducts, liveBatches] =
    await Promise.all([
      db.sale.count({
        where: { warehouseId, status: SaleStatus.COMPLETED, soldAt: { gte: startOfToday } },
      }),
      db.purchaseOrder.count({
        where: {
          warehouseId,
          status: { in: [PurchaseOrderStatus.SENT, PurchaseOrderStatus.PARTIALLY_RECEIVED] },
        },
      }),
      db.stockBatch.findMany({
        where: {
          warehouseId,
          quantityOnHand: { gt: 0 },
          expiryDate: { lte: thresholdDate },
        },
        select: {
          id: true,
          batchNumber: true,
          expiryDate: true,
          quantityOnHand: true,
          product: {
            select: {
              name: true,
              brandName: true,
              size: true,
              baseUnitName: true,
            },
          },
        },
        orderBy: { expiryDate: "asc" },
        take: 10,
      }),
      db.stockBatch.count({
        where: {
          warehouseId,
          quantityOnHand: { gt: 0 },
          expiryDate: { lte: thresholdDate },
        },
      }),
      db.warehouseProduct.findMany({
        where: { warehouseId, isListed: true },
        select: {
          productId: true,
          reorderLevel: true,
          product: {
            select: {
              name: true,
              brandName: true,
              size: true,
              baseUnitName: true,
            },
          },
        },
      }),
      db.stockBatch.groupBy({
        by: ["productId"],
        where: { warehouseId, quantityOnHand: { gt: 0 }, expiryDate: { gt: now } },
        _sum: { quantityOnHand: true },
      }),
    ]);

  const onHandMap = new Map<string, number>();
  for (const b of liveBatches) {
    onHandMap.set(b.productId, b._sum.quantityOnHand ?? 0);
  }

  const lowStockItems = [];
  for (const bp of warehouseProducts) {
    const onHand = onHandMap.get(bp.productId) || 0;
    if (onHand <= bp.reorderLevel) {
      lowStockItems.push({
        productId: bp.productId,
        name: bp.product.name,
        genericName: "",
        strength: bp.product.size || null,
        dosageForm: null,
        baseUnitName: bp.product.baseUnitName,
        onHand,
        reorderLevel: bp.reorderLevel,
      });
    }
  }

  // Notice: Absolutely ZERO cost, cogs, or profit data is returned here.
  return {
    todaySalesCount,
    pendingPoCount,
    lowStockCount: lowStockItems.length,
    expiringSoonCount: totalExpiringBatchesCount,
    lowStockItems: lowStockItems.slice(0, 10),
    expiringBatches: expiringBatches.map((b) => ({
      id: b.id,
      productName: b.product.name,
      genericName: "",
      strength: b.product.size || null,
      dosageForm: null,
      baseUnitName: b.product.baseUnitName,
      batchNumber: b.batchNumber,
      expiryDate: b.expiryDate,
      quantityOnHand: b.quantityOnHand,
      isExpired: b.expiryDate < now,
    })),
  };
}

export async function getSalesDashboardData(userId: string, warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");
  assertWarehouseAccess(user, warehouseId);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const groupedTodaySales = await db.sale.groupBy({
    by: ["paymentMethod"],
    where: {
      soldById: userId,
      warehouseId,
      status: SaleStatus.COMPLETED,
      soldAt: { gte: startOfToday },
    },
    _sum: { amountPaid: true },
    _count: { id: true },
  });

  let todaySalesCount = 0;
  let todayGrossPaid = new Prisma.Decimal(0);
  let todayCashPaid = new Prisma.Decimal(0);
  let todayDigitalPaid = new Prisma.Decimal(0);

  for (const s of groupedTodaySales) {
    const paid = s._sum.amountPaid ?? new Prisma.Decimal(0);
    todaySalesCount += s._count.id;
    todayGrossPaid = todayGrossPaid.plus(paid);
    if (s.paymentMethod === "CASH") {
      todayCashPaid = todayCashPaid.plus(paid);
    } else if (s.paymentMethod === "BANK_TRANSFER") {
      todayDigitalPaid = todayDigitalPaid.plus(paid);
    }
  }

  return {
    todaySalesCount,
    todayGrossPaid: todayGrossPaid.toFixed(2),
    todayCashPaid: todayCashPaid.toFixed(2),
    todayDigitalPaid: todayDigitalPaid.toFixed(2),
  };
}
