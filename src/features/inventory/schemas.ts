import { z } from "zod";

export const ADJUSTMENT_REASONS = [
  "FOUND",
  "MISCOUNT",
  "DAMAGE",
  "THEFT",
  "OTHER",
] as const;

export const openingStockSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  productId: z.string().min(1, "Product is required"),
  unitId: z.string().min(1, "Unit is required"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be greater than zero"),
  batchNumber: z
    .string()
    .trim()
    .min(1, "Batch number is required")
    .max(60, "Batch number cannot exceed 60 characters"),
  expiryDate: z
    .string()
    .min(1, "Expiry date is required")
    .refine((val) => {
      const d = new Date(val);
      if (isNaN(d.getTime())) return false;
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      return d > today;
    }, "Expiry date must be in the future"),
  unitCost: z
    .string()
    .trim()
    .min(1, "Unit cost is required")
    .regex(/^\d+(\.\d{1,4})?$/, "Unit cost must be a valid positive amount (e.g. 12.50)"),
  supplierId: z.string().optional().or(z.literal("")),
});

export const stockAdjustmentSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  productId: z.string().min(1, "Product is required"),
  batchId: z.string().min(1, "Batch is required"),
  direction: z.enum(["IN", "OUT"]),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be greater than zero"),
  reason: z.enum(ADJUSTMENT_REASONS),
  notes: z.string().trim().max(255).optional().or(z.literal("")),
});

export const stockWriteOffSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  productId: z.string().min(1, "Product is required"),
  batchId: z.string().min(1, "Batch is required"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .positive("Quantity must be greater than zero"),
  type: z.enum(["WRITE_OFF_EXPIRED", "WRITE_OFF_DAMAGED"]),
  notes: z.string().trim().max(255).optional().or(z.literal("")),
});

export const startStockCountSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  categoryId: z.string().optional().or(z.literal("")),
});

export const saveStockCountLineSchema = z.object({
  stockCountId: z.string().min(1, "Stock count ID is required"),
  batchId: z.string().min(1, "Batch ID is required"),
  countedQty: z
    .number()
    .int("Counted quantity must be a whole number")
    .min(0, "Counted quantity cannot be negative")
    .nullable(),
});

export const completeStockCountSchema = z.object({
  stockCountId: z.string().min(1, "Stock count ID is required"),
});

export const cancelStockCountSchema = z.object({
  stockCountId: z.string().min(1, "Stock count ID is required"),
  reason: z.string().trim().max(255).optional().or(z.literal("")),
});

export type OpeningStockInput = z.infer<typeof openingStockSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
export type StockWriteOffInput = z.infer<typeof stockWriteOffSchema>;
export type StartStockCountInput = z.infer<typeof startStockCountSchema>;
export type SaveStockCountLineInput = z.infer<typeof saveStockCountLineSchema>;
export type CompleteStockCountInput = z.infer<typeof completeStockCountSchema>;
export type CancelStockCountInput = z.infer<typeof cancelStockCountSchema>;
