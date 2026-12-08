import { describe, expect, it } from "vitest";
import {
  countStockReturnSchema,
  createInventoryStockReturnSchema,
  createStockIssueSchema,
  createStockRequestSchema,
} from "@/features/field-workflow/schemas";
import { buildInventoryReturnItems } from "@/features/field-workflow/return-form-utils";
import {
  aggregateProductQuantities,
  groupItemsByProduct,
} from "@/features/field-workflow/stock-display-utils";

describe("warehouse issue and return validation", () => {
  it("groups batch rows by product without losing batch items", () => {
    expect(
      groupItemsByProduct([
        { productId: "product-1", batch: "batch-1" },
        { productId: "product-1", batch: "batch-2" },
        { productId: "product-2", batch: "batch-3" },
      ])
    ).toEqual([
      {
        productId: "product-1",
        items: [
          { productId: "product-1", batch: "batch-1" },
          { productId: "product-1", batch: "batch-2" },
        ],
      },
      {
        productId: "product-2",
        items: [{ productId: "product-2", batch: "batch-3" }],
      },
    ]);
  });

  it("aggregates batch quantities into one row per product", () => {
    const result = aggregateProductQuantities(
      [
        {
          product: {
            id: "product-1",
            name: "Product A",
            baseUnitName: "tablet",
          },
          quantity: 3,
        },
        {
          product: {
            id: "product-1",
            name: "Product A",
            baseUnitName: "tablet",
          },
          quantity: 4,
        },
        {
          product: {
            id: "product-2",
            name: "Product B",
            baseUnitName: "bottle",
          },
          quantity: 8,
        },
      ],
      (item) => item.quantity
    );

    expect(result).toEqual([
      {
        product: {
          id: "product-1",
          name: "Product A",
          baseUnitName: "tablet",
        },
        quantity: 7,
      },
      {
        product: {
          id: "product-2",
          name: "Product B",
          baseUnitName: "bottle",
        },
        quantity: 8,
      },
    ]);
  });

  it("accepts multiple issue product rows with units and quantities", () => {
    const result = createStockIssueSchema.safeParse({
      warehouseId: "warehouse-1",
      salesUserId: "sales-1",
      items: [
        { productId: "product-1", productUnitId: "unit-1", quantity: "4" },
        { productId: "product-2", productUnitId: "unit-2", quantity: "7" },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items.map((item) => item.quantity)).toEqual([4, 7]);
    }
  });

  it("accepts a request containing multiple distinct products", () => {
    const result = createStockRequestSchema.safeParse({
      notes: "Weekly replenishment",
      items: [
        { productId: "product-1", productUnitId: "unit-1", quantity: "4" },
        { productId: "product-2", productUnitId: "unit-2", quantity: "7" },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items.map((item) => item.quantity)).toEqual([4, 7]);
    }
  });

  it("rejects duplicate products in one stock request", () => {
    const result = createStockRequestSchema.safeParse({
      items: [
        { productId: "product-1", productUnitId: "unit-1", quantity: 2 },
        { productId: "product-1", productUnitId: "unit-1", quantity: 3 },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("accepts unit and quantity rows for inventory returns", () => {
    const result = createInventoryStockReturnSchema.safeParse({
      warehouseId: "warehouse-1",
      salesUserId: "sales-1",
      items: [
        { productId: "product-1", productUnitId: "unit-1", quantity: "3" },
      ],
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items[0].quantity).toBe(3);
    }
  });

  it("prepopulates return rows with all van products and their full base-unit stock", () => {
    const result = buildInventoryReturnItems([
      {
        quantityOnHand: 3,
        product: {
          id: "product-1",
          units: [
            { id: "unit-1", factor: 1 },
            { id: "unit-2", factor: 6 },
          ],
        },
      },
      {
        quantityOnHand: 4,
        product: {
          id: "product-1",
          units: [
            { id: "unit-1", factor: 1 },
            { id: "unit-2", factor: 6 },
          ],
        },
      },
      {
        quantityOnHand: 8,
        product: {
          id: "product-2",
          units: [{ id: "unit-3", factor: 1 }],
        },
      },
    ]);

    expect(result).toEqual([
      { productId: "product-1", productUnitId: "unit-1", quantity: 7 },
      { productId: "product-2", productUnitId: "unit-3", quantity: 8 },
    ]);
  });

  it("rejects duplicate return count rows", () => {
    const result = countStockReturnSchema.safeParse({
      returnId: "return-1",
      items: [
        { itemId: "line-1", goodQty: 1, damagedQty: 0, expiredQty: 0 },
        { itemId: "line-1", goodQty: 1, damagedQty: 0, expiredQty: 0 },
      ],
    });

    expect(result.success).toBe(false);
  });
});
