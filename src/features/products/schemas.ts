import { z } from "zod";

export const storageConditionEnum = z.enum([
  "AMBIENT",
  "COOL_DRY",
  "REFRIGERATED",
  "FROZEN",
]);

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(60, "Category name cannot exceed 60 characters"),
  nameAm: z.string().trim().max(80).optional().nullable().or(z.literal("")),
  slug: z.string().trim().max(80).optional().or(z.literal("")),
  imageUrl: z.string().trim().optional().nullable().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).default(0),
  parentId: z.string().optional().nullable().or(z.literal("")),
  isActive: z.boolean().default(true),
});

export const updateCategorySchema = categorySchema.extend({
  id: z.string().min(1, "Category ID is required"),
});

export const productUnitSchema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Unit name is required")
    .max(40, "Unit name cannot exceed 40 characters"),
  factor: z.coerce
    .number()
    .int("Factor must be a whole number")
    .min(1, "Factor must be at least 1"),
  barcode: z
    .string()
    .trim()
    .max(100, "Barcode is too long")
    .optional()
    .or(z.literal("")),
  isBase: z.boolean(),
  defaultPrice: z
    .string()
    .trim()
    .min(1, "Default price is required")
    .regex(/^\d+(\.\d{1,2})?$/, "Price must be a valid positive amount (e.g. 25.50)"),
});

export const productBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Product name must be at least 2 characters")
    .max(150, "Product name cannot exceed 150 characters"),
  nameAm: z.string().trim().max(150).optional().or(z.literal("")),
  slug: z.string().trim().max(180).optional().or(z.literal("")),
  brandName: z
    .string()
    .trim()
    .max(120, "Brand name cannot exceed 120 characters")
    .optional()
    .or(z.literal("")),
  description: z.string().trim().optional().or(z.literal("")),
  descriptionAm: z.string().trim().optional().or(z.literal("")),
  imageUrl: z.string().trim().optional().or(z.literal("")),
  images: z.array(z.string().trim().min(1)).optional().default([]),
  size: z.string().trim().max(50).optional().or(z.literal("")),
  variant: z.string().trim().max(80).optional().or(z.literal("")),
  manufacturer: z
    .string()
    .trim()
    .max(120, "Manufacturer cannot exceed 120 characters")
    .optional()
    .or(z.literal("")),
  countryOfOrigin: z
    .string()
    .trim()
    .max(80, "Country of origin cannot exceed 80 characters")
    .optional()
    .or(z.literal("")),
  categoryId: z.string().optional().or(z.literal("")),
  trackExpiry: z.boolean().default(true),
  expiryAlertDays: z.coerce
    .number()
    .int()
    .min(1, "Expiry alert days must be at least 1")
    .max(730, "Expiry alert days cannot exceed 730")
    .nullable()
    .optional(),
  storageCondition: storageConditionEnum.default("AMBIENT"),
  storageNotes: z.string().trim().max(300).optional().or(z.literal("")),
  vatApplicable: z.boolean().default(true),
  chargeDelivery: z.boolean().default(false),
  deliveryFee: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Delivery fee must be a valid amount")
    .optional()
    .nullable()
    .or(z.literal("")),
  isPublished: z.boolean().default(false),
  baseUnitName: z
    .string()
    .trim()
    .min(1, "Base unit name is required (e.g. bottle, piece, kg)")
    .max(40, "Base unit name cannot exceed 40 characters"),
  isActive: z.boolean().default(true),
  units: z
    .array(productUnitSchema)
    .min(1, "At least one unit (the base unit) is required"),
});

function validateUnits(
  units: z.infer<typeof productUnitSchema>[],
  ctx: z.RefinementCtx
) {
  const baseUnits = units.filter((u) => u.isBase);
  if (baseUnits.length !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Exactly one unit must be designated as the base unit",
      path: ["units"],
    });
  } else if (baseUnits[0].factor !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Base unit factor must be exactly 1",
      path: ["units", "0", "factor"],
    });
  }

  const unitNames = units.map((u) => u.name.trim().toLowerCase());
  if (new Set(unitNames).size !== unitNames.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Unit names must be unique within the product",
      path: ["units"],
    });
  }

  const barcodes = units
    .map((u) => u.barcode?.trim())
    .filter((b): b is string => !!b && b.length > 0);
  if (new Set(barcodes).size !== barcodes.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Barcodes must be unique across units",
      path: ["units"],
    });
  }
}

export const createProductSchema = productBaseSchema.superRefine((data, ctx) => {
  validateUnits(data.units, ctx);
});

export const updateProductSchema = productBaseSchema
  .extend({
    id: z.string().min(1, "Product ID is required"),
    updatedAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    validateUnits(data.units, ctx);
  });

export const updateProductPriceSchema = z.object({
  productUnitId: z.string().min(1, "Unit ID is required"),
  warehouseId: z.string().optional().nullable(),
  price: z
    .string()
    .trim()
    .min(1, "Price is required")
    .regex(/^\d+(\.\d{1,2})?$/, "Price must be a valid positive amount (e.g. 25.50)")
    .refine((v) => Number(v) > 0, "Price must be greater than 0"),
});

export const updateWarehouseProductSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse ID is required"),
  productId: z.string().min(1, "Product ID is required"),
  reorderLevel: z.coerce.number().int().min(0, "Reorder level must be 0 or greater"),
  isListed: z.boolean(),
});

export const duplicateCheckSchema = z.object({
  name: z.string().trim().optional(),
  brandName: z.string().trim().optional(),
  size: z.string().trim().optional(),
  manufacturer: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  excludeId: z.string().optional(),
});

export const barcodeLookupSchema = z.object({
  barcode: z.string().trim().min(1, "Barcode is required"),
  warehouseId: z.string().optional(),
});

export type CategoryInput = z.infer<typeof categorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ProductUnitInput = z.infer<typeof productUnitSchema>;
export type ProductInput = z.infer<typeof productBaseSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type UpdateProductPriceInput = z.infer<typeof updateProductPriceSchema>;
export type UpdateWarehouseProductInput = z.infer<typeof updateWarehouseProductSchema>;
export type DuplicateCheckInput = z.infer<typeof duplicateCheckSchema>;
export type BarcodeLookupInput = z.infer<typeof barcodeLookupSchema>;
