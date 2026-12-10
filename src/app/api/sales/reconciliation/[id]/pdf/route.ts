import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import {
  getPdfRequestContext,
  renderStandardPdfResponse,
} from "@/lib/pdf/render-standard-pdf";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getPdfRequestContext(request, "sale:readOwn");
    if ("error" in ctx) return ctx.error;

    const { id } = await props.params;
    const rec = await db.salesCashReconciliation.findUnique({
      where: { id },
      include: {
        salesRep: { select: { id: true, name: true } },
        createdBy: { select: { name: true } },
      },
    });
    if (!rec) {
      return new NextResponse("Reconciliation not found", { status: 404 });
    }

    const canViewAll =
      ctx.user.role === Role.ADMIN ||
      ctx.user.role === Role.SYSTEM_ADMIN ||
      ctx.user.role === Role.ACCOUNTANT;
    if (!canViewAll && rec.salesRepId !== ctx.user.id) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const dateStr = rec.date.toISOString().slice(0, 10);
    const sameDayRecs = await db.salesCashReconciliation.findMany({
      where: { date: rec.date },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const seqIdx = sameDayRecs.findIndex((r) => r.id === rec.id);
    const recNumber = `REC-${dateStr}-${String((seqIdx >= 0 ? seqIdx : 0) + 1).padStart(3, "0")}`;

    const bankArr = Array.isArray(rec.bankTransfers)
      ? (rec.bankTransfers as Array<{
          bankName?: string;
          accountNumber?: string;
          amount?: string | number;
        }>)
      : [];

    const bankTotal = bankArr.reduce(
      (sum, b) => sum + (Number(b.amount ?? 0) || 0),
      0
    );

    const rows: string[][] = [
      ["1", "Cash Collected", "Cash Sales", `ETB ${Number(rec.cashCollected).toFixed(2)}`],
      ...bankArr.map((b, idx) => [
        String(idx + 2),
        b.bankName || "Bank Transfer",
        b.accountNumber || "—",
        `ETB ${(Number(b.amount ?? 0) || 0).toFixed(2)}`,
      ]),
      [
        String(bankArr.length + 2),
        "Credit Sales",
        "Customer Credit",
        `ETB ${Number(rec.creditCollected).toFixed(2)}`,
      ],
    ];

    return await renderStandardPdfResponse(
      {
        title: "DAILY SALES & CASH RECONCILIATION",
        docNumber: recNumber,
        date: rec.date,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        meta: [
          { label: "Sales Representative", value: rec.salesRep.name },
          { label: "Reconciliation Date", value: dateStr },
          { label: "Cash Collected", value: `ETB ${Number(rec.cashCollected).toFixed(2)}` },
          { label: "Bank Transfers", value: `ETB ${bankTotal.toFixed(2)}` },
          { label: "Credit Sales", value: `ETB ${Number(rec.creditCollected).toFixed(2)}` },
          { label: "Total Sales", value: `ETB ${Number(rec.totalSales).toFixed(2)}` },
        ],
        columns: [
          { label: "S.N.", width: "8%" },
          { label: "Collection Channel / Bank", width: "42%" },
          { label: "Account / Details", width: "28%" },
          { label: "Amount", width: "22%", align: "right" },
        ],
        rows,
        signatures: [
          {
            role: "Cash Handover Person (Salesperson)",
            name: rec.salesRep.name,
            date: rec.createdAt,
          },
          {
            role: "Prepared / Verified By",
            name: rec.createdBy.name,
            date: rec.createdAt,
          },
        ],
      },
      `${recNumber}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
