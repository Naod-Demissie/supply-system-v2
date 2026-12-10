import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import React from "react";
import { PaymentReceiptPdfDocument } from "@/components/customers/PaymentReceiptPdfDocument";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const rawUser = session.user as unknown as Record<string, unknown>;
  const user: AppUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: (rawUser.role as Role) ?? Role.SALES,
    isActive: rawUser.isActive !== false,
    phone: rawUser.phone as string | null | undefined,
    locale: (rawUser.locale as string) ?? "en",
    calendarPref: (rawUser.calendarPref as "ETHIOPIAN" | "GREGORIAN") ?? "ETHIOPIAN",
  };

  try {
    requirePermission(user, "customer:read");
    const { id } = await props.params;
    const [payment, setting] = await Promise.all([
      db.customerPayment.findUnique({
        where: { id },
        include: {
          customer: {
            select: { businessName: true, phone: true, balance: true },
          },
          receivedBy: { select: { name: true } },
        },
      }),
      db.setting.findUnique({
        where: { id: "singleton" },
        select: { companyName: true, logoDataUrl: true },
      }),
    ]);

    if (!payment) {
      return new NextResponse("Payment not found", { status: 404 });
    }

    const buffer = await renderToBuffer(
      React.createElement(PaymentReceiptPdfDocument, {
        companyName: setting?.companyName ?? "Supply Distribution",
        logoUrl: setting?.logoDataUrl,
        receiptNumber: payment.number,
        date: new Date(payment.receivedAt).toLocaleDateString(),
        customerName: payment.customer.businessName,
        customerPhone: payment.customer.phone,
        amount: Number(payment.amount).toFixed(2),
        method: payment.method.replace("_", " "),
        reference: payment.reference,
        receivedBy: payment.receivedBy.name,
        remainingBalance: Number(payment.customer.balance).toFixed(2),
      }) as unknown as React.ReactElement<DocumentProps>
    );

    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="receipt-${payment.number}.pdf"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return new NextResponse(msg, { status: 403 });
  }
}
