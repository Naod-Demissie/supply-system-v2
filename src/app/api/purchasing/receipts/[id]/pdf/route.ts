import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assertWarehouseAccess } from "@/lib/rbac/guards";
import {
  getPdfRequestContext,
  renderStandardPdfResponse,
} from "@/lib/pdf/render-standard-pdf";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getPdfRequestContext(request, "purchase:read");
    if ("error" in ctx) return ctx.error;

    const { id } = await props.params;
    const grn = await db.goodsReceipt.findUnique({
      where: { id },
      include: {
        warehouse: { select: { name: true, code: true } },
        supplier: { select: { name: true } },
        receivedBy: { select: { name: true } },
        purchaseOrder: { select: { number: true } },
        items: {
          include: {
            product: { select: { name: true } },
            productUnit: { select: { name: true } },
          },
        },
      },
    });
    if (!grn) return new NextResponse("Goods receipt not found", { status: 404 });

    await assertWarehouseAccess(ctx.user, grn.warehouseId);

    const totalCost = grn.items.reduce(
      (sum, item) => sum + Number(item.unitCost) * item.quantityReceived,
      0
    );

    return await renderStandardPdfResponse(
      {
        title: "GOODS RECEIPT NOTE",
        docNumber: grn.number,
        date: grn.receivedDate,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: grn.notes,
        meta: [
          { label: "Warehouse", value: `${grn.warehouse.name} (${grn.warehouse.code})` },
          { label: "Supplier", value: grn.supplier.name },
          { label: "PO Reference", value: grn.purchaseOrder?.number ?? "Direct Receipt" },
          { label: "Received By", value: grn.receivedBy.name },
        ],
        columns: [
          { label: "Product", width: "34%" },
          { label: "Unit", width: "14%" },
          { label: "Batch #", width: "18%" },
          { label: "Qty", width: "14%", align: "right" },
          { label: "Unit Cost", width: "20%", align: "right" },
        ],
        rows: grn.items.map((item) => [
          item.product.name,
          item.productUnit.name,
          item.batchNumber,
          String(item.quantityReceived),
          `ETB ${item.unitCost.toFixed(2)}`,
        ]),
        summary: [{ label: "Total Receipt Value", value: `ETB ${totalCost.toFixed(2)}` }],
      },
      `${grn.number}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
