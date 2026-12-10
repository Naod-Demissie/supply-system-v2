import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import {
  getPdfRequestContext,
  renderStandardPdfResponse,
} from "@/lib/pdf/render-standard-pdf";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ date: string }> }
) {
  try {
    const ctx = await getPdfRequestContext(request, "sale:read");
    if ("error" in ctx) return ctx.error;

    const { date } = await props.params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return new NextResponse("Invalid date", { status: 400 });
    }

    const startUtc = new Date(`${date}T00:00:00.000+03:00`);
    const endUtc = new Date(`${date}T23:59:59.999+03:00`);

    const sales = await db.sale.findMany({
      where: {
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startUtc, lte: endUtc },
      },
      include: {
        soldBy: { select: { id: true, name: true } },
      },
      orderBy: [{ soldAt: "asc" }],
    });

    const summaryNumber = `SUM-${date}-001`;
    let totalCash = 0;
    let totalBank = 0;
    let totalCredit = 0;
    let totalSales = 0;

    const repMap = new Map<
      string,
      { name: string; count: number; cash: number; bank: number; credit: number; total: number }
    >();

    for (const s of sales) {
      const t = Number(s.total);
      const paid = Number(s.amountPaid);
      const due = Number(s.amountDue);
      totalSales += t;
      if (s.paymentMethod === PaymentMethod.CASH) totalCash += paid;
      else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) totalBank += paid;
      else if (s.paymentMethod === PaymentMethod.CREDIT) totalCredit += due;

      const rep = repMap.get(s.soldBy.id) ?? {
        name: s.soldBy.name,
        count: 0,
        cash: 0,
        bank: 0,
        credit: 0,
        total: 0,
      };
      rep.count += 1;
      rep.total += t;
      if (s.paymentMethod === PaymentMethod.CASH) rep.cash += paid;
      else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) rep.bank += paid;
      else if (s.paymentMethod === PaymentMethod.CREDIT) rep.credit += due;
      repMap.set(s.soldBy.id, rep);
    }

    const rows = Array.from(repMap.values()).map((r, idx) => [
      String(idx + 1),
      r.name,
      String(r.count),
      `ETB ${r.cash.toFixed(2)}`,
      `ETB ${r.bank.toFixed(2)}`,
      `ETB ${r.credit.toFixed(2)}`,
      `ETB ${r.total.toFixed(2)}`,
    ]);

    return await renderStandardPdfResponse(
      {
        title: "DAILY SALES SUMMARY",
        docNumber: summaryNumber,
        date: startUtc,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        meta: [
          { label: "Summary Date", value: date },
          { label: "Total Invoices", value: String(sales.length) },
          { label: "Cash Collected", value: `ETB ${totalCash.toFixed(2)}` },
          { label: "Bank Transfers", value: `ETB ${totalBank.toFixed(2)}` },
          { label: "Credit Sales", value: `ETB ${totalCredit.toFixed(2)}` },
          { label: "Total Sales", value: `ETB ${totalSales.toFixed(2)}` },
        ],
        columns: [
          { label: "S.N.", width: "7%" },
          { label: "Sales Representative", width: "25%" },
          { label: "Invoices", width: "10%", align: "right" },
          { label: "Cash", width: "14%", align: "right" },
          { label: "Bank Transfer", width: "15%", align: "right" },
          { label: "Credit", width: "14%", align: "right" },
          { label: "Total Sales", width: "15%", align: "right" },
        ],
        rows,
        signatures: [
          { role: "Prepared By", name: ctx.user.name, date: new Date() },
          { role: "Verified By", name: null, date: null },
        ],
      },
      `${summaryNumber}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
