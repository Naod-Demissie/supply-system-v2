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
        countedBy: { select: { name: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                baseUnitName: true,
                units: {
                  select: { factor: true, defaultPrice: true },
                  orderBy: { factor: "asc" },
                  take: 1,
                },
              },
            },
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

    const prevCompletedReturn = await db.stockReturn.findFirst({
      where: {
        vanWarehouseId: ret.vanWarehouseId,
        status: "COMPLETED",
        id: { not: ret.id },
        completedAt: { lt: ret.createdAt },
      },
      orderBy: { completedAt: "desc" },
      select: { completedAt: true },
    });

    const issueItems = await db.stockIssueItem.findMany({
      where: {
        isDraft: false,
        createdAt: {
          lte: ret.createdAt,
          ...(prevCompletedReturn?.completedAt
            ? { gt: prevCompletedReturn.completedAt }
            : {}),
        },
        issue: {
          vanWarehouseId: ret.vanWarehouseId,
          status: { notIn: ["DRAFT", "CANCELLED"] },
        },
      },
      select: { productId: true, quantity: true },
    });

    const issuedByProduct = new Map<string, number>();
    for (const item of issueItems) {
      issuedByProduct.set(
        item.productId,
        (issuedByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }

    const grouped = new Map<
      string,
      {
        productId: string;
        name: string;
        unit: string;
        returnedQty: number;
        unitPrice: number;
        totalAmount: number;
      }
    >();

    for (const item of ret.items) {
      const firstUnit = item.product.units[0];
      const baseUnitPrice = firstUnit
        ? Number(firstUnit.defaultPrice) / (firstUnit.factor || 1)
        : Number(item.unitCost);
      const lineAmount = item.declaredQty * baseUnitPrice;
      const existing = grouped.get(item.productId);
      if (existing) {
        existing.returnedQty += item.declaredQty;
        existing.totalAmount += lineAmount;
      } else {
        grouped.set(item.productId, {
          productId: item.productId,
          name: item.product.name,
          unit: item.product.baseUnitName,
          returnedQty: item.declaredQty,
          unitPrice: baseUnitPrice,
          totalAmount: lineAmount,
        });
      }
    }

    const rows = Array.from(grouped.values()).map((row, idx) => {
      const issued = issuedByProduct.get(row.productId) ?? row.returnedQty;
      const sold = Math.max(0, issued - row.returnedQty);
      return [
        String(idx + 1),
        row.name,
        row.unit,
        String(issued),
        String(row.returnedQty),
        String(sold),
        `ETB ${row.unitPrice.toFixed(2)}`,
        `ETB ${row.totalAmount.toFixed(2)}`,
      ];
    });

    return await renderStandardPdfResponse(
      {
        title: "STOCK RETURN VOUCHER",
        docNumber: ret.number,
        date: ret.createdAt,
        companyName: ctx.companyName,
        companyTin: ctx.companyTin,
        companyPhone: ctx.companyPhone,
        calendarPref: ctx.calendarPref,
        footerText: ctx.footerText,
        notes: ret.notes,
        meta: [
          { label: "Sales Person", value: ret.salesUser.name },
          { label: "Van Plate", value: ret.vanWarehouse.code },
          {
            label: "Destination Warehouse",
            value: `${ret.warehouse.name} (${ret.warehouse.code})`,
          },
          {
            label: "Approved By",
            value: ret.countedBy?.name ?? "Pending Approval",
          },
          {
            label: "Status",
            value:
              ret.status === "SUBMITTED" ? "PENDING APPROVAL" : ret.status,
          },
        ],
        columns: [
          { label: "S.N.", width: "6%" },
          { label: "Item Description", width: "28%" },
          { label: "Unit", width: "9%" },
          { label: "Issued", width: "10%", align: "right" },
          { label: "Returned", width: "10%", align: "right" },
          { label: "Sold", width: "10%", align: "right" },
          { label: "Unit Price", width: "13%", align: "right" },
          { label: "Total Amount", width: "14%", align: "right" },
        ],
        rows,
        signatures: [
          {
            role: "Returned By (Sales Rep)",
            name: ret.salesUser.name,
            date: ret.submittedAt,
          },
          {
            role: "Approved & Received By (Store Keeper)",
            name: ret.countedBy?.name ?? null,
            date: ret.completedAt,
          },
        ],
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
