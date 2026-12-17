"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  DailySalesSummaryStatus,
  Prisma,
  Role,
  SalesReconciliationStatus,
} from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import {
  assertWarehouseAccess,
  ForbiddenError,
  requirePermission,
} from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import {
  computeRepDaySalesTotals,
  syncSalesCashReconciliationForDay,
  toDateOnlyUtc,
} from "@/server/services/reconciliation.service";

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

const declareCashSchema = z.object({
  reconciliationId: z.string().min(1),
  declaredCash: z.coerce.number().min(0),
  docRefNo: z.string().trim().max(100).optional(),
  machineNo: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const verifyReconciliationSchema = z.object({
  reconciliationId: z.string().min(1),
  countedCash: z.coerce.number().min(0),
  docRefNo: z.string().trim().max(100).optional(),
  machineNo: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function createSalesCashReconciliation(raw: unknown) {
  const parsed = createReconciliationSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid reconciliation details." };

  const actor = await requireActiveUser();
  if (actor.role !== Role.ADMIN && actor.role !== Role.SYSTEM_ADMIN) {
    requirePermission(actor, "sale:create");
  }

  const canCreateForAnotherRep =
    actor.role === Role.ADMIN ||
    actor.role === Role.SYSTEM_ADMIN ||
    actor.role === Role.ACCOUNTANT;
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
  if (!salesRep) {
    return { error: "The selected sales representative is unavailable." };
  }

  const cookieStore = await cookies();
  let warehouseId = cookieStore.get("active_warehouse")?.value;
  if (warehouseId) {
    await assertWarehouseAccess(actor, warehouseId);
  } else if (!canCreateForAnotherRep) {
    warehouseId = (await getActiveWarehouseId(actor)) ?? undefined;
    if (!warehouseId) {
      throw new ForbiddenError(
        "An active warehouse is required to create a reconciliation."
      );
    }
  }

  try {
    const rec = await db.$transaction(async (tx) => {
      return syncSalesCashReconciliationForDay(tx, {
        salesRepId: salesRep.id,
        dateStr: parsed.data.date,
        actorId: actor.id,
        warehouseId: warehouseId ?? null,
      });
    });

    revalidatePath("/sales/reconciliation");
    revalidatePath(`/sales/reconciliation/${rec.id}`);
    return { success: true, id: rec.id };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function submitCashDeclaration(raw: unknown) {
  const parsed = declareCashSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Invalid cash declaration. Enter a valid amount." };
  }

  const actor = await requireActiveUser();
  requirePermission(actor, "sale:create");

  const existing = await db.salesCashReconciliation.findUnique({
    where: { id: parsed.data.reconciliationId },
    select: {
      id: true,
      salesRepId: true,
      warehouseId: true,
      date: true,
      status: true,
    },
  });
  if (!existing) {
    return { error: "Cash reconciliation record not found." };
  }
  if (existing.salesRepId !== actor.id) {
    throw new ForbiddenError("You can only declare cash for your own reconciliation.");
  }
  if (existing.status === SalesReconciliationStatus.RECONCILED) {
    return { error: "This reconciliation is already verified and closed." };
  }

  const dateStr = existing.date.toISOString().slice(0, 10);
  const declaredCash = new Prisma.Decimal(parsed.data.declaredCash).toDecimalPlaces(2);

  try {
    await db.$transaction(async (tx) => {
      const totals = await computeRepDaySalesTotals(tx, {
        salesRepId: existing.salesRepId,
        dateStr,
      });

      await tx.salesCashReconciliation.update({
        where: { id: existing.id },
        data: {
          cashCollected: totals.cashCollected,
          bankTransfers: totals.bankTransfers,
          creditCollected: totals.creditCollected,
          totalSales: totals.totalSales,
          declaredCash,
          submittedAt: new Date(),
          status: SalesReconciliationStatus.SUBMITTED,
          docRefNo: parsed.data.docRefNo || null,
          machineNo: parsed.data.machineNo || null,
          notes: parsed.data.notes || null,
        },
      });
    });

    revalidatePath("/sales/reconciliation");
    revalidatePath(`/sales/reconciliation/${existing.id}`);
    return { success: true, id: existing.id };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function verifyAndCloseReconciliation(raw: unknown) {
  const parsed = verifyReconciliationSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Invalid verification details. Check counted cash amount." };
  }

  const actor = await requireActiveUser();
  requirePermission(actor, "reconciliation:verify");

  const existing = await db.salesCashReconciliation.findUnique({
    where: { id: parsed.data.reconciliationId },
    select: {
      id: true,
      salesRepId: true,
      warehouseId: true,
      date: true,
      status: true,
      docRefNo: true,
      machineNo: true,
    },
  });
  if (!existing) {
    return { error: "Cash reconciliation record not found." };
  }
  if (existing.warehouseId) {
    await assertWarehouseAccess(actor, existing.warehouseId);
  }
  if (existing.status === SalesReconciliationStatus.RECONCILED) {
    return { error: "This reconciliation is already verified and closed." };
  }

  const dateStr = existing.date.toISOString().slice(0, 10);
  const dateOnly = toDateOnlyUtc(dateStr);

  try {
    await db.$transaction(async (tx) => {
      const warehouseKeys = existing.warehouseId
        ? [existing.warehouseId, "ALL"]
        : ["ALL"];
      const closedSummary = await tx.dailySalesSummary.findFirst({
        where: {
          date: dateOnly,
          warehouseKey: { in: warehouseKeys },
          status: DailySalesSummaryStatus.CLOSED,
        },
        select: { id: true },
      });
      if (closedSummary) {
        throw new Error(
          "This day is already closed in Sales Summary. Reopen the day first."
        );
      }

      const totals = await computeRepDaySalesTotals(tx, {
        salesRepId: existing.salesRepId,
        dateStr,
      });

      const bankList = Array.isArray(totals.bankTransfers)
        ? (totals.bankTransfers as Array<{ amount?: string | number }>)
        : [];
      let bankTotal = new Prisma.Decimal(0);
      for (const b of bankList) {
        bankTotal = bankTotal.add(new Prisma.Decimal(b.amount ?? 0));
      }

      const countedCash = new Prisma.Decimal(parsed.data.countedCash).toDecimalPlaces(2);
      const variance = countedCash
        .add(bankTotal)
        .add(totals.creditCollected)
        .sub(totals.totalSales)
        .toDecimalPlaces(2);

      const hasVariance = variance.abs().gte(new Prisma.Decimal("0.01"));
      const trimmedNote = parsed.data.notes?.trim() || "";
      if (hasVariance && !trimmedNote) {
        throw new Error(
          "Please provide an explanation note when there is a cash shortage or overage."
        );
      }

      await tx.salesCashReconciliation.update({
        where: { id: existing.id },
        data: {
          cashCollected: totals.cashCollected,
          bankTransfers: totals.bankTransfers,
          creditCollected: totals.creditCollected,
          totalSales: totals.totalSales,
          status: SalesReconciliationStatus.RECONCILED,
          countedCash,
          variance,
          docRefNo: parsed.data.docRefNo ?? existing.docRefNo ?? null,
          machineNo: parsed.data.machineNo ?? existing.machineNo ?? null,
          storeKeeperId: actor.id,
          notes: trimmedNote || null,
          reconciledById: actor.id,
          reconciledAt: new Date(),
        },
      });

      if (hasVariance) {
        await tx.discrepancyRecord.create({
          data: {
            type: "CASH_VARIANCE",
            salesUserId: existing.salesRepId,
            refType: "SalesCashReconciliation",
            refId: existing.id,
            amount: variance,
            note: trimmedNote,
            recordedById: actor.id,
          },
        });
      }
    });

    revalidatePath("/sales/reconciliation");
    revalidatePath(`/sales/reconciliation/${existing.id}`);
    revalidatePath("/sales/summary");
    revalidatePath(`/sales/summary/${dateStr}`);
    return { success: true, id: existing.id };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    throw error;
  }
}
