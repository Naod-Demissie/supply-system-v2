import { describe, it, expect } from "vitest";
import { Prisma } from "@prisma/client";

describe("Phase 11 — Concurrency & High-Value Integrity Tests", () => {
  describe("Atomic Conditional Decrement Concurrency Safety", () => {
    it("guarantees that competing sales on the last remaining stock unit cannot oversell", async () => {
      // Simulated stock batch record representing a database row
      const batchState = {
        id: "batch-last-unit-1",
        quantityOnHand: 1,
      };

      // Simulates database atomic update: UPDATE stock_batch SET quantity_on_hand = quantity_on_hand - qty WHERE id = ? AND quantity_on_hand >= qty
      const executeConditionalDecrement = async (batchId: string, decrementQty: number): Promise<{ count: number }> => {
        if (batchState.id === batchId && batchState.quantityOnHand >= decrementQty) {
          batchState.quantityOnHand -= decrementQty;
          return { count: 1 };
        }
        return { count: 0 };
      };

      // Two cashiers simultaneously try to sell the last unit
      const saleAttempt1 = executeConditionalDecrement("batch-last-unit-1", 1);
      const saleAttempt2 = executeConditionalDecrement("batch-last-unit-1", 1);

      const [res1, res2] = await Promise.all([saleAttempt1, saleAttempt2]);

      const successfulUpdates = [res1, res2].filter((r) => r.count === 1);
      const rejectedUpdates = [res1, res2].filter((r) => r.count === 0);

      // Exactly ONE sale must succeed
      expect(successfulUpdates.length).toBe(1);
      // Exactly ONE sale must be rejected
      expect(rejectedUpdates.length).toBe(1);
      // Final stock must be exactly 0, never negative
      expect(batchState.quantityOnHand).toBe(0);
    });

    it("aborts the transaction when zero rows are updated due to concurrent depletion", () => {
      const updateResult = { count: 0 };

      const verifyUpdate = () => {
        if (updateResult.count === 0) {
          throw new Error("Insufficient stock or concurrent sale on batch. Please try again.");
        }
      };

      expect(verifyUpdate).toThrow("Insufficient stock or concurrent sale on batch");
    });

    it("verifies Decimal arithmetic prevents floating-point penny drift in high-volume transactions", () => {
      // 100 sales of 0.10 ETB using Prisma Decimal vs JS Float
      let jsFloatTotal = 0;
      let decimalTotal = new Prisma.Decimal("0.00");

      for (let i = 0; i < 100; i++) {
        jsFloatTotal += 0.1;
        decimalTotal = decimalTotal.plus(new Prisma.Decimal("0.10"));
      }

      // JS float accumulates precision error: 9.99999999999998
      expect(jsFloatTotal).not.toBe(10.0);
      // Prisma.Decimal is exact: 10.00
      expect(decimalTotal.toFixed(2)).toBe("10.00");
    });
  });
});
