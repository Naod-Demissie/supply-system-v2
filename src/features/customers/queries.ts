import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { Prisma } from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";

export async function getCreditAccounts(_warehouseId: string, search?: string) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const where: Prisma.CustomerWhereInput = {};
  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { businessName: { contains: term, mode: "insensitive" } },
      { contactPerson: { contains: term, mode: "insensitive" } },
      { phone: { contains: term } },
    ];
  }

  const customers = await db.customer.findMany({
    where,
    include: {
      _count: { select: { sales: true, payments: true } },
    },
    orderBy: { businessName: "asc" },
  });

  return customers.map((c) => ({
    ...c,
    name: c.businessName,
  }));
}

export async function getCreditAccountsPage(
  _warehouseId: string,
  params: {
    search?: string;
    balanceStatus?: "OWING" | "SETTLED";
    take: number;
    skip: number;
    sortBy?: string;
    sortDirection?: string;
  }
) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const where: Prisma.CustomerWhereInput = {};
  if (params.search?.trim()) {
    const term = params.search.trim();
    where.OR = [
      { businessName: { contains: term, mode: "insensitive" } },
      { contactPerson: { contains: term, mode: "insensitive" } },
      { phone: { contains: term } },
    ];
  }
  if (params.balanceStatus === "OWING") {
    where.balance = { gt: 0 };
  } else if (params.balanceStatus === "SETTLED") {
    where.balance = { lte: 0 };
  }

  const sortField = parseSortField(
    params.sortBy,
    ["name", "phone", "balance"] as const,
    "name"
  );
  const sortBy = sortField === "name" ? "businessName" : sortField;
  const sortDirection = parseSortDirection(params.sortDirection, "asc");

  const [accounts, total, summaryAgg, owingCount] = await Promise.all([
    db.customer.findMany({
      where,
      include: {
        _count: { select: { sales: true, payments: true } },
      },
      orderBy: [{ [sortBy]: sortDirection }, { id: "asc" }],
      take: params.take,
      skip: params.skip,
    }),
    db.customer.count({ where }),
    db.customer.aggregate({
      where,
      _sum: { balance: true },
    }),
    db.customer.count({
      where: { ...where, balance: { gt: 0 } },
    }),
  ]);

  return {
    accounts: accounts.map((a) => ({ ...a, name: a.businessName })),
    total,
    totalBalance: (summaryAgg._sum.balance ?? new Prisma.Decimal(0)).toFixed(2),
    owingCount,
  };
}

export async function getCreditAccountById(id: string) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      sales: {
        orderBy: { soldAt: "desc" },
        take: 50,
        include: {
          soldBy: { select: { name: true } },
        },
      },
      payments: {
        orderBy: { receivedAt: "desc" },
        take: 50,
        include: {
          receivedBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!customer) return null;
  return {
    ...customer,
    name: customer.businessName,
    warehouseId: "",
    warehouse: { name: customer.routeId ? "Assigned Route" : "HQ", code: "HQ" },
    sales: customer.sales.map((s) => ({ ...s, receiptNo: s.number, cashier: s.soldBy })),
    payments: customer.payments.map((p) => ({
      ...p,
      method: p.method as "CASH" | "BANK_TRANSFER",
      createdAt: p.receivedAt,
    })),
  };
}
