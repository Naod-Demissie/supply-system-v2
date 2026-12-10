import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import { Prisma, PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import { can } from "@/lib/rbac/permissions";

export async function getSalesFilterOptions() {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

  const accessibleWarehouses = await db.warehouse.findMany({
    where: { isActive: true, kind: "WAREHOUSE" },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });

  const salesReps = can(user.role, "sale:read")
    ? await db.user.findMany({
        where: { isActive: true, role: { not: Role.CUSTOMER } },
        select: { id: true, name: true, role: true },
        orderBy: { name: "asc" },
      })
    : [];

  return { accessibleWarehouses, salesReps };
}

export async function getSales(
  warehouseId?: string,
  params: {
    search?: string;
    soldById?: string;
    paymentMethod?: string;
    status?: string;
    dateFrom?: Date;
    dateTo?: Date;
    sortBy?: string;
    sortDirection?: string;
    take: number;
    skip: number;
  } = { take: 20, skip: 0 }
) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

  if (warehouseId) {
    await assertWarehouseAccess(user, warehouseId);
  }

  const where: Prisma.SaleWhereInput = {};
  if (warehouseId) where.warehouseId = warehouseId;
  if (!can(user.role, "sale:read")) {
    where.soldById = user.id;
  } else if (params.soldById) {
    where.soldById = params.soldById;
  }

  if (params.paymentMethod && Object.values(PaymentMethod).includes(params.paymentMethod as PaymentMethod)) {
    where.paymentMethod = params.paymentMethod as PaymentMethod;
  }
  if (params.status && Object.values(SaleStatus).includes(params.status as SaleStatus)) {
    where.status = params.status as SaleStatus;
  }
  if (params.dateFrom || params.dateTo) {
    where.soldAt = {
      ...(params.dateFrom ? { gte: params.dateFrom } : {}),
      ...(params.dateTo ? { lte: params.dateTo } : {}),
    };
  }
  if (params.search?.trim()) {
    const q = params.search.trim();
    where.OR = [
      { number: { contains: q, mode: "insensitive" } },
      { customer: { businessName: { contains: q, mode: "insensitive" } } },
    ];
  }

  const sortField = parseSortField(
    params.sortBy,
    ["soldAt", "total", "receiptNo"] as const,
    "soldAt"
  );
  const sortBy = sortField === "receiptNo" ? "number" : sortField;
  const sortDirection = parseSortDirection(params.sortDirection, "desc");

  const summaryWhere: Prisma.SaleWhereInput = {
    ...where,
    status: SaleStatus.COMPLETED,
  };

  const [rows, total, completedCount, agg, cashAgg, bankAgg] = await Promise.all([
    db.sale.findMany({
      where,
      include: {
        warehouse: { select: { id: true, name: true, code: true } },
        soldBy: { select: { id: true, name: true, image: true } },
        customer: { select: { id: true, businessName: true, phone: true } },
        salesOrder: { select: { id: true, number: true } },
        _count: { select: { items: true } },
      },
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      take: params.take,
      skip: params.skip,
    }),
    db.sale.count({ where }),
    db.sale.count({ where: summaryWhere }),
    db.sale.aggregate({
      where: summaryWhere,
      _sum: { total: true, vatAmount: true, amountPaid: true, amountDue: true },
    }),
    db.sale.aggregate({
      where: { ...summaryWhere, paymentMethod: PaymentMethod.CASH },
      _sum: { amountPaid: true },
    }),
    db.sale.aggregate({
      where: { ...summaryWhere, paymentMethod: PaymentMethod.BANK_TRANSFER },
      _sum: { amountPaid: true },
    }),
  ]);

  const sales = rows.map((s) => ({
    ...s,
    receiptNo: s.number,
    soldBy: s.soldBy,
    creditAccount: s.customer ? { id: s.customer.id, name: s.customer.businessName } : null,
    payments: [
      {
        id: s.id,
        method: s.paymentMethod,
        amount: s.total,
        reference: s.reference,
        proofUrl: s.proofUrl,
      },
    ],
  }));

  return {
    sales,
    total,
    summary: {
      totalRevenue: (agg._sum.total ?? new Prisma.Decimal(0)).toFixed(2),
      totalVat: (agg._sum.vatAmount ?? new Prisma.Decimal(0)).toFixed(2),
      amountPaid: (agg._sum.amountPaid ?? new Prisma.Decimal(0)).toFixed(2),
      creditDue: (agg._sum.amountDue ?? new Prisma.Decimal(0)).toFixed(2),
      cashAmount: (cashAgg._sum.amountPaid ?? new Prisma.Decimal(0)).toFixed(2),
      digitalAmount: (bankAgg._sum.amountPaid ?? new Prisma.Decimal(0)).toFixed(2),
      totalCount: completedCount,
    },
  };
}

export async function getSaleById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

  const sale = await db.sale.findUnique({
    where: { id },
    include: {
      warehouse: true,
      soldBy: { select: { id: true, name: true, role: true } },
      customer: {
        select: { id: true, businessName: true, phone: true, creditEnabled: true },
      },
      salesOrder: {
        select: {
          id: true,
          number: true,
          status: true,
          paymentVerification: true,
          paymentProofUrl: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brandName: true,
              size: true,
              baseUnitName: true,
              imageUrl: true,
            },
          },
          productUnit: { select: { id: true, name: true, factor: true } },
          batch: { select: { id: true, batchNumber: true, expiryDate: true } },
        },
      },
    },
  });

  if (!sale) return null;
  await assertWarehouseAccess(user, sale.warehouseId);
  if (!can(user.role, "sale:read") && sale.soldById !== user.id) {
    return null;
  }

  return {
    ...sale,
    receiptNo: sale.number,
    soldBy: sale.soldBy,
    creditAccount: sale.customer
      ? { id: sale.customer.id, name: sale.customer.businessName, phone: sale.customer.phone }
      : null,
    payments: [
      {
        id: sale.id,
        method: sale.paymentMethod,
        amount: sale.total,
        reference: sale.reference,
        proofUrl: sale.proofUrl,
      },
    ],
  };
}
