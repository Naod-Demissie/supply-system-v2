import { describe, expect, it } from "vitest";
import { allocateFefo, InsufficientStockError, FefoBatchInput } from "@/lib/stock/fefo";
import { Prisma } from "@prisma/client";

describe("Phase 5 — FEFO (First-Expiry-First-Out) Allocation Engine", () => {
  const asOf = new Date("2026-06-01T12:00:00Z");

  const batchA: FefoBatchInput = {
    id: "batch_a",
    batchNumber: "BA-001",
    expiryDate: new Date("2026-08-01T00:00:00Z"), // Expires August 2026 (earlier)
    quantityOnHand: 10,
    unitCost: new Prisma.Decimal("15.5000"),
    receivedAt: new Date("2026-01-10T09:00:00Z"),
  };

  const batchB: FefoBatchInput = {
    id: "batch_b",
    batchNumber: "BB-002",
    expiryDate: new Date("2026-12-01T00:00:00Z"), // Expires December 2026 (later)
    quantityOnHand: 20,
    unitCost: new Prisma.Decimal("16.0000"),
    receivedAt: new Date("2026-02-15T11:00:00Z"),
  };

  const batchExpired: FefoBatchInput = {
    id: "batch_exp",
    batchNumber: "BEXP-000",
    expiryDate: new Date("2026-05-01T00:00:00Z"), // Expired May 2026
    quantityOnHand: 50,
    unitCost: new Prisma.Decimal("10.0000"),
    receivedAt: new Date("2025-05-01T08:00:00Z"),
  };

  it("allocates completely from a single earlier-expiring batch", () => {
    const allocations = allocateFefo([batchA, batchB], 5, asOf);
    expect(allocations).toHaveLength(1);
    expect(allocations[0].batchId).toBe("batch_a");
    expect(allocations[0].quantity).toBe(5);
    expect(allocations[0].unitCost.toString()).toBe("15.5");
  });

  it("spans batches by consuming the earlier batch first and remainder from next batch", () => {
    // Request 15 units: 10 from batchA (earliest expiry), 5 from batchB
    const allocations = allocateFefo([batchA, batchB], 15, asOf);
    expect(allocations).toHaveLength(2);

    expect(allocations[0].batchId).toBe("batch_a");
    expect(allocations[0].quantity).toBe(10);

    expect(allocations[1].batchId).toBe("batch_b");
    expect(allocations[1].quantity).toBe(5);
  });

  it("allocates exact boundary without over-allocating", () => {
    // Request exact sum of batchA + batchB = 30
    const allocations = allocateFefo([batchA, batchB], 30, asOf);
    expect(allocations).toHaveLength(2);
    expect(allocations[0].quantity).toBe(10);
    expect(allocations[1].quantity).toBe(20);
  });

  it("completely excludes expired batches even if they have stock", () => {
    // Total available non-expired = 10 + 20 = 30
    // batchExpired has 50 units, but must be ignored
    expect(() => allocateFefo([batchExpired, batchA], 15, asOf)).toThrowError(
      InsufficientStockError
    );

    // Can allocate up to 10 from batchA
    const allocations = allocateFefo([batchExpired, batchA], 8, asOf);
    expect(allocations).toHaveLength(1);
    expect(allocations[0].batchId).toBe("batch_a");
    expect(allocations[0].quantity).toBe(8);
  });

  it("throws InsufficientStockError with accurate shortfall and available figures", () => {
    try {
      allocateFefo([batchA, batchB], 35, asOf);
      expect.fail("Should have thrown InsufficientStockError");
    } catch (err) {
      expect(err).toBeInstanceOf(InsufficientStockError);
      const stockErr = err as InsufficientStockError;
      expect(stockErr.requested).toBe(35);
      expect(stockErr.available).toBe(30);
      expect(stockErr.shortfall).toBe(5);
    }
  });

  it("uses oldest receivedAt as tiebreaker when expiry dates are identical", () => {
    const batchTieOlder: FefoBatchInput = {
      id: "tie_older",
      batchNumber: "TIE-1",
      expiryDate: new Date("2026-10-01T00:00:00Z"),
      quantityOnHand: 10,
      unitCost: new Prisma.Decimal("12.0000"),
      receivedAt: new Date("2026-01-01T10:00:00Z"), // Received first
    };

    const batchTieNewer: FefoBatchInput = {
      id: "tie_newer",
      batchNumber: "TIE-2",
      expiryDate: new Date("2026-10-01T00:00:00Z"),
      quantityOnHand: 10,
      unitCost: new Prisma.Decimal("12.0000"),
      receivedAt: new Date("2026-03-01T10:00:00Z"), // Received later
    };

    const allocations = allocateFefo([batchTieNewer, batchTieOlder], 5, asOf);
    expect(allocations).toHaveLength(1);
    expect(allocations[0].batchId).toBe("tie_older");
  });
});
