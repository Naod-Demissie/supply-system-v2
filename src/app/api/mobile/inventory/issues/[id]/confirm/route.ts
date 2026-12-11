import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";
import { applyStockMovement } from "@/server/services/stock.service";

const confirmSchema = z.object({
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        receivedQty: z.coerce.number().int().min(0),
      })
    )
    .optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireMobileSalesUser("issue:confirmReceipt");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;
  const { id } = await context.params;

  const body = await request.json().catch(() => ({}));
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const issue = await db.stockIssue.findUnique({
    where: { id },
    include: {
      items: {
        include: { batch: true },
      },
    },
  });

  if (!issue) {
    return NextResponse.json({ error: "Stock issue not found" }, { status: 404 });
  }
  if (issue.salesUserId !== user.id) {
    return NextResponse.json(
      { error: "Only the assigned sales rep can confirm handover" },
      { status: 403 }
    );
  }
  if (issue.status !== "PENDING_APPROVAL") {
    return NextResponse.json(
      { error: "Issue handover already processed" },
      { status: 409 }
    );
  }

  const qtyMap = new Map(
    (parsed.data.items ?? []).map((i) => [i.itemId, i.receivedQty])
  );

  await db.$transaction(async (tx) => {
    let hasDiscrepancy = false;

    for (const item of issue.items) {
      if (item.isDraft || item.receivedQty !== null || !item.batch) continue;
      const receivedQty = qtyMap.get(item.id) ?? item.quantity;
      await tx.stockIssueItem.update({
        where: { id: item.id },
        data: { receivedQty },
      });

      if (receivedQty > 0) {
        await applyStockMovement(tx, {
          warehouseId: issue.warehouseId,
          productId: item.productId,
          batchId: item.batch.id,
          type: "ISSUE_OUT",
          quantityDelta: -receivedQty,
          unitCost: item.unitCost,
          refType: "STOCK_ISSUE",
          refId:
            item.reloadNumber > 0
              ? `${issue.number}-R${item.reloadNumber}`
              : issue.number,
          createdById: user.id,
        });

        let vanBatch = await tx.stockBatch.findUnique({
          where: {
            warehouseId_productId_batchNumber_expiryDate: {
              warehouseId: issue.vanWarehouseId,
              productId: item.batch.productId,
              batchNumber: item.batch.batchNumber,
              expiryDate: item.batch.expiryDate,
            },
          },
          select: { id: true },
        });

        if (!vanBatch) {
          vanBatch = await tx.stockBatch.create({
            data: {
              warehouseId: issue.vanWarehouseId,
              productId: item.batch.productId,
              batchNumber: item.batch.batchNumber,
              manufactureDate: item.batch.manufactureDate,
              expiryDate: item.batch.expiryDate,
              quantityOnHand: 0,
              unitCost: item.batch.unitCost,
              supplierId: item.batch.supplierId,
            },
            select: { id: true },
          });
        }

        await applyStockMovement(tx, {
          warehouseId: issue.vanWarehouseId,
          productId: item.productId,
          batchId: vanBatch.id,
          type: "ISSUE_IN",
          quantityDelta: receivedQty,
          unitCost: item.unitCost,
          refType: "STOCK_ISSUE",
          refId: issue.id,
          createdById: user.id,
        });
      }

      const diff = receivedQty - item.quantity;
      if (diff !== 0) {
        hasDiscrepancy = true;
        await tx.discrepancyRecord.create({
          data: {
            type: diff < 0 ? "ISSUE_SHORTAGE" : "ISSUE_OVERAGE",
            salesUserId: issue.salesUserId,
            refType: "STOCK_ISSUE",
            refId: issue.id,
            productId: item.productId,
            quantity: Math.abs(diff),
            note: `Issued ${item.quantity}, received ${receivedQty} on ${issue.number}`,
            recordedById: user.id,
          },
        });
      }
    }

    await tx.stockIssue.update({
      where: { id: issue.id },
      data: {
        status: hasDiscrepancy ? "DISCREPANCY" : "RECEIVED",
        receivedById: user.id,
        receivedAt: new Date(),
      },
    });
  });

  return NextResponse.json({ success: true });
}
