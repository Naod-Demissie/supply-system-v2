import { Prisma } from "@prisma/client";

export class InsufficientStockError extends Error {
  public readonly shortfall: number;
  public readonly available: number;
  public readonly requested: number;

  constructor(shortfall: number, available: number, requested: number) {
    super(
      `Insufficient non-expired stock. Requested: ${requested}, Available: ${available}, Shortfall: ${shortfall}`
    );
    this.name = "InsufficientStockError";
    this.shortfall = shortfall;
    this.available = available;
    this.requested = requested;
  }
}

export interface FefoBatchInput {
  id: string;
  batchNumber: string;
  expiryDate: Date;
  quantityOnHand: number;
  unitCost: Prisma.Decimal | number | string;
  receivedAt: Date;
}

export interface FefoAllocation {
  batchId: string;
  batchNumber: string;
  expiryDate: Date;
  quantity: number;
  unitCost: Prisma.Decimal;
}

/**
 * Normalizes a date to UTC midnight for date-only comparison.
 */
function toUtcMidnight(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Pure First-Expiry-First-Out (FEFO) stock allocation service.
 *
 * Rules:
 * 1. Excludes batches that are expired as of the reference date (expiryDate < todayUtcMidnight).
 * 2. Excludes batches with zero or negative quantityOnHand.
 * 3. Sorts candidate batches by earliest expiryDate ascending.
 *    Tiebreaker: oldest receivedAt ascending.
 * 4. Allocates stock until requestedBaseQty is completely satisfied.
 * 5. Throws InsufficientStockError if the total non-expired stock is less than requestedBaseQty.
 */
export interface FefoOptions {
  excludeNearExpiryDays?: number | null;
}

export function allocateFefo(
  batches: readonly FefoBatchInput[],
  requestedBaseQty: number,
  asOfDate: Date = new Date(),
  options?: FefoOptions
): FefoAllocation[] {
  if (requestedBaseQty <= 0) {
    throw new Error("Requested quantity must be greater than zero");
  }

  const todayMidnight = toUtcMidnight(asOfDate);
  const excludeDays =
    options?.excludeNearExpiryDays && options.excludeNearExpiryDays > 0
      ? options.excludeNearExpiryDays
      : 0;
  const minAllowedMidnight =
    excludeDays > 0
      ? todayMidnight + excludeDays * 24 * 60 * 60 * 1000
      : todayMidnight;

  // Filter out expired batches, near-expiry blocked batches, and batches with no stock
  const validBatches = batches.filter((b) => {
    const batchExpiry = toUtcMidnight(new Date(b.expiryDate));
    if (b.quantityOnHand <= 0) return false;
    if (excludeDays > 0) {
      return batchExpiry > minAllowedMidnight;
    }
    return batchExpiry >= todayMidnight;
  });

  // Sort: earliest expiry first, then oldest receivedAt first
  const sortedBatches = [...validBatches].sort((a, b) => {
    const expiryDiff =
      toUtcMidnight(new Date(a.expiryDate)) - toUtcMidnight(new Date(b.expiryDate));
    if (expiryDiff !== 0) return expiryDiff;

    return new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime();
  });

  let remaining = requestedBaseQty;
  const allocations: FefoAllocation[] = [];

  for (const batch of sortedBatches) {
    if (remaining <= 0) break;

    const allocQty = Math.min(batch.quantityOnHand, remaining);
    allocations.push({
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      expiryDate: new Date(batch.expiryDate),
      quantity: allocQty,
      unitCost: new Prisma.Decimal(batch.unitCost),
    });

    remaining -= allocQty;
  }

  if (remaining > 0) {
    const available = requestedBaseQty - remaining;
    throw new InsufficientStockError(remaining, available, requestedBaseQty);
  }

  return allocations;
}
