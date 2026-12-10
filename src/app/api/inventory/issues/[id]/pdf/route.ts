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
        approvedBy: { select: { name: true } },
        receivedBy: { select: { name: true } },
        request: { select: { number: true } },
        items: {
          where: { isDraft: false },
          include: {
            product: { select: { id: true, name: true, baseUnitName: true } },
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

    const grouped = new Map<
      string,
      {
        name: string;
        unit: string;
        issued: number;
        reloaded: number;
        unitPrice: number;
        amount: number;
        remark: string;
      }
    >();

    for (const item of issue.items) {
      const price =
        Number(item.unitPrice) > 0 ? Number(item.unitPrice) : Number(item.unitCost);
      const lineAmount = item.quantity * price;
      const existing = grouped.get(item.productId);
      if (existing) {
        if (item.reloadNumber === 0) {
          existing.issued += item.quantity;
        } else {
          existing.reloaded += item.quantity;
        }
        existing.amount += lineAmount;
        if (existing.unitPrice === 0 && price > 0) existing.unitPrice = price;
        if (item.remark && !existing.remark) existing.remark = item.remark;
      } else {
        grouped.set(item.productId, {
          name: item.product.name,
          unit: item.product.baseUnitName,
          issued: item.reloadNumber === 0 ? item.quantity : 0,
          reloaded: item.reloadNumber > 0 ? item.quantity : 0,
          unitPrice: price,
          amount: lineAmount,
          remark: item.remark ?? "",
        });
      }
    }

    const voucherRows = Array.from(grouped.values()).map((row, idx) => {
      const totalItems = row.issued + row.reloaded;
      const effectiveUnitPrice =
        totalItems > 0 ? row.amount / totalItems : row.unitPrice;
      return [
        String(idx + 1),
        row.name,
        row.unit,
        String(row.issued),
        String(row.reloaded),
        String(totalItems),
        `ETB ${effectiveUnitPrice.toFixed(2)}`,
        `ETB ${row.amount.toFixed(2)}`,
      ];
    });

    return await renderStandardPdfResponse(
      {
        title: "STOCK LOADED TO DIRECT SALES VOUCHER",
        docNumber: issue.number,
        date: issue.createdAt,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: issue.notes,
        meta: [
          { label: "Sales Person", value: issue.salesUser.name },
          { label: "Van Plate", value: issue.vanWarehouse.code },
          { label: "Req No.", value: issue.request?.number ?? "—" },
          { label: "Issued By", value: issue.createdBy.name },
          { label: "Approved By", value: issue.approvedBy.name },
          { label: "Received By", value: issue.receivedBy?.name ?? "Pending" },
          { label: "Status", value: issue.status.replace("_", " ") },
        ],
        columns: [
          { label: "S.N.", width: "5%" },
          { label: "Item Description", width: "31%" },
          { label: "Unit", width: "9%" },
          { label: "Issue", width: "9%", align: "right" },
          { label: "Reload", width: "9%", align: "right" },
          { label: "Total Items", width: "11%", align: "right" },
          { label: "Unit Price", width: "12%", align: "right" },
          { label: "Total Amount", width: "14%", align: "right" },
        ],
        rows: voucherRows,
        signatures: [
          {
            role: "Issued By (Store Keeper)",
            name: issue.createdBy.name,
            date: issue.createdAt,
          },
          {
            role: "Received By (Sales Rep)",
            name: issue.receivedBy?.name ?? issue.salesUser.name,
            date: issue.receivedAt,
          },
        ],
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
