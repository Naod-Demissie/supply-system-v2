import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import {
  getPdfRequestContext,
  renderStandardPdfResponse,
} from "@/lib/pdf/render-standard-pdf";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getPdfRequestContext(request, "remittance:read");
    if ("error" in ctx) return ctx.error;

    const { id } = await props.params;
    const rem = await db.cashRemittance.findUnique({
      where: { id },
      include: {
        submittedBy: { select: { name: true } },
        verifiedBy: { select: { name: true } },
        bankAccount: { select: { name: true, bankName: true, accountNumber: true } },
      },
    });
    if (!rem) return new NextResponse("Remittance not found", { status: 404 });

    if (ctx.user.role === Role.SALES && rem.submittedById !== ctx.user.id) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    return await renderStandardPdfResponse(
      {
        title: "CASH REMITTANCE SLIP",
        docNumber: rem.number,
        date: rem.depositedAt,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: rem.notes,
        meta: [
          { label: "Submitted By", value: rem.submittedBy.name },
          {
            label: "Bank Account",
            value: `${rem.bankAccount.bankName ?? rem.bankAccount.name} (${rem.bankAccount.accountNumber ?? "—"})`,
          },
          { label: "Reference", value: rem.reference ?? "—" },
          { label: "Status", value: rem.status },
          { label: "Verified By", value: rem.verifiedBy?.name ?? "Pending" },
        ],
        columns: [
          { label: "Description", width: "70%" },
          { label: "Amount", width: "30%", align: "right" },
        ],
        rows: [
          [
            `Cash deposit remittance (${rem.reference || rem.number})`,
            `ETB ${rem.amount.toFixed(2)}`,
          ],
        ],
        summary: [{ label: "Total Remitted", value: `ETB ${rem.amount.toFixed(2)}` }],
      },
      `${rem.number}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
