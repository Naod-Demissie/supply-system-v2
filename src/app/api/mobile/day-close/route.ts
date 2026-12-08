import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET() {
  const authResult = await requireMobileSalesUser("dayClose:submit");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [todayFieldDay, history] = await Promise.all([
    db.fieldDay.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      include: { dayClose: true },
    }),
    db.dayClose.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 15,
    }),
  ]);

  return NextResponse.json({
    todayFieldDayId: todayFieldDay?.id ?? null,
    todayFieldDayStatus: todayFieldDay?.status ?? null,
    existing: todayFieldDay?.dayClose
      ? {
          id: todayFieldDay.dayClose.id,
          status: todayFieldDay.dayClose.status,
          expectedCash: todayFieldDay.dayClose.expectedCash.toString(),
          remittedCash: todayFieldDay.dayClose.remittedCash.toString(),
          cashVariance: todayFieldDay.dayClose.cashVariance.toString(),
          cashSales: todayFieldDay.dayClose.cashSales.toString(),
          bankSales: todayFieldDay.dayClose.bankSales.toString(),
          creditSales: todayFieldDay.dayClose.creditSales.toString(),
          cashCollections: todayFieldDay.dayClose.cashCollections.toString(),
          submittedAt: todayFieldDay.dayClose.submittedAt?.toISOString() ?? null,
        }
      : null,
    history: history.map((dc) => ({
      id: dc.id,
      date: dc.date.toISOString(),
      status: dc.status,
      expectedCash: dc.expectedCash.toString(),
      remittedCash: dc.remittedCash.toString(),
      cashVariance: dc.cashVariance.toString(),
    })),
  });
}

const submitDayCloseSchema = z.object({
  fieldDayId: z.string().min(1),
  notes: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  const authResult = await requireMobileSalesUser("dayClose:submit");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const body = await request.json().catch(() => null);
  const parsed = submitDayCloseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid day close payload" },
      { status: 400 }
    );
  }

  const fieldDay = await db.fieldDay.findFirst({
    where: { id: parsed.data.fieldDayId, userId: user.id },
    include: {
      sales: {
        where: { status: "COMPLETED" },
        include: { items: { select: { baseQuantity: true } } },
      },
      remittances: { where: { status: { not: "REJECTED" } } },
    },
  });
  if (!fieldDay) {
    return NextResponse.json({ error: "Field day not found" }, { status: 404 });
  }

  const dayStart = fieldDay.checkInAt;
  const dayEnd = fieldDay.checkOutAt ?? new Date();

  const [issuedAgg, returnItems, currentVanAgg, collections] =
    await Promise.all([
      db.stockIssueItem.aggregate({
        where: {
          issue: {
            salesUserId: user.id,
            status: { in: ["RECEIVED", "RESOLVED"] },
            createdAt: { gte: dayStart, lte: dayEnd },
          },
        },
        _sum: { receivedQty: true, quantity: true },
      }),
      db.stockReturnItem.findMany({
        where: {
          stockReturn: {
            salesUserId: user.id,
            createdAt: { gte: dayStart, lte: dayEnd },
          },
        },
        select: {
          goodQty: true,
          damagedQty: true,
          expiredQty: true,
        },
      }),
      db.stockBatch.aggregate({
        where: {
          warehouse: { kind: "VAN", ownerUserId: user.id, isActive: true },
        },
        _sum: { quantityOnHand: true },
      }),
      db.customerPayment.aggregate({
        where: {
          receivedById: user.id,
          method: "CASH",
          receivedAt: { gte: dayStart, lte: dayEnd },
        },
        _sum: { amount: true },
      }),
    ]);

  const soldUnits = fieldDay.sales.reduce(
    (sum, s) => sum + s.items.reduce((isum, i) => isum + i.baseQuantity, 0),
    0
  );
  const stockSummary = {
    issuedUnits: issuedAgg._sum.receivedQty ?? issuedAgg._sum.quantity ?? 0,
    soldUnits,
    returnedGoodUnits: returnItems.reduce((s, r) => s + (r.goodQty ?? 0), 0),
    damagedUnits: returnItems.reduce(
      (s, r) => s + (r.damagedQty ?? 0) + (r.expiredQty ?? 0),
      0
    ),
    closingVanUnits: currentVanAgg._sum.quantityOnHand ?? 0,
  };

  const cashSales = fieldDay.sales
    .filter((s) => s.paymentMethod === "CASH")
    .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));
  const bankSales = fieldDay.sales
    .filter((s) => s.paymentMethod === "BANK_TRANSFER")
    .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));
  const creditSales = fieldDay.sales
    .filter((s) => s.paymentMethod === "CREDIT")
    .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));

  const cashCollections = collections._sum.amount ?? new Prisma.Decimal(0);
  const expectedCash = cashSales.add(cashCollections);
  const remittedCash = fieldDay.remittances.reduce(
    (acc, r) => acc.add(r.amount),
    new Prisma.Decimal(0)
  );
  const cashVariance = remittedCash.sub(expectedCash);

  const dayClose = await db.dayClose.upsert({
    where: { fieldDayId: fieldDay.id },
    create: {
      fieldDayId: fieldDay.id,
      userId: user.id,
      date: fieldDay.date,
      cashSales,
      bankSales,
      creditSales,
      cashCollections,
      expectedCash,
      remittedCash,
      cashVariance,
      stockSummary,
      status: "SUBMITTED",
      submittedAt: new Date(),
      notes: parsed.data.notes || null,
    },
    update: {
      cashSales,
      bankSales,
      creditSales,
      cashCollections,
      expectedCash,
      remittedCash,
      cashVariance,
      status: "SUBMITTED",
      submittedAt: new Date(),
      notes: parsed.data.notes || null,
    },
    select: { id: true, status: true },
  });

  return NextResponse.json({ success: true, id: dayClose.id, status: dayClose.status });
}
