import { Prisma } from "@prisma/client";
import { allocateFefo as allocateFefoFromBatches, FefoAllocation } from "@/lib/stock/fefo";

export { InsufficientStockError } from "@/lib/stock/fefo";
export type { FefoAllocation } from "@/lib/stock/fefo";

export interface AllocateWarehouseFefoInput {
  warehouseId: string;
  productId: string;
  baseQuantity: number;
  excludeNearExpiry?: boolean;
  asOfDate?: Date;
}

/**
 * Queries candidate batches for (warehouseId, productId) inside a transaction
 * and runs FEFO allocation, respecting Setting.blockNearExpiryDays when
 * excludeNearExpiry is true.
 */
export async function allocateFefoForLocation(
  tx: Prisma.TransactionClient,
  input: AllocateWarehouseFefoInput
): Promise<FefoAllocation[]> {
  let excludeNearExpiryDays: number | null = null;
  if (input.excludeNearExpiry !== false) {
    const setting = await tx.setting.findUnique({
      where: { id: "singleton" },
      select: { blockNearExpiryDays: true },
    });
    excludeNearExpiryDays = setting?.blockNearExpiryDays ?? null;
  }

  const batches = await tx.stockBatch.findMany({
    where: {
      warehouseId: input.warehouseId,
      productId: input.productId,
      quantityOnHand: { gt: 0 },
    },
    select: {
      id: true,
      batchNumber: true,
      expiryDate: true,
      quantityOnHand: true,
      unitCost: true,
      receivedAt: true,
    },
    orderBy: [{ expiryDate: "asc" }, { receivedAt: "asc" }],
  });

  return allocateFefoFromBatches(
    batches,
    input.baseQuantity,
    input.asOfDate ?? new Date(),
    { excludeNearExpiryDays }
  );
}
