import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { SalePdfDocument } from "@/components/sales/SalePdfDocument";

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
  const calendarCookie = request.cookies.get("supply_calendar")?.value;
  const calendarPref =
    calendarCookie === "ETHIOPIAN" || calendarCookie === "GREGORIAN"
      ? calendarCookie
      : user.calendarPref;

  const { id } = await props.params;

  try {
    requirePermission(user, "sale:readOwn");

    const sale = await db.sale.findUnique({
      where: { id },
      include: {
        warehouse: true,
        soldBy: { select: { name: true } },
        customer: { select: { businessName: true, phone: true } },
        items: {
          include: {
            product: {
              select: {
                name: true,
                brandName: true,
              },
            },
            productUnit: { select: { name: true } },
            batch: { select: { batchNumber: true, expiryDate: true } },
          },
        },
      },
    });

    if (!sale) {
      return new NextResponse("Sale not found", { status: 404 });
    }

    assertWarehouseAccess(user, sale.warehouseId);

    // Staff restriction: if user cannot view all sales, restrict to own sales
    if (!can(user.role, "sale:read") && sale.soldById !== user.id) {
      return new NextResponse("Unauthorized", { status: 403 });
    }

    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: {
        companyName: true,
        logoDataUrl: true,
        tin: true,
        vatRegistrationNo: true,
        receiptFooter: true,
      },
    });

    const pdfDocument = React.createElement(SalePdfDocument, {
      calendarPref,
      sale: {
        receiptNo: sale.number,
        soldAt: sale.soldAt,
        companyName: setting?.companyName || "Supply System",
        logoUrl: setting?.logoDataUrl || undefined,
        tin: setting?.tin || "",
        vatRegistrationNo: setting?.vatRegistrationNo,
        receiptFooter: setting?.receiptFooter,
        warehouse: {
          name: sale.warehouse.name,
          code: sale.warehouse.code,
          phone: sale.warehouse.phone,
          streetAddress: sale.warehouse.streetAddress,
          region: sale.warehouse.region,
        },
        soldByName: sale.soldBy.name,
        subtotal: sale.subtotal.toFixed(2),
        vatAmount: sale.vatAmount.toFixed(2),
        total: sale.total.toFixed(2),
        amountPaid: sale.amountPaid.toFixed(2),
        amountDue: sale.amountDue.toFixed(2),
        customerName: sale.customer.businessName,
        items: sale.items.map((it) => ({
          productName: it.product.brandName
            ? `${it.product.name} (${it.product.brandName})`
            : it.product.name,
          unitName: it.productUnit.name,
          quantity: it.quantity,
          unitPrice: it.unitPrice.toFixed(2),
          lineTotal: it.lineTotal.toFixed(2),
          batchNumber: it.batch?.batchNumber || null,
          expiryDate: it.batch?.expiryDate || null,
        })),
        payments: [
          {
            method: sale.paymentMethod,
            amount: sale.total.toFixed(2),
            reference: sale.reference,
          },
        ],
        fiscalReceiptNumber: sale.fiscalReceiptNumber,
      },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = await renderToBuffer(pdfDocument as any);
    const isDownload = request.nextUrl.searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${sale.number}.pdf"`,
      },
    });
  } catch (error) {
    console.error("Failed to generate Sale PDF:", error);
    return new NextResponse("Failed to generate PDF", { status: 500 });
  }
}
