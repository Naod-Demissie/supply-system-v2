import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const rec = await db.salesCashReconciliation.findFirst({
    where: { id, salesRepId: user.id },
    include: {
      salesRep: { select: { name: true } },
      reconciledBy: { select: { name: true } },
      storeKeeper: { select: { name: true } },
    },
  });

  if (!rec) {
    return NextResponse.json(
      { error: "Reconciliation not found" },
      { status: 404 }
    );
  }

  const bankArr = Array.isArray(rec.bankTransfers)
    ? (rec.bankTransfers as Array<{
        bankName?: string;
        accountNumber?: string;
        amount?: string | number;
      }>)
    : [];

  return NextResponse.json({
    reconciliation: {
      id: rec.id,
      date: rec.date.toISOString().slice(0, 10),
      status: rec.status,
      cashCollected: rec.cashCollected.toString(),
      creditCollected: rec.creditCollected.toString(),
      totalSales: rec.totalSales.toString(),
      countedCash: rec.countedCash?.toString() ?? null,
      variance: rec.variance?.toString() ?? null,
      docRefNo: rec.docRefNo,
      machineNo: rec.machineNo,
      notes: rec.notes,
      salesRepName: rec.salesRep.name,
      storeKeeperName: rec.storeKeeper?.name ?? null,
      reconciledByName: rec.reconciledBy?.name ?? null,
      reconciledAt: rec.reconciledAt?.toISOString() ?? null,
      bankTransfers: bankArr.map((b) => ({
        bankName: b.bankName ?? "Bank",
        accountNumber: b.accountNumber ?? "",
        amount: Number(b.amount ?? 0).toFixed(2),
      })),
    },
  });
}
