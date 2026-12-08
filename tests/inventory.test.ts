import { describe, expect, it } from "vitest";
import {
  openingStockSchema,
  stockAdjustmentSchema,
  stockWriteOffSchema,
  startStockCountSchema,
  saveStockCountLineSchema,
} from "@/features/inventory/schemas";
import { allocateFefo } from "@/lib/stock/fefo";
import { can } from "@/lib/rbac/permissions";
import { Role, Prisma } from "@prisma/client";

describe("Phase 5 — Inventory Schemas & Validation", () => {
  it("validates opening stock schema", () => {
    const valid = {
      warehouseId: "branch_1",
      productId: "prod_1",
      unitId: "unit_strip",
      quantity: 50,
      batchNumber: "BN-2026-001",
      expiryDate: "2027-12-31",
      unitCost: "25.50",
    };

    expect(() => openingStockSchema.parse(valid)).not.toThrow();
  });

  it("rejects non-positive quantities in opening stock", () => {
    const invalid = {
      warehouseId: "branch_1",
      productId: "prod_1",
      unitId: "unit_strip",
      quantity: 0,
      batchNumber: "BN-2026-001",
      expiryDate: "2027-12-31",
      unitCost: "25.50",
    };

    expect(() => openingStockSchema.parse(invalid)).toThrow(
      /Quantity must be greater than zero/
    );
  });

  it("validates stock adjustment schema", () => {
    expect(() =>
      stockAdjustmentSchema.parse({
        warehouseId: "branch_1",
        productId: "prod_1",
        batchId: "batch_1",
        direction: "OUT",
        quantity: 5,
        reason: "DAMAGE",
        notes: "Dropped bottle during shelf stocking",
      })
    ).not.toThrow();

    expect(() =>
      stockAdjustmentSchema.parse({
        warehouseId: "branch_1",
        productId: "prod_1",
        batchId: "batch_1",
        direction: "IN",
        quantity: -2, // Negative quantity rejected
        reason: "FOUND",
      })
    ).toThrow();
  });

  it("validates stock write-off schema", () => {
    expect(() =>
      stockWriteOffSchema.parse({
        warehouseId: "branch_1",
        productId: "prod_1",
        batchId: "batch_1",
        quantity: 12,
        type: "WRITE_OFF_EXPIRED",
        notes: "EFDA Certificate #998",
      })
    ).not.toThrow();
  });

  it("validates stock count schemas", () => {
    expect(() =>
      startStockCountSchema.parse({
        warehouseId: "branch_1",
        categoryId: "cat_1",
      })
    ).not.toThrow();

    expect(() =>
      saveStockCountLineSchema.parse({
        stockCountId: "count_1",
        batchId: "batch_1",
        countedQty: 45,
      })
    ).not.toThrow();

    expect(() =>
      saveStockCountLineSchema.parse({
        stockCountId: "count_1",
        batchId: "batch_1",
        countedQty: -1, // Negative counted quantity rejected
      })
    ).toThrow();
  });
});

describe("Phase 5 — Acceptance: Two batches with different expiries; selling 15 units consumes earlier batch first", () => {
  it("consumes 10 units from the earlier batch and 5 from the later batch", () => {
    const batch1 = {
      id: "batch_earlier",
      batchNumber: "BATCH-EARLIER-01",
      expiryDate: new Date("2026-07-01T00:00:00Z"),
      quantityOnHand: 10,
      unitCost: new Prisma.Decimal("20.0000"),
      receivedAt: new Date("2026-01-01T10:00:00Z"),
    };

    const batch2 = {
      id: "batch_later",
      batchNumber: "BATCH-LATER-02",
      expiryDate: new Date("2026-11-01T00:00:00Z"),
      quantityOnHand: 20,
      unitCost: new Prisma.Decimal("22.0000"),
      receivedAt: new Date("2026-01-15T10:00:00Z"),
    };

    const allocations = allocateFefo([batch2, batch1], 15, new Date("2026-06-01T00:00:00Z"));

    expect(allocations).toHaveLength(2);
    // Earlier batch must be allocated first
    expect(allocations[0].batchId).toBe("batch_earlier");
    expect(allocations[0].quantity).toBe(10);
    // Remainder (5 units) from later batch
    expect(allocations[1].batchId).toBe("batch_later");
    expect(allocations[1].quantity).toBe(5);
  });
});

describe("Phase 5 — RBAC Permissions for Inventory", () => {
  it("allows Store Keeper and Operations Manager to receive, adjust, count, and write off stock", () => {
    expect(can(Role.STORE_KEEPER, "stock:read")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:receive")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:adjust")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:count")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:writeoff")).toBe(true);

    expect(can(Role.ADMIN, "stock:receive")).toBe(true);
    expect(can(Role.ADMIN, "stock:adjust")).toBe(true);
  });

  it("denies Sales from warehouse stock operations", () => {
    expect(can(Role.SALES, "stock:read")).toBe(false);
    expect(can(Role.SALES, "stock:receive")).toBe(false);
    expect(can(Role.SALES, "stock:adjust")).toBe(false);
    expect(can(Role.SALES, "stock:count")).toBe(false);
    expect(can(Role.SALES, "stock:writeoff")).toBe(false);
  });
});
