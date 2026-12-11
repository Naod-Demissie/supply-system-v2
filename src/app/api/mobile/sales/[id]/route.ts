import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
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

  const sale = await db.sale.findFirst({
    where: { id, soldById: user.id },
    include: {
      customer: {
        select: { id: true, businessName: true, phone: true, tin: true },
      },
      warehouse: {
        select: { id: true, name: true, code: true },
      },
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true, imageUrl: true } },
          productUnit: { select: { id: true, name: true, factor: true } },
        },
      },
    },
  });

  if (!sale) {
    return NextResponse.json({ error: "Sale not found" }, { status: 404 });
  }

  return NextResponse.json({
    sale: {
      id: sale.id,
      number: sale.number,
      status: sale.status,
      channel: sale.channel,
      paymentMethod: sale.paymentMethod,
      subtotal: sale.subtotal.toString(),
      vatAmount: sale.vatAmount.toString(),
      deliveryFee: sale.deliveryFee.toString(),
      total: sale.total.toString(),
      amountPaid: sale.amountPaid.toString(),
      amountDue: sale.amountDue.toString(),
      fiscalReceiptNumber: sale.fiscalReceiptNumber,
      notes: sale.notes,
      lat: sale.lat,
      lng: sale.lng,
      soldAt: sale.soldAt.toISOString(),
      customer: sale.customer,
      warehouse: sale.warehouse,
      items: sale.items.map((item) => ({
        id: item.id,
        productName: item.product.name,
        productImageUrl: item.product.imageUrl,
        sku: item.product.sku,
        unitName: item.productUnit.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        lineTotal: item.lineTotal.toString(),
      })),
    },
  });
}

const patchSaleSchema = z.object({
  fiscalReceiptNumber: z.string().trim().min(1).max(64),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("sale:readOwn");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = patchSaleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid fiscal receipt number" },
      { status: 400 }
    );
  }

  const existing = await db.sale.findFirst({
    where: { id, soldById: user.id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Sale not found" }, { status: 404 });
  }

  const updated = await db.sale.update({
    where: { id },
    data: { fiscalReceiptNumber: parsed.data.fiscalReceiptNumber },
    select: { id: true, fiscalReceiptNumber: true },
  });

  return NextResponse.json({ success: true, ...updated });
}
