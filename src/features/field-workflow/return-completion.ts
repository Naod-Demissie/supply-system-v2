import { Prisma } from "@prisma/client";
import { applyStockMovement } from "@/server/services/stock.service";

export async function findOrCreateDestBatch(
  tx: Prisma.TransactionClient,
  destWarehouseId: string,
  sourceBatch: {
    productId: string;
    batchNumber: string;
    manufactureDate: Date | null;
    expiryDate: Date;
    unitCost: Prisma.Decimal;
    supplierId: string | null;
  }
) {
  const existing = await tx.stockBatch.findUnique({
    where: {
      warehouseId_productId_batchNumber_expiryDate: {
        warehouseId: destWarehouseId,
        productId: sourceBatch.productId,
        batchNumber: sourceBatch.batchNumber,
        expiryDate: sourceBatch.expiryDate,
      },
    },
    select: { id: true },
  });
  if (existing) return existing;

  return tx.stockBatch.create({
    data: {
      warehouseId: destWarehouseId,
      productId: sourceBatch.productId,
      batchNumber: sourceBatch.batchNumber,
      manufactureDate: sourceBatch.manufactureDate,
      expiryDate: sourceBatch.expiryDate,
      quantityOnHand: 0,
      unitCost: sourceBatch.unitCost,
      supplierId: sourceBatch.supplierId,
    },
    select: { id: true },
  });
}

export interface ReturnCompletionItem {
  productId: string;
  batchId: string;
  declaredQty: number;
  goodQty: number;
  damagedQty: number;
  expiredQty: number;
  unitCost: Prisma.Decimal;
  batch: {
    productId: string;
    batchNumber: string;
    manufactureDate: Date | null;
    expiryDate: Date;
    unitCost: Prisma.Decimal;
    supplierId: string | null;
  };
}

export async function completeStockReturn(
  tx: Prisma.TransactionClient,
  ret: {
    id: string;
    number: string;
    vanWarehouseId: string;
    warehouseId: string;
    salesUserId: string;
  },
  items: ReturnCompletionItem[],
  createdById: string
) {
  for (const item of items) {
    const totalCounted = item.goodQty + item.damagedQty + item.expiredQty;

    if (totalCounted > 0) {
      await applyStockMovement(tx, {
        warehouseId: ret.vanWarehouseId,
        productId: item.productId,
        batchId: item.batchId,
        type: "RETURN_OUT",
        quantityDelta: -totalCounted,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
    }

    if (item.goodQty > 0) {
      const destinationBatch = await findOrCreateDestBatch(
        tx,
        ret.warehouseId,
        item.batch
      );
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: "RETURN_IN",
        quantityDelta: item.goodQty,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
    }

    for (const [quantity, movementType, reason] of [
      [item.damagedQty, "WRITE_OFF_DAMAGED", "Damaged stock returned"],
      [item.expiredQty, "WRITE_OFF_EXPIRED", "Expired stock returned"],
    ] as const) {
      if (quantity <= 0) continue;
      const destinationBatch = await findOrCreateDestBatch(
        tx,
        ret.warehouseId,
        item.batch
      );
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: "RETURN_IN",
        quantityDelta: quantity,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: movementType,
        quantityDelta: -quantity,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        reason,
        createdById,
      });
    }

    if (totalCounted < item.declaredQty) {
      await tx.discrepancyRecord.create({
        data: {
          type: "RETURN_SHORT",
          salesUserId: ret.salesUserId,
          refType: "STOCK_RETURN",
          refId: ret.id,
          productId: item.productId,
          quantity: item.declaredQty - totalCounted,
          note: `Declared ${item.declaredQty}, counted ${totalCounted} on ${ret.number}`,
          recordedById: createdById,
        },
      });
    }
  }
}
