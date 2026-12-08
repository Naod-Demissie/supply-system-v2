import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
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
    const ctx = await getPdfRequestContext(request, "issue:read");
    if ("error" in ctx) return ctx.error;

    const { id } = await props.params;
    const ret = await db.stockReturn.findUnique({
      where: { id },
      include: {
        warehouse: { select: { name: true, code: true } },
        vanWarehouse: { select: { name: true, code: true } },
        salesUser: { select: { name: true } },
        items: {
          include: {
            product: { select: { name: true, baseUnitName: true } },
            batch: { select: { batchNumber: true } },
          },
        },
      },
    });
    if (!ret) return new NextResponse("Stock return not found", { status: 404 });

    if (ctx.user.role === Role.SALES && ret.salesUserId !== ctx.user.id) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    if (ctx.user.role === Role.STORE_KEEPER) {
      await assertWarehouseAccess(ctx.user, ret.warehouseId);
    }

    return await renderStandardPdfResponse(
      {
        title: "STOCK RETURN NOTE",
        docNumber: ret.number,
        date: ret.createdAt,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: ret.notes,
        meta: [
          { label: "Destination Warehouse", value: `${ret.warehouse.name} (${ret.warehouse.code})` },
          { label: "Source Van", value: `${ret.vanWarehouse.name} (${ret.vanWarehouse.code})` },
          { label: "Sales Rep", value: ret.salesUser.name },
          { label: "Status", value: ret.status },
        ],
        columns: [
          { label: "Product", width: "32%" },
          { label: "Batch #", width: "16%" },
          { label: "Declared", width: "13%", align: "right" },
          { label: "Good", width: "13%", align: "right" },
          { label: "Damaged", width: "13%", align: "right" },
          { label: "Expired", width: "13%", align: "right" },
        ],
        rows: ret.items.map((item) => [
          `${item.product.name} (${item.product.baseUnitName})`,
          item.batch.batchNumber,
          String(item.declaredQty),
          String(item.goodQty),
          String(item.damagedQty),
          String(item.expiredQty),
        ]),
      },
      `${ret.number}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
