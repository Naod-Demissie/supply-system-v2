import React from "react";
import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { renderToBuffer } from "@react-pdf/renderer";
import { db } from "@/lib/db";
import { getPdfRequestContext } from "@/lib/pdf/render-standard-pdf";
import { ReconciliationPdfDocument } from "@/components/sales/ReconciliationPdfDocument";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getPdfRequestContext(request, "reconciliation:read");
    if ("error" in ctx) return ctx.error;

    const { id } = await props.params;
    const rec = await db.salesCashReconciliation.findUnique({
      where: { id },
      include: {
        salesRep: { select: { id: true, name: true } },
      },
    });
    if (!rec) {
      return new NextResponse("Reconciliation not found", { status: 404 });
    }

    const canViewAll =
      ctx.user.role === Role.ADMIN ||
      ctx.user.role === Role.SYSTEM_ADMIN ||
      ctx.user.role === Role.ACCOUNTANT ||
      ctx.user.role === Role.STORE_KEEPER;
    if (!canViewAll && rec.salesRepId !== ctx.user.id) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const dateStr = rec.date.toISOString().slice(0, 10);
    const startUtc = new Date(`${dateStr}T00:00:00.000+03:00`);
    const endUtc = new Date(`${dateStr}T23:59:59.999+03:00`);

    const [sameDayRecs, sales, setting, storeKeeper] = await Promise.all([
      db.salesCashReconciliation.findMany({
        where: { date: rec.date },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { id: true },
      }),
      db.sale.findMany({
        where: {
          soldById: rec.salesRepId,
          status: SaleStatus.COMPLETED,
          soldAt: { gte: startUtc, lte: endUtc },
          ...(rec.warehouseId ? { warehouseId: rec.warehouseId } : {}),
        },
        include: {
          customer: { select: { businessName: true, phone: true } },
        },
        orderBy: [{ soldAt: "asc" }],
      }),
      db.setting.findUnique({
        where: { id: "singleton" },
        select: { logoDataUrl: true },
      }),
      db.user.findFirst({
        where: { isActive: true, role: Role.STORE_KEEPER },
        select: { name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const seqIdx = sameDayRecs.findIndex((r) => r.id === rec.id);
    const recNumber = `REC-${dateStr}-${String((seqIdx >= 0 ? seqIdx : 0) + 1).padStart(3, "0")}`;

    const cashRows = sales
      .filter((s) => s.paymentMethod === PaymentMethod.CASH)
      .map((s) => ({
        number: s.number,
        customerName: s.customer.businessName,
        amount: Number(s.amountPaid),
      }));

    const creditRows = sales
      .filter((s) => s.paymentMethod === PaymentMethod.CREDIT)
      .map((s) => ({
        number: s.number,
        customerName: s.customer.businessName,
        customerPhone: s.customer.phone || "",
        amount: Number(s.amountDue),
      }));

    const bankArr = Array.isArray(rec.bankTransfers)
      ? (rec.bankTransfers as Array<{
          bankName?: string;
          accountNumber?: string;
          amount?: string | number;
        }>)
      : [];

    const bankRows = bankArr.map((b) => ({
      bankName: b.bankName || "Bank Transfer",
      accountNumber: b.accountNumber || "—",
      amount: Number(b.amount ?? 0) || 0,
    }));

    const bankTotal = bankRows.reduce((sum, b) => sum + b.amount, 0);

    const buffer = await renderToBuffer(
      React.createElement(ReconciliationPdfDocument, {
        recNumber,
        dateStr,
        salesRepName: rec.salesRep.name,
        storeKeeperName: storeKeeper?.name ?? null,
        companyName: ctx.companyName,
        companyLogo: setting?.logoDataUrl ?? null,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        footerText: ctx.footerText,
        cashRows,
        bankRows,
        creditRows,
        cashCollected: Number(rec.cashCollected),
        bankTotal,
        creditCollected: Number(rec.creditCollected),
        totalSales: Number(rec.totalSales),
      }) as unknown as Parameters<typeof renderToBuffer>[0]
    );

    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${recNumber}.pdf"`,
      },
    });
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
