import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { assertWarehouseAccess, requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { renderToBuffer } from "@react-pdf/renderer";
import React from "react";
import { PurchaseOrderPdfDocument } from "@/components/purchasing/PurchaseOrderPdfDocument";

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
    requirePermission(user, "purchase:read");

    const order = await db.purchaseOrder.findUnique({
      where: { id },
      include: {
        warehouse: true,
        supplier: true,
        items: {
          include: {
            product: {
              select: {
                name: true,
                brandName: true,
              },
            },
            productUnit: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return new NextResponse("Order not found", { status: 404 });
    }

    assertWarehouseAccess(user, order.warehouseId);

    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: {
        companyName: true,
        logoDataUrl: true,
        tin: true,
      },
    });

    const pdfDocument = React.createElement(PurchaseOrderPdfDocument, {
      order: {
        number: order.number,
        orderDate: order.orderDate,
        expectedDate: order.expectedDate,
        status: order.status,
        notes: order.notes,
        totalAmount: order.totalAmount.toFixed(2),
        warehouse: {
          name: order.warehouse.name,
          code: order.warehouse.code,
          phone: order.warehouse.phone,
          streetAddress: order.warehouse.streetAddress,
          region: order.warehouse.region,
        },
        supplier: {
          name: order.supplier.name,
          contactPerson: order.supplier.contactPerson,
          phone: order.supplier.phone,
          email: order.supplier.email,
          tin: order.supplier.tin,
          address: order.supplier.address,
        },
        items: order.items.map((item) => ({
          product: {
            name: item.product.name,
            genericName: item.product.name,
            brandName: item.product.brandName,
            strength: null,
          },
          productUnit: {
            name: item.productUnit.name,
          },
          quantityOrdered: item.quantityOrdered,
          unitCost: item.unitCost.toFixed(2),
          totalCost: item.totalCost.toFixed(2),
        })),
      },
      companyName: setting?.companyName || "Supply System",
      logoUrl: setting?.logoDataUrl,
      companyTin: setting?.tin || undefined,
      calendarPref,
    });

    // Generate PDF buffer
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = await renderToBuffer(pdfDocument as any);
    const isDownload = request.nextUrl.searchParams.get("download") === "1";

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${order.number}.pdf"`,
      },
    });
  } catch (error) {
    console.error("Failed to generate PO PDF:", error);
    return new NextResponse("Failed to generate PDF", { status: 500 });
  }
}
