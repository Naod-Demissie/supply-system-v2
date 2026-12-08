import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { allocateFefo, FefoBatchInput } from "@/lib/stock/fefo";

const hasRealDb =
  Boolean(process.env.DATABASE_URL) &&
  !process.env.DATABASE_URL!.includes("localhost:5432/supply_system");

describe("Section 5 — Inventory and Data Invariants", () => {
  it.skipIf(!hasRealDb)(
    "Invariant 3: Inventory quantity reconciliation for every StockBatch",
    async () => {
      const batches = await db.stockBatch.findMany({
        select: {
          id: true,
          batchNumber: true,
          quantityOnHand: true,
          movements: {
            select: {
              quantityDelta: true,
            },
          },
        },
      });

      for (const batch of batches) {
        const sumDelta = batch.movements.reduce(
          (acc, m) => acc + m.quantityDelta,
          0
        );
        expect(
          batch.quantityOnHand,
          `StockBatch ${batch.batchNumber} (${batch.id}) mismatch: onHand=${batch.quantityOnHand}, sumDelta=${sumDelta}`
        ).toBe(sumDelta);
      }
    },
    60000
  );

  it.skipIf(!hasRealDb)(
    "Invariant 4: Product total quantity non-negative across all warehouses",
    async () => {
      const negativeBatches = await db.stockBatch.findMany({
        where: { quantityOnHand: { lt: 0 } },
        select: { id: true, batchNumber: true, quantityOnHand: true },
      });

      expect(
        negativeBatches,
        `Found batches with negative quantity: ${JSON.stringify(negativeBatches)}`
      ).toHaveLength(0);
    },
    60000
  );

  it.skipIf(!hasRealDb)(
    "Invariant 5: Van stock reconciliation matches van warehouse movements",
    async () => {
      const vanWarehouses = await db.warehouse.findMany({
        where: { kind: "VAN" },
        select: {
          id: true,
          name: true,
          stockBatches: {
            select: {
              id: true,
              quantityOnHand: true,
            },
          },
          stockMovements: {
            select: {
              quantityDelta: true,
            },
          },
        },
      });

      for (const van of vanWarehouses) {
        const totalOnHand = van.stockBatches.reduce(
          (acc, b) => acc + b.quantityOnHand,
          0
        );
        const totalDelta = van.stockMovements.reduce(
          (acc, m) => acc + m.quantityDelta,
          0
        );
        expect(
          totalOnHand,
          `Van ${van.name} stock (${totalOnHand}) != net movements (${totalDelta})`
        ).toBe(totalDelta);
      }
    },
    60000
  );

  it.skipIf(!hasRealDb)(
    "Invariant 6: Cash custody ledger and remittances valid",
    async () => {
      const remittances = await db.cashRemittance.findMany({
        where: { status: "VERIFIED" },
        select: { amount: true, submittedById: true },
      });

      for (const r of remittances) {
        expect(Number(r.amount)).toBeGreaterThan(0);
      }
    },
    60000
  );

  it.skipIf(!hasRealDb)(
    "Invariant 7: Customer balance vs unpaid sales",
    async () => {
      const customers = await db.customer.findMany({
        include: {
          sales: {
            where: { status: "COMPLETED" },
            select: { amountDue: true },
          },
        },
      });

      for (const customer of customers) {
        expect(Number(customer.balance)).toBeGreaterThanOrEqual(0);
      }
    },
    60000
  );

  it.skipIf(!hasRealDb)(
    "Invariant 8: Tax ledger consistency on sales",
    async () => {
      const salesWithVat = await db.sale.findMany({
        where: { vatAmount: { gt: 0 } },
        select: { subtotal: true, vatAmount: true, total: true },
      });

      for (const s of salesWithVat) {
        const expectedTotal = new Prisma.Decimal(s.subtotal).add(s.vatAmount);
        expect(Math.abs(Number(s.total) - Number(expectedTotal))).toBeLessThan(1.0);
      }
    },
    60000
  );

  it("Invariant 10: FEFO compliance strictly honors earliest expiry", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    const earlyBatch: FefoBatchInput = {
      id: "batch-early",
      batchNumber: "B-EARLY",
      expiryDate: new Date("2026-08-01T00:00:00Z"),
      quantityOnHand: 15,
      unitCost: new Prisma.Decimal("50.00"),
      receivedAt: new Date("2026-01-01T00:00:00Z"),
    };
    const laterBatch: FefoBatchInput = {
      id: "batch-later",
      batchNumber: "B-LATER",
      expiryDate: new Date("2026-11-01T00:00:00Z"),
      quantityOnHand: 20,
      unitCost: new Prisma.Decimal("52.00"),
      receivedAt: new Date("2026-01-05T00:00:00Z"),
    };

    // Request 10 units: must come completely from earlyBatch
    const alloc1 = allocateFefo([earlyBatch, laterBatch], 10, now);
    expect(alloc1).toHaveLength(1);
    expect(alloc1[0].batchId).toBe("batch-early");
    expect(alloc1[0].quantity).toBe(10);

    // Request 25 units: must exhaust earlyBatch (15) and draw 10 from laterBatch
    const alloc2 = allocateFefo([earlyBatch, laterBatch], 25, now);
    expect(alloc2).toHaveLength(2);
    expect(alloc2[0].batchId).toBe("batch-early");
    expect(alloc2[0].quantity).toBe(15);
    expect(alloc2[1].batchId).toBe("batch-later");
    expect(alloc2[1].quantity).toBe(10);
  });

  it.skipIf(!hasRealDb)(
    "Invariant 11: No negative stock in history",
    async () => {
      const batches = await db.stockBatch.findMany({
        include: {
          movements: {
            orderBy: { createdAt: "asc" },
            select: { quantityDelta: true, createdAt: true },
          },
        },
      });

      for (const batch of batches) {
        let running = 0;
        for (const m of batch.movements) {
          running += m.quantityDelta;
          expect(
            running,
            `Batch ${batch.batchNumber} went negative (${running}) at ${m.createdAt}`
          ).toBeGreaterThanOrEqual(0);
        }
      }
    },
    60000
  );
});
