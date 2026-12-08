import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import {
  assertWarehouseAccess,
  requirePermission,
} from "@/lib/rbac/guards";
import { Prisma, Role } from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";

type ExpenseFilters = {
  dateFrom?: Date;
  dateTo?: Date;
  expenseTypeId?: string;
  search?: string;
};

function buildExpenseWhere(
  warehouseId: string,
  params?: ExpenseFilters
): Prisma.ExpenseWhereInput {
  const where: Prisma.ExpenseWhereInput = { warehouseId };
  if (params?.expenseTypeId) where.expenseTypeId = params.expenseTypeId;
  if (params?.dateFrom || params?.dateTo) {
    where.expenseDate = {
      ...(params.dateFrom ? { gte: params.dateFrom } : {}),
      ...(params.dateTo ? { lte: params.dateTo } : {}),
    };
  }
  if (params?.search?.trim()) {
    const term = params.search.trim();
    const matches: Prisma.ExpenseWhereInput[] = [
      { note: { contains: term, mode: "insensitive" } },
      { reference: { contains: term, mode: "insensitive" } },
      { expenseType: { name: { contains: term, mode: "insensitive" } } },
      { createdBy: { name: { contains: term, mode: "insensitive" } } },
    ];
    const dateMatch = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(term);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = dateMatch[2] ? Number(dateMatch[2]) : 1;
      const day = dateMatch[3] ? Number(dateMatch[3]) : 1;
      const start = new Date(Date.UTC(year, month - 1, day));
      const validDate =
        start.getUTCFullYear() === year &&
        start.getUTCMonth() === month - 1 &&
        start.getUTCDate() === day;
      if (validDate) {
        const end = new Date(start);
        if (!dateMatch[2]) end.setUTCFullYear(end.getUTCFullYear() + 1);
        else if (!dateMatch[3]) end.setUTCMonth(end.getUTCMonth() + 1);
        else end.setUTCDate(end.getUTCDate() + 1);
        matches.push({ expenseDate: { gte: start, lt: end } });
      }
    }
    where.OR = matches;
  }
  return where;
}

export async function getExpenses(
  warehouseId: string,
  params?: ExpenseFilters & {
    take?: number;
    skip?: number;
    sortBy?: string;
    sortDirection?: string;
  }
) {
  const user = await requireActiveUser();
  requirePermission(user, "expense:read");
  await assertWarehouseAccess(user, warehouseId);
  const where = buildExpenseWhere(warehouseId, params);
  const sortBy = parseSortField(
    params?.sortBy,
    ["date", "expenseType", "description", "recordedBy", "amount"] as const,
    "date"
  );
  const direction = parseSortDirection(params?.sortDirection);
  const orderBy: Prisma.ExpenseOrderByWithRelationInput =
    sortBy === "expenseType"
      ? { expenseType: { name: direction } }
      : sortBy === "description"
        ? { note: direction }
        : sortBy === "recordedBy"
          ? { createdBy: { name: direction } }
          : sortBy === "amount"
            ? { amount: direction }
            : { expenseDate: direction };
  const [expenses, total] = await Promise.all([
    db.expense.findMany({
      where,
      include: {
        createdBy: { select: { id: true, name: true } },
        warehouse: { select: { id: true, name: true, code: true } },
        expenseType: {
          select: { id: true, name: true },
        },
      },
      orderBy: [orderBy, { createdAt: "desc" }],
      take: params?.take ?? 50,
      skip: params?.skip ?? 0,
    }),
    db.expense.count({ where }),
  ]);
  return { expenses, total };
}

export async function getExpensesSummary(
  warehouseId: string,
  params?: ExpenseFilters
) {
  const user = await requireActiveUser();
  requirePermission(user, "expense:read");
  await assertWarehouseAccess(user, warehouseId);
  const expenses = await db.expense.findMany({
    where: buildExpenseWhere(warehouseId, params),
    select: {
      amount: true,
      expenseType: { select: { id: true, name: true } },
    },
  });
  let totalAmount = new Prisma.Decimal(0);
  const byType = new Map<string, { name: string; amount: Prisma.Decimal }>();
  for (const expense of expenses) {
    totalAmount = totalAmount.plus(expense.amount);
    const current = byType.get(expense.expenseType.id);
    byType.set(expense.expenseType.id, {
      name: expense.expenseType.name,
      amount: (current?.amount ?? new Prisma.Decimal(0)).plus(expense.amount),
    });
  }
  const types = [...byType.entries()]
    .map(([id, value]) => ({
      id,
      name: value.name,
      amount: value.amount.toFixed(2),
    }))
    .sort((a, b) => Number(b.amount) - Number(a.amount));
  return {
    totalAmount: totalAmount.toFixed(2),
    count: expenses.length,
    byType: types,
    topType: types[0] ?? null,
  };
}

export async function getExpenseManagementData() {
  const user = await requireActiveUser();
  requirePermission(user, "expenseType:manage");
  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN) return null;
  const types = await db.expenseType.findMany({
    include: { _count: { select: { expenses: true } } },
    orderBy: { name: "asc" },
  });
  return { types };
}

export async function getExpenseTypesForBranch(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "expense:read");
  await assertWarehouseAccess(user, warehouseId);

  let types = await db.expenseType.findMany({
    where: {
      NOT: {
        name: {
          contains: "legacy",
          mode: "insensitive",
        },
      },
    },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  if (types.length === 0) {
    const defaultExpenseTypes = [
      "Rent",
      "Utilities",
      "Transport",
      "Bank Charges",
      "Other Expenses",
      "Salary",
      "Supplies",
    ];
    for (const name of defaultExpenseTypes) {
      await db.expenseType.upsert({
        where: { name },
        update: {},
        create: { name },
      });
    }
    types = await db.expenseType.findMany({
      where: {
        NOT: {
          name: {
            contains: "legacy",
            mode: "insensitive",
          },
        },
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  return types;
}

export async function getExpenseSettingsForPage(warehouseId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "expense:read");
  await assertWarehouseAccess(user, warehouseId);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));
  return getExpensesSummary(warehouseId, {
    dateFrom: monthStart,
    dateTo: monthEnd,
  });
}
