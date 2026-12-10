import { NextRequest, NextResponse } from "next/server";
import { getSession, AppUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import React from "react";
import { DeliveryNotePdfDocument } from "@/components/orders/DeliveryNotePdfDocument";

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
    requirePermission(user, "order:read");
    const { id } = await props.params;
    const [order, setting] = await Promise.all([
      db.salesOrder.findUnique({
        where: { id },
        include: {
          customer: { select: { businessName: true, phone: true } },
          warehouse: { select: { name: true } },
          items: {
            include: {
              product: { select: { name: true } },
              productUnit: { select: { name: true } },
            },
          },
        },
      }),
      db.setting.findUnique({
        where: { id: "singleton" },
        select: { companyName: true, logoDataUrl: true },
      }),
    ]);

    if (!order) {
      return new NextResponse("Order not found", { status: 404 });
    }

    const addr = order.addressSnapshot as Record<string, string> | null;
    const addressText = addr
      ? `${addr.streetAddress ?? ""}, ${addr.city ?? ""}, ${addr.region ?? ""}`
      : "—";

    const buffer = await renderToBuffer(
      React.createElement(DeliveryNotePdfDocument, {
        companyName: setting?.companyName ?? "Supply Distribution",
        logoUrl: setting?.logoDataUrl,
        orderNumber: order.number,
        orderDate: new Date(order.createdAt).toLocaleDateString(),
        warehouseName: order.warehouse?.name ?? "Unassigned",
        customerName: order.customer.businessName,
        customerPhone: order.customer.phone,
        addressText,
        paymentMethod: order.paymentMethod.replace("_", " "),
        total: Number(order.total).toFixed(2),
        items: order.items.map((item) => ({
          name: item.product.name,
          unit: item.productUnit.name,
          quantity: item.confirmedQuantity ?? item.quantity,
          lineTotal: Number(item.lineTotal).toFixed(2),
        })),
      }) as unknown as React.ReactElement<DocumentProps>
    );

    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="delivery-note-${order.number}.pdf"`,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return new NextResponse(msg, { status: 403 });
  }
}
