"use server";

import { revalidatePath } from "next/cache";
import {
  DailySalesSummaryStatus,
  PaymentMethod,
  Prisma,
  Role,
  SalesReconciliationStatus,
  SaleStatus,
} from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import {
  assertWarehouseAccess,
  ForbiddenError,
  requirePermission,
} from "@/lib/rbac/guards";
import {
  getEatDayBounds,
  toDateOnlyUtc,
} from "@/server/services/reconciliation.service";

const closeDaySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }),
  warehouseId: z.string().min(1).optional(),
  notes: z.string().trim().max(1000).optional(),
});

const reopenDaySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }),
  warehouseId: z.string().min(1).optional(),
  reason: z.string().trim().min(3, "Please provide a reason (at least 3 characters).").max(500),
});

export async function closeSalesDayAction(raw: unknown) {
  const parsed = closeDaySchema.safeParse(raw);
  if (!parsed.success) {
    return { error: "Invalid day close request." };
  }

  const actor = await requireActiveUser();
  requirePermission(actor, "sale:read");

  const canCloseDay =
    actor.role === Role.ADMIN ||
    actor.role === Role.SYSTEM_ADMIN ||
    actor.role === Role.ACCOUNTANT;
  if (!canCloseDay) {
    throw new ForbiddenError(
      "Only administrators or accountants can close the sales day."
    );
  }

  if (parsed.data.warehouseId) {
    await assertWarehouseAccess(actor, parsed.data.warehouseId);
  }

  const dateOnly = toDateOnlyUtc(parsed.data.date);
  const warehouseKey = parsed.data.warehouseId ?? "ALL";
  const { startUtc, endUtc } = getEatDayBounds(parsed.data.date);

  try {
    const result = await db.$transaction(async (tx) => {
      const existing = await tx.dailySalesSummary.findUnique({
        where: {
          date_warehouseKey: {
            date: dateOnly,
            warehouseKey,
          },
        },
        select: { id: true, status: true },
      });

      if (existing?.status === DailySalesSummaryStatus.CLOSED) {
        throw new Error("This day is already closed.");
      }

      const sales = await tx.sale.findMany({
        where: {
          status: SaleStatus.COMPLETED,
          soldAt: { gte: startUtc, lte: endUtc },
          ...(parsed.data.warehouseId
            ? { warehouseId: parsed.data.warehouseId }
            : {}),
        },
        select: {
          soldById: true,
          paymentMethod: true,
          total: true,
          amountPaid: true,
          amountDue: true,
          soldBy: { select: { name: true } },
        },
      });

      const repNames = new Map<string, string>();
      for (const s of sales) {
        repNames.set(s.soldById, s.soldBy.name);
      }
      const repIds = Array.from(repNames.keys());

      let countedCashTotal = new Prisma.Decimal(0);
      let varianceTotal = new Prisma.Decimal(0);

      if (repIds.length > 0) {
        const reconciliations = await tx.salesCashReconciliation.findMany({
          where: {
            date: dateOnly,
            salesRepId: { in: repIds },
          },
          select: {
            salesRepId: true,
            status: true,
            countedCash: true,
            variance: true,
          },
        });

        const reconByRep = new Map(
          reconciliations.map((r) => [r.salesRepId, r])
        );
        const unverifiedReps: string[] = [];

        for (const repId of repIds) {
          const rec = reconByRep.get(repId);
          if (!rec || rec.status !== SalesReconciliationStatus.RECONCILED) {
            unverifiedReps.push(repNames.get(repId) ?? repId);
          } else {
            if (rec.countedCash) {
              countedCashTotal = countedCashTotal.add(rec.countedCash);
            }
            if (rec.variance) {
              varianceTotal = varianceTotal.add(rec.variance);
            }
          }
        }

        if (unverifiedReps.length > 0) {
          throw new Error(
            `Verify and close cash reconciliation first for: ${unverifiedReps.join(", ")}`
          );
        }
      }

      const zero = new Prisma.Decimal(0);
      let cashTotal = zero;
      let bankTotal = zero;
      let creditTotal = zero;
      let totalSales = zero;

      for (const s of sales) {
        totalSales = totalSales.add(s.total);
        if (s.paymentMethod === PaymentMethod.CASH) {
          cashTotal = cashTotal.add(s.amountPaid);
        } else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) {
          bankTotal = bankTotal.add(s.amountPaid);
        } else if (s.paymentMethod === PaymentMethod.CREDIT) {
          creditTotal = creditTotal.add(s.amountDue);
        }
      }

      return tx.dailySalesSummary.upsert({
        where: {
          date_warehouseKey: {
            date: dateOnly,
            warehouseKey,
          },
        },
        create: {
          date: dateOnly,
          warehouseId: parsed.data.warehouseId ?? null,
          warehouseKey,
          invoiceCount: sales.length,
          cashTotal,
          bankTotal,
          creditTotal,
          totalSales,
          countedCashTotal,
          varianceTotal,
          status: DailySalesSummaryStatus.CLOSED,
          closedById: actor.id,
          closedAt: new Date(),
          notes: parsed.data.notes || null,
        },
        update: {
          invoiceCount: sales.length,
          cashTotal,
          bankTotal,
          creditTotal,
          totalSales,
          countedCashTotal,
          varianceTotal,
          status: DailySalesSummaryStatus.CLOSED,
          closedById: actor.id,
          closedAt: new Date(),
          notes: parsed.data.notes || null,
        },
      });
    });

    revalidatePath("/sales/summary");
    revalidatePath(`/sales/summary/${parsed.data.date}`);
    revalidatePath("/sales/reconciliation");
    return { success: true, id: result.id };
  } catch (error) {
    if (error instanceof Error) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function reopenSalesDayAction(raw: unknown) {
  const parsed = reopenDaySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Invalid reopen day request.",
    };
  }

  const actor = await requireActiveUser();
  if (actor.role !== Role.ADMIN && actor.role !== Role.SYSTEM_ADMIN) {
    throw new ForbiddenError("Only administrators can reopen a closed sales day.");
  }

  const dateOnly = toDateOnlyUtc(parsed.data.date);
  const warehouseKey = parsed.data.warehouseId ?? "ALL";

  const existing = await db.dailySalesSummary.findUnique({
    where: {
      date_warehouseKey: {
        date: dateOnly,
        warehouseKey,
      },
    },
    select: { id: true, status: true },
  });

  if (!existing || existing.status !== DailySalesSummaryStatus.CLOSED) {
    return { error: "This day is not currently closed." };
  }

  await db.dailySalesSummary.update({
    where: { id: existing.id },
    data: {
      status: DailySalesSummaryStatus.OPEN,
      reopenedById: actor.id,
      reopenedAt: new Date(),
      reopenReason: parsed.data.reason,
    },
  });

  revalidatePath("/sales/summary");
  revalidatePath(`/sales/summary/${parsed.data.date}`);
  revalidatePath("/sales/reconciliation");
  return { success: true };
}
