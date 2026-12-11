"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { PaymentMethod, Prisma, Role, SaleStatus } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { assertWarehouseAccess, ForbiddenError, requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";

const createReconciliationSchema = z.object({
  salesRepId: z.string().min(1),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }),
});

export async function createSalesCashReconciliation(raw: unknown) {
  const parsed = createReconciliationSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid reconciliation details." };

  const actor = await requireActiveUser();
  if (actor.role !== Role.ADMIN && actor.role !== Role.SYSTEM_ADMIN) {
    requirePermission(actor, "sale:create");
  }

  const canCreateForAnotherRep =
    actor.role === Role.ADMIN || actor.role === Role.SYSTEM_ADMIN;
  if (!canCreateForAnotherRep && parsed.data.salesRepId !== actor.id) {
    throw new ForbiddenError("You can only reconcile your own sales.");
  }

  const salesRep = await db.user.findFirst({
    where: {
      id: parsed.data.salesRepId,
      role: Role.SALES,
      isActive: true,
    },
    select: { id: true },
  });
  if (!salesRep) return { error: "The selected sales representative is unavailable." };

  const cookieStore = await cookies();
  let warehouseId = cookieStore.get("active_warehouse")?.value;
  if (warehouseId) {
    await assertWarehouseAccess(actor, warehouseId);
  } else if (!canCreateForAnotherRep) {
    warehouseId = (await getActiveWarehouseId(actor)) ?? undefined;
    if (!warehouseId) {
      throw new ForbiddenError("An active warehouse is required to create a reconciliation.");
    }
  }

  const startUtc = new Date(`${parsed.data.date}T00:00:00.000+03:00`);
  const endUtc = new Date(`${parsed.data.date}T23:59:59.999+03:00`);
  const sales = await db.sale.findMany({
    where: {
      soldById: salesRep.id,
      status: SaleStatus.COMPLETED,
      soldAt: { gte: startUtc, lte: endUtc },
      ...(warehouseId ? { warehouseId } : {}),
    },
    select: {
      paymentMethod: true,
      total: true,
      amountPaid: true,
      amountDue: true,
      bankAccountId: true,
      bankAccount: {
        select: { bankName: true, name: true, accountNumber: true },
      },
    },
  });

  const zero = new Prisma.Decimal(0);
  let cashCollected = zero;
  let creditCollected = zero;
  let totalSales = zero;
  const bankTotals = new Map<
    string,
    { bankName: string; accountNumber: string; amount: Prisma.Decimal }
  >();
  const activeBankAccounts = await db.bankAccount.findMany({
    where: { isActive: true, type: "BANK" },
    select: { id: true, name: true, bankName: true, accountNumber: true },
  });
  for (const account of activeBankAccounts) {
    bankTotals.set(account.id, {
      bankName: account.bankName || account.name,
      accountNumber: account.accountNumber || "—",
      amount: zero,
    });
  }

  for (const sale of sales) {
    totalSales = totalSales.add(sale.total);
    if (sale.paymentMethod === PaymentMethod.CASH) {
      cashCollected = cashCollected.add(sale.amountPaid);
    } else if (sale.paymentMethod === PaymentMethod.CREDIT) {
      creditCollected = creditCollected.add(sale.amountDue);
    } else if (sale.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      const accountId = sale.bankAccountId ?? "unassigned";
      const current = bankTotals.get(accountId);
      bankTotals.set(accountId, {
        bankName: sale.bankAccount?.bankName || sale.bankAccount?.name || "Bank Transfer",
        accountNumber: sale.bankAccount?.accountNumber || "—",
        amount: (current?.amount ?? zero).add(sale.amountPaid),
      });
    }
  }

  const bankTransfers: Prisma.InputJsonValue = Array.from(bankTotals.entries()).map(
    ([bankAccountId, account]) => ({
      bankAccountId,
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      amount: account.amount.toFixed(2),
    })
  );

  let createdId = "";
  try {
    const created = await db.salesCashReconciliation.create({
      data: {
        salesRepId: salesRep.id,
        createdById: actor.id,
        warehouseId: warehouseId ?? null,
        date: new Date(`${parsed.data.date}T00:00:00.000Z`),
        cashCollected,
        bankTransfers,
        creditCollected,
        totalSales,
      },
      select: { id: true },
    });
    createdId = created.id;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "A reconciliation already exists for this representative and date." };
    }
    throw error;
  }

  revalidatePath("/sales/reconciliation");
  return { success: true, id: createdId };
}