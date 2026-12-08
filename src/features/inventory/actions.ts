"use server";

import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import {
  openingStockSchema,
  stockAdjustmentSchema,
  stockWriteOffSchema,
  startStockCountSchema,
  saveStockCountLineSchema,
  completeStockCountSchema,
  cancelStockCountSchema,
} from "./schemas";
import {
  assertWarehouseAccess,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/rbac/guards";
import { StockMovementType, StockCountStatus, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getNextSequenceNumber } from "@/lib/sequences";

function toUtcMidnight(dateStr: string): Date {
  const d = new Date(dateStr);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export const receiveOpeningStockAction = permissionAction("stock:receive")
  .schema(openingStockSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const unit = await db.productUnit.findUnique({
      where: { id: parsedInput.unitId },
      include: { product: true },
    });

    if (!unit || unit.productId !== parsedInput.productId) {
      throw new NotFoundError("Selected unit does not belong to the product.");
    }

    const expiryDate = toUtcMidnight(parsedInput.expiryDate);
    const baseQuantity = parsedInput.quantity * unit.factor;

    // Convert cost per unit to cost per base unit (Decimal with 4 decimals)
    const costPerUnit = new Prisma.Decimal(parsedInput.unitCost);
    const costPerBaseUnit = costPerUnit.div(unit.factor);

    const result = await db.$transaction(async (tx) => {
      const batch = await tx.stockBatch.upsert({
        where: {
          warehouseId_productId_batchNumber_expiryDate: {
            warehouseId: parsedInput.warehouseId,
            productId: parsedInput.productId,
            batchNumber: parsedInput.batchNumber.trim(),
            expiryDate,
          },
        },
        create: {
          warehouseId: parsedInput.warehouseId,
          productId: parsedInput.productId,
          batchNumber: parsedInput.batchNumber.trim(),
          expiryDate,
          quantityOnHand: baseQuantity,
          unitCost: costPerBaseUnit,
          supplierId: parsedInput.supplierId || null,
        },
        update: {
          quantityOnHand: { increment: baseQuantity },
          unitCost: costPerBaseUnit,
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          warehouseId: parsedInput.warehouseId,
          productId: parsedInput.productId,
          batchId: batch.id,
          type: StockMovementType.OPENING,
          quantityDelta: baseQuantity,
          unitCost: costPerBaseUnit,
          refType: "OPENING",
          refId: batch.id,
          reason: `Opening stock balance intake (${parsedInput.quantity} ${unit.name})`,
          createdById: ctx.user.id,
        },
      });

      return { batch, movement };
    }, { maxWait: 10000, timeout: 20000 });

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsedInput.productId}`);
    return { success: true, batchId: result.batch.id };
  });

export const adjustStockAction = permissionAction("stock:adjust")
  .schema(stockAdjustmentSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const result = await db.$transaction(async (tx) => {
      const batch = await tx.stockBatch.findUnique({
        where: { id: parsedInput.batchId },
      });

      if (!batch || batch.warehouseId !== parsedInput.warehouseId) {
        throw new NotFoundError("Batch not found in this warehouse.");
      }

      if (batch.productId !== parsedInput.productId) {
        throw new ValidationError("Selected batch does not belong to the selected product.");
      }

      if (parsedInput.direction === "OUT" && batch.quantityOnHand < parsedInput.quantity) {
        throw new ValidationError(
          `Cannot reduce stock by ${parsedInput.quantity} base units. Only ${batch.quantityOnHand} available in this batch.`
        );
      }

      const quantityDelta =
        parsedInput.direction === "IN" ? parsedInput.quantity : -parsedInput.quantity;

      const updatedBatch = await tx.stockBatch.update({
        where: { id: batch.id },
        data: {
          quantityOnHand: { increment: quantityDelta },
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          warehouseId: parsedInput.warehouseId,
          productId: parsedInput.productId,
          batchId: batch.id,
          type:
            parsedInput.direction === "IN"
              ? StockMovementType.ADJUSTMENT_IN
              : StockMovementType.ADJUSTMENT_OUT,
          quantityDelta,
          unitCost: batch.unitCost,
          refType: "ADJUSTMENT",
          reason: parsedInput.notes
            ? `${parsedInput.reason}: ${parsedInput.notes}`
            : parsedInput.reason,
          createdById: ctx.user.id,
        },
      });

      return { updatedBatch, movement };
    }, { maxWait: 10000, timeout: 20000 });

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsedInput.productId}`);
    return { success: true, newQuantity: result.updatedBatch.quantityOnHand };
  });

export const writeOffStockAction = permissionAction("stock:writeoff")
  .schema(stockWriteOffSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const result = await db.$transaction(async (tx) => {
      const batch = await tx.stockBatch.findUnique({
        where: { id: parsedInput.batchId },
      });

      if (!batch || batch.warehouseId !== parsedInput.warehouseId) {
        throw new NotFoundError("Batch not found in this warehouse.");
      }

      if (batch.productId !== parsedInput.productId) {
        throw new ValidationError("Selected batch does not belong to the selected product.");
      }

      if (batch.quantityOnHand < parsedInput.quantity) {
        throw new ValidationError(
          `Cannot write off ${parsedInput.quantity} base units. Only ${batch.quantityOnHand} available in this batch.`
        );
      }

      const updatedBatch = await tx.stockBatch.update({
        where: { id: batch.id },
        data: {
          quantityOnHand: { decrement: parsedInput.quantity },
        },
      });

      const movementType =
        parsedInput.type === "WRITE_OFF_EXPIRED"
          ? StockMovementType.WRITE_OFF_EXPIRED
          : StockMovementType.WRITE_OFF_DAMAGED;

      const movement = await tx.stockMovement.create({
        data: {
          warehouseId: parsedInput.warehouseId,
          productId: parsedInput.productId,
          batchId: batch.id,
          type: movementType,
          quantityDelta: -parsedInput.quantity,
          unitCost: batch.unitCost,
          refType: "WRITE_OFF",
          reason:
            parsedInput.notes ||
            (parsedInput.type === "WRITE_OFF_EXPIRED"
              ? "Expired stock disposal"
              : "Damaged stock disposal"),
          createdById: ctx.user.id,
        },
      });

      return { updatedBatch, movement };
    }, { maxWait: 10000, timeout: 20000 });

    revalidatePath("/inventory");
    revalidatePath("/inventory/expiry");
    revalidatePath(`/inventory/${parsedInput.productId}`);
    return { success: true, newQuantity: result.updatedBatch.quantityOnHand };
  });

export const startStockCountAction = permissionAction("stock:count")
  .schema(startStockCountSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    // Rule: At most one IN_PROGRESS stock count per warehouse
    const existingActive = await db.stockCount.findFirst({
      where: {
        warehouseId: parsedInput.warehouseId,
        status: StockCountStatus.IN_PROGRESS,
      },
    });

    if (existingActive) {
      throw new ConflictError(
        `A stock count (${existingActive.number}) is already in progress for this warehouse.`
      );
    }

    const warehouse = await db.warehouse.findUnique({
      where: { id: parsedInput.warehouseId },
      select: { code: true },
    });

    const stockCount = await db.$transaction(async (tx) => {
      const countNumber = await getNextSequenceNumber(tx, {
        warehouseId: parsedInput.warehouseId,
        branchCode: warehouse?.code || "BR",
        docType: "SC",
      });

      const count = await tx.stockCount.create({
        data: {
          warehouseId: parsedInput.warehouseId,
          number: countNumber,
          status: StockCountStatus.IN_PROGRESS,
          startedById: ctx.user.id,
        },
      });

      // Populate snapshot lines from batches in this warehouse
      const batchesWhere: Prisma.StockBatchWhereInput = {
        warehouseId: parsedInput.warehouseId,
      };

      if (parsedInput.categoryId) {
        batchesWhere.product = { categoryId: parsedInput.categoryId };
      }

      const batches = await tx.stockBatch.findMany({
        where: batchesWhere,
        select: { id: true, quantityOnHand: true },
      });

      if (batches.length > 0) {
        await tx.stockCountLine.createMany({
          data: batches.map((b) => ({
            stockCountId: count.id,
            batchId: b.id,
            systemQty: b.quantityOnHand,
          })),
        });
      }

      return count;
    }, { maxWait: 10000, timeout: 20000 });

    revalidatePath("/inventory/counts");
    return { success: true, stockCountId: stockCount.id };
  });

export const saveStockCountLineAction = permissionAction("stock:count")
  .schema(saveStockCountLineSchema)
  .action(async ({ parsedInput, ctx }) => {
    const count = await db.stockCount.findUnique({
      where: { id: parsedInput.stockCountId },
      select: { warehouseId: true, status: true },
    });

    if (!count) throw new NotFoundError("Stock count not found.");
    if (count.status !== StockCountStatus.IN_PROGRESS) {
      throw new ValidationError("Stock count is no longer in progress.");
    }

    assertWarehouseAccess(ctx.user, count.warehouseId);

    const line = await db.stockCountLine.findUnique({
      where: {
        stockCountId_batchId: {
          stockCountId: parsedInput.stockCountId,
          batchId: parsedInput.batchId,
        },
      },
    });

    if (!line) throw new NotFoundError("Stock count line not found.");

    const variance =
      parsedInput.countedQty === null ? null : parsedInput.countedQty - line.systemQty;

    const updated = await db.stockCountLine.update({
      where: { id: line.id },
      data: {
        countedQty: parsedInput.countedQty,
        variance,
      },
    });

    return { success: true, line: updated };
  });

export const completeStockCountAction = permissionAction("stock:count")
  .schema(completeStockCountSchema)
  .action(async ({ parsedInput, ctx }) => {
    const count = await db.stockCount.findUnique({
      where: { id: parsedInput.stockCountId },
      include: {
        lines: {
          include: { batch: true },
        },
      },
    });

    if (!count) throw new NotFoundError("Stock count not found.");
    if (count.status !== StockCountStatus.IN_PROGRESS) {
      throw new ValidationError("Stock count is already closed.");
    }

    assertWarehouseAccess(ctx.user, count.warehouseId);

    await db.$transaction(async (tx) => {
      for (const line of count.lines) {
        // If countedQty was entered and there is a variance
        if (line.countedQty !== null && line.variance !== null && line.variance !== 0) {
          await tx.stockBatch.update({
            where: { id: line.batchId },
            data: {
              quantityOnHand: line.countedQty,
            },
          });

          await tx.stockMovement.create({
            data: {
              warehouseId: count.warehouseId,
              productId: line.batch.productId,
              batchId: line.batchId,
              type: StockMovementType.COUNT_CORRECTION,
              quantityDelta: line.variance,
              unitCost: line.batch.unitCost,
              refType: "STOCK_COUNT",
              refId: count.id,
              reason: `Stock count reconciliation (${count.number}) variance: ${line.variance > 0 ? `+${line.variance}` : line.variance} base units`,
              createdById: ctx.user.id,
            },
          });
        }
      }

      await tx.stockCount.update({
        where: { id: count.id },
        data: {
          status: StockCountStatus.COMPLETED,
          completedAt: new Date(),
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    revalidatePath("/inventory");
    revalidatePath("/inventory/counts");
    revalidatePath(`/inventory/counts/${count.id}`);
    return { success: true };
  });

export const cancelStockCountAction = permissionAction("stock:count")
  .schema(cancelStockCountSchema)
  .action(async ({ parsedInput, ctx }) => {
    const count = await db.stockCount.findUnique({
      where: { id: parsedInput.stockCountId },
    });

    if (!count) throw new NotFoundError("Stock count not found.");
    if (count.status !== StockCountStatus.IN_PROGRESS) {
      throw new ValidationError("Only in-progress stock counts can be cancelled.");
    }

    assertWarehouseAccess(ctx.user, count.warehouseId);

    await db.stockCount.update({
      where: { id: count.id },
      data: {
        status: StockCountStatus.CANCELLED,
        completedAt: new Date(),
      },
    });

    revalidatePath("/inventory");
    revalidatePath("/inventory/counts");
    revalidatePath(`/inventory/counts/${count.id}`);
    return { success: true };
  });
