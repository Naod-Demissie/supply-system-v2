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
    const issue = await db.stockIssue.findUnique({
      where: { id },
      include: {
        warehouse: { select: { name: true, code: true } },
        vanWarehouse: { select: { name: true, code: true } },
        salesUser: { select: { name: true } },
        createdBy: { select: { name: true } },
        items: {
          include: {
            product: { select: { name: true, baseUnitName: true } },
            batch: { select: { batchNumber: true } },
          },
        },
      },
    });
    if (!issue) return new NextResponse("Stock issue not found", { status: 404 });

    if (ctx.user.role === Role.SALES && issue.salesUserId !== ctx.user.id) {
      return new NextResponse("Forbidden", { status: 403 });
    }
    if (ctx.user.role === Role.STORE_KEEPER) {
      await assertWarehouseAccess(ctx.user, issue.warehouseId);
    }

    return await renderStandardPdfResponse(
      {
        title: "STOCK ISSUE NOTE",
        docNumber: issue.number,
        date: issue.createdAt,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: issue.notes,
        meta: [
          { label: "Source Warehouse", value: `${issue.warehouse.name} (${issue.warehouse.code})` },
          { label: "Destination Van", value: `${issue.vanWarehouse.name} (${issue.vanWarehouse.code})` },
          { label: "Sales Rep", value: issue.salesUser.name },
          { label: "Issued By", value: issue.createdBy.name },
          { label: "Status", value: issue.status },
        ],
        columns: [
          { label: "Product", width: "34%" },
          { label: "Batch #", width: "18%" },
          { label: "Issued", width: "16%", align: "right" },
          { label: "Received", width: "16%", align: "right" },
          { label: "Unit Cost", width: "16%", align: "right" },
        ],
        rows: issue.items.map((item) => [
          `${item.product.name} (${item.product.baseUnitName})`,
          item.batch.batchNumber,
          String(item.quantity),
          item.receivedQty != null ? String(item.receivedQty) : "—",
          `ETB ${item.unitCost.toFixed(2)}`,
        ]),
      },
      `${issue.number}.pdf`
    );
  } catch (e) {
    return new NextResponse(
      e instanceof Error ? e.message : "Failed to generate PDF",
      { status: 500 }
    );
  }
}
