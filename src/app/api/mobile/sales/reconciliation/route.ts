import { NextRequest, NextResponse } from "next/server";
import { SalesReconciliationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(request: NextRequest) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

  const status = request.nextUrl.searchParams.get("status");
  const dateRange = request.nextUrl.searchParams.get("dateRange");

  let dateGte: Date | undefined;
  if (dateRange === "TODAY") {
    dateGte = new Date();
    dateGte.setUTCHours(0, 0, 0, 0);
  } else if (dateRange === "7D") {
    dateGte = new Date();
    dateGte.setUTCDate(dateGte.getUTCDate() - 7);
    dateGte.setUTCHours(0, 0, 0, 0);
  } else if (dateRange === "30D") {
    dateGte = new Date();
    dateGte.setUTCDate(dateGte.getUTCDate() - 30);
    dateGte.setUTCHours(0, 0, 0, 0);
  }

  const records = await db.salesCashReconciliation.findMany({
    where: {
      salesRepId: user.id,
      ...(status &&
      Object.values(SalesReconciliationStatus).includes(
        status as SalesReconciliationStatus
      )
        ? { status: status as SalesReconciliationStatus }
        : {}),
      ...(dateGte ? { date: { gte: dateGte } } : {}),
    },
    orderBy: [{ date: "desc" }, { createdAt: "asc" }],
    take: 50,
  });

  const daySeqCount = new Map<string, number>();
  const rows = records.map((rec) => {
    const dateStr = rec.date.toISOString().slice(0, 10);
    const seq = (daySeqCount.get(dateStr) ?? 0) + 1;
    daySeqCount.set(dateStr, seq);

    const bankArr = Array.isArray(rec.bankTransfers)
      ? (rec.bankTransfers as Array<{ amount?: string | number }>)
      : [];
    const bankTotal = bankArr.reduce(
      (sum, row) => sum + Number(row.amount ?? 0),
      0
    );

    return {
      id: rec.id,
      recNumber: `REC-${dateStr}-${String(seq).padStart(3, "0")}`,
      date: dateStr,
      cashCollected: rec.cashCollected.toString(),
      bankTotal: bankTotal.toFixed(2),
      creditCollected: rec.creditCollected.toString(),
      totalSales: rec.totalSales.toString(),
      status: rec.status,
      countedCash: rec.countedCash?.toString() ?? null,
      variance: rec.variance?.toString() ?? null,
    };
  });

  return NextResponse.json({ reconciliations: rows });
}
