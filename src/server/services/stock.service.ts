import { Prisma, StockMovementType } from "@prisma/client";
import { ConflictError, NotFoundError } from "@/lib/rbac/guards";

export interface ApplyStockMovementInput {
  warehouseId: string;
  productId: string;
  batchId: string;
  type: StockMovementType;
  quantityDelta: number; // + incoming, - outgoing (base units)
  unitCost: Prisma.Decimal | string | number;
  refType?: string | null;
  refId?: string | null;
  reason?: string | null;
  createdById: string;
}

/**
 * Single authoritative service for all stock quantity changes.
 * Runs inside an existing Prisma transaction, updates StockBatch.quantityOnHand
 * (never allowing negative stock), and writes an immutable StockMovement row.
 */
export async function applyStockMovement(
  tx: Prisma.TransactionClient,
  input: ApplyStockMovementInput
) {
  if (!Number.isInteger(input.quantityDelta) || input.quantityDelta === 0) {
    throw new ConflictError("Stock movement quantityDelta must be a non-zero integer.");
  }

  const batch = await tx.stockBatch.findUnique({
    where: { id: input.batchId },
    select: {
      id: true,
      warehouseId: true,
      productId: true,
      quantityOnHand: true,
      batchNumber: true,
    },
  });

  if (!batch) {
    throw new NotFoundError(`Stock batch ${input.batchId} not found.`);
  }
  if (batch.warehouseId !== input.warehouseId || batch.productId !== input.productId) {
    throw new ConflictError("Stock batch does not belong to the specified warehouse/product.");
  }

  const nextQty = batch.quantityOnHand + input.quantityDelta;
  if (nextQty < 0) {
    throw new ConflictError(
      `Insufficient stock in batch ${batch.batchNumber}: available ${batch.quantityOnHand}, requested ${Math.abs(input.quantityDelta)}.`
    );
  }

  const updatedBatch = await tx.stockBatch.update({
    where: { id: batch.id },
    data: { quantityOnHand: nextQty },
  });

  const movement = await tx.stockMovement.create({
    data: {
      warehouseId: input.warehouseId,
      productId: input.productId,
      batchId: input.batchId,
      type: input.type,
      quantityDelta: input.quantityDelta,
      unitCost: new Prisma.Decimal(input.unitCost),
      refType: input.refType ?? null,
      refId: input.refId ?? null,
      reason: input.reason ?? null,
      createdById: input.createdById,
    },
  });

  return { batch: updatedBatch, movement };
}
