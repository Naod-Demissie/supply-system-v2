import { db } from "@/lib/db";
import { OrderStatus, VerificationStatus, Prisma } from "@prisma/client";
import { getAddisAbabaTodayRange } from "@/lib/calendar/date-utils";
import type { SortDirection } from "@/lib/table-sorting";

export const ONLINE_ORDER_SORT_FIELDS = [
  "number",
  "customer",
  "warehouse",
  "paymentMethod",
  "status",
  "total",
  "createdAt",
] as const;

export type OnlineOrderSortField = (typeof ONLINE_ORDER_SORT_FIELDS)[number];

export async function listOnlineOrders(params?: {
  status?: OrderStatus;
  paymentVerification?: VerificationStatus;
  q?: string;
  dateFrom?: Date;
  dateTo?: Date;
  page?: number;
  pageSize?: number;
  sortBy?: OnlineOrderSortField;
  sortDirection?: SortDirection;
}) {
  const {
    status,
    paymentVerification,
    q,
    dateFrom,
    dateTo,
    page = 1,
    pageSize = 10,
    sortBy = "createdAt",
    sortDirection = "desc",
  } = params ?? {};
  const where: Prisma.SalesOrderWhereInput = {};
  if (status) where.status = status;
  if (paymentVerification) where.paymentVerification = paymentVerification;
  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: dateFrom } : {}),
      ...(dateTo ? { lte: dateTo } : {}),
    };
  }
  if (q?.trim()) {
    const term = q.trim();
    where.OR = [
      { number: { contains: term, mode: "insensitive" } },
      { customer: { businessName: { contains: term, mode: "insensitive" } } },
      { customer: { phone: { contains: term, mode: "insensitive" } } },
    ];
  }

  const orderBy: Prisma.SalesOrderOrderByWithRelationInput[] = [
    sortBy === "customer"
      ? { customer: { businessName: sortDirection } }
      : sortBy === "warehouse"
        ? { warehouse: { name: sortDirection } }
        : { [sortBy]: sortDirection },
    { id: sortDirection },
  ];

  const [items, total] = await Promise.all([
    db.salesOrder.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        customer: {
          select: { id: true, code: true, businessName: true, phone: true },
        },
        warehouse: { select: { id: true, name: true, code: true } },
        _count: { select: { items: true } },
      },
    }),
    db.salesOrder.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getOnlineOrderDetail(id: string) {
  const order = await db.salesOrder.findUnique({
    where: { id },
    include: {
      customer: {
        select: {
          id: true,
          code: true,
          businessName: true,
          contactPerson: true,
          phone: true,
          tin: true,
        },
      },
      warehouse: { select: { id: true, name: true, code: true } },
      confirmedBy: { select: { id: true, name: true } },
      dispatchedBy: { select: { id: true, name: true } },
      deliveredBy: { select: { id: true, name: true } },
      assignedSalesUser: { select: { id: true, name: true } },
      paymentVerifiedBy: { select: { id: true, name: true } },
      bankAccount: { select: { id: true, name: true, bankName: true, accountNumber: true } },
      sale: { select: { id: true, number: true } },
      stockIssue: { select: { id: true, number: true, status: true } },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              sku: true,
              imageUrl: true,
              vatApplicable: true,
              chargeDelivery: true,
              deliveryFee: true,
            },
          },
          productUnit: {
            select: { id: true, name: true, factor: true, defaultPrice: true },
          },
        },
      },
    },
  });

  if (!order) return null;

  const [warehouses, salesReps, bankAccounts] = await Promise.all([
    db.warehouse.findMany({
      where: { kind: "WAREHOUSE", isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
    db.user.findMany({
      where: {
        role: "SALES",
        isActive: true,
        ownedVanWarehouse: { is: { isActive: true, kind: "VAN" } },
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        ownedVanWarehouse: { select: { id: true, name: true, code: true } },
      },
    }),
    db.bankAccount.findMany({
      where: { isActive: true, type: "BANK" },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
      select: { id: true, name: true, bankName: true, accountNumber: true },
    }),
  ]);

  const productIds = order.items.map((i) => i.productId);
  const stockRows = await db.stockBatch.groupBy({
    by: ["warehouseId", "productId"],
    where: {
      productId: { in: productIds },
      warehouseId: { in: warehouses.map((w) => w.id) },
      quantityOnHand: { gt: 0 },
    },
    _sum: { quantityOnHand: true },
  });

  const stockMap: Record<string, Record<string, number>> = {};
  for (const r of stockRows) {
    if (!stockMap[r.warehouseId]) stockMap[r.warehouseId] = {};
    stockMap[r.warehouseId][r.productId] = r._sum.quantityOnHand ?? 0;
  }

  const { start, end } = getAddisAbabaTodayRange();
  const todayIssues =
    salesReps.length > 0
      ? await db.stockIssue.findMany({
          where: {
            salesUserId: { in: salesReps.map((r) => r.id) },
            status: { not: "CANCELLED" },
            createdAt: { gte: start, lt: end },
          },
          select: {
            id: true,
            number: true,
            status: true,
            warehouseId: true,
            salesUserId: true,
          },
        })
      : [];

  const todayIssueBySalesRep: Record<
    string,
    { id: string; number: string; status: string; warehouseId: string }
  > = {};
  for (const issue of todayIssues) {
    todayIssueBySalesRep[issue.salesUserId] = {
      id: issue.id,
      number: issue.number,
      status: issue.status,
      warehouseId: issue.warehouseId,
    };
  }

  return { order, warehouses, salesReps, bankAccounts, stockMap, todayIssueBySalesRep };
}
