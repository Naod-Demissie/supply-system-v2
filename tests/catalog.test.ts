import { describe, expect, it } from "vitest";
import {
  categorySchema,
  createProductSchema,
  updateProductPriceSchema,
  updateWarehouseProductSchema,
  duplicateCheckSchema,
} from "@/features/products/schemas";
import { can } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";

describe("Catalog Validation & Multi-Unit Rules", () => {
  it("validates a food product with 3 units (Bottle, Box, Carton) and barcodes", () => {
    const validProduct = {
      name: "Tomato Ketchup",
      brandName: "Addis Foods",
      size: "500g",
      manufacturer: "Addis Food Processing PLC",
      countryOfOrigin: "Ethiopia",
      storageCondition: "AMBIENT" as const,
      vatApplicable: true,
      trackExpiry: true,
      expiryAlertDays: 90,
      baseUnitName: "Bottle",
      isPublished: true,
      isActive: true,
      units: [
        {
          name: "Bottle",
          factor: 1,
          barcode: "629100000001",
          isBase: true,
          defaultPrice: "120.00",
        },
        {
          name: "Box",
          factor: 12,
          barcode: "629100000012",
          isBase: false,
          defaultPrice: "1400.00",
        },
        {
          name: "Carton",
          factor: 24,
          barcode: "629100000024",
          isBase: false,
          defaultPrice: "2750.00",
        },
      ],
    };

    expect(() => createProductSchema.parse(validProduct)).not.toThrow();
  });

  it("validates a refrigerated dairy product with delivery fee", () => {
    const validDairy = {
      name: "Cooking Cream",
      brandName: "Shola",
      size: "1L",
      variant: "Full Fat",
      manufacturer: "Lame Dairy",
      countryOfOrigin: "Ethiopia",
      storageCondition: "REFRIGERATED" as const,
      storageNotes: "Keep chilled between 2°C and 6°C",
      vatApplicable: true,
      trackExpiry: true,
      chargeDelivery: true,
      deliveryFee: "25.00",
      baseUnitName: "Pack",
      isPublished: true,
      isActive: true,
      units: [
        {
          name: "Pack",
          factor: 1,
          isBase: true,
          defaultPrice: "350.00",
          barcode: "SHOLA-CREAM-1L",
        },
        {
          name: "Carton",
          factor: 12,
          isBase: false,
          defaultPrice: "4100.00",
          barcode: "SHOLA-CREAM-CTN12",
        },
      ],
    };

    expect(() => createProductSchema.parse(validDairy)).not.toThrow();
  });

  it("fails if no unit is designated as base unit", () => {
    const invalid = {
      name: "Sunflower Oil",
      baseUnitName: "Bottle",
      storageCondition: "AMBIENT" as const,
      vatApplicable: true,
      isActive: true,
      units: [
        {
          name: "Carton",
          factor: 12,
          isBase: false,
          defaultPrice: "2400.00",
        },
      ],
    };

    const res = createProductSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("fails if multiple units are designated as base units", () => {
    const invalid = {
      name: "Berbere Spice",
      baseUnitName: "Sachet",
      storageCondition: "COOL_DRY" as const,
      vatApplicable: true,
      isActive: true,
      units: [
        {
          name: "Sachet",
          factor: 1,
          isBase: true,
          defaultPrice: "30.00",
        },
        {
          name: "Pack",
          factor: 1,
          isBase: true,
          defaultPrice: "30.00",
        },
      ],
    };

    const res = createProductSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("fails if base unit factor is not 1", () => {
    const invalid = {
      name: "Black Pepper",
      baseUnitName: "Jar",
      storageCondition: "AMBIENT" as const,
      vatApplicable: true,
      isActive: true,
      units: [
        {
          name: "Jar",
          factor: 10,
          isBase: true,
          defaultPrice: "150.00",
        },
      ],
    };

    const res = createProductSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("fails if duplicate barcodes exist within the same product", () => {
    const invalid = {
      name: "Chili Sauce",
      baseUnitName: "Bottle",
      storageCondition: "AMBIENT" as const,
      vatApplicable: true,
      isActive: true,
      units: [
        {
          name: "Bottle",
          factor: 1,
          barcode: "11223344",
          isBase: true,
          defaultPrice: "90.00",
        },
        {
          name: "Carton",
          factor: 12,
          barcode: "11223344",
          isBase: false,
          defaultPrice: "1000.00",
        },
      ],
    };

    const res = createProductSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("fails if duplicate unit names exist within the same product", () => {
    const invalid = {
      name: "Tomato Paste",
      baseUnitName: "Tin",
      storageCondition: "AMBIENT" as const,
      vatApplicable: true,
      isActive: true,
      units: [
        {
          name: "Tin",
          factor: 1,
          isBase: true,
          defaultPrice: "85.00",
        },
        {
          name: "tin",
          factor: 12,
          isBase: false,
          defaultPrice: "960.00",
        },
      ],
    };

    const res = createProductSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });

  it("validates Category schema", () => {
    expect(() => categorySchema.parse({ name: "Sauces & Condiments", sortOrder: 1 })).not.toThrow();
    expect(() => categorySchema.parse({ name: "" })).toThrow();
  });

  it("validates Price Update and Warehouse Product schema", () => {
    expect(() =>
      updateProductPriceSchema.parse({
        productUnitId: "unit-123",
        price: "42.50",
      })
    ).not.toThrow();

    expect(() =>
      updateProductPriceSchema.parse({
        productUnitId: "unit-123",
        price: "0",
      })
    ).toThrow();

    expect(() =>
      updateWarehouseProductSchema.parse({
        productId: "prod-1",
        warehouseId: "wh-1",
        reorderLevel: 50,
        isListed: true,
      })
    ).not.toThrow();
  });

  it("validates Duplicate Check schema", () => {
    expect(() =>
      duplicateCheckSchema.parse({
        name: "Tomato Ketchup",
      })
    ).not.toThrow();
    expect(() =>
      duplicateCheckSchema.parse({
        barcode: "629100000001",
      })
    ).not.toThrow();
  });
});

describe("Role-Based Access Control for Catalog", () => {
  it("allows Store Keeper to view products, and denies creating, updating, or changing prices", () => {
    expect(can(Role.STORE_KEEPER, "product:read")).toBe(true);
    expect(can(Role.STORE_KEEPER, "product:create")).toBe(false);
    expect(can(Role.STORE_KEEPER, "product:update")).toBe(false);
    expect(can(Role.STORE_KEEPER, "product:price")).toBe(false);
    expect(can(Role.STORE_KEEPER, "category:manage")).toBe(false);
  });

  it("denies Sales Rep from creating, updating, or changing product prices", () => {
    expect(can(Role.SALES, "product:read")).toBe(true);
    expect(can(Role.SALES, "product:create")).toBe(false);
    expect(can(Role.SALES, "product:update")).toBe(false);
    expect(can(Role.SALES, "product:price")).toBe(false);
    expect(can(Role.SALES, "category:manage")).toBe(false);
  });

  it("allows System Admin and Admin to change prices", () => {
    expect(can(Role.SYSTEM_ADMIN, "product:price")).toBe(true);
    expect(can(Role.ADMIN, "product:price")).toBe(true);
  });
});
