import { z } from "zod";

export const createStockIssueSchema = z.object({
  issueId: z.string().optional(),
  warehouseId: z.string().min(1),
  salesUserId: z.string().min(1),
  requestId: z.string().optional(),
  notes: z.string().trim().optional(),
  isDraft: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productUnitId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
        unitPrice: z.coerce.number().min(0).optional(),
        remark: z.string().trim().max(250).optional(),
      })
    )
    .min(1),
});

export const reloadStockIssueSchema = z.object({
  issueId: z.string().min(1),
  isDraft: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productUnitId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
        unitPrice: z.coerce.number().min(0).optional(),
        remark: z.string().trim().max(250).optional(),
      })
    )
    .min(1),
});

export type ReloadStockIssueInput = z.infer<typeof reloadStockIssueSchema>;

export type CreateStockIssueInput = z.infer<typeof createStockIssueSchema>;
export type CreateStockIssueFormValues = z.input<typeof createStockIssueSchema>;

export const createStockRequestSchema = z.object({
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productUnitId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1)
    .superRefine((items, ctx) => {
      if (new Set(items.map((item) => item.productId)).size !== items.length) {
        ctx.addIssue({
          code: "custom",
          message: "Requested products must be unique",
        });
      }
    }),
});

export type CreateStockRequestInput = z.infer<typeof createStockRequestSchema>;
export type CreateStockRequestFormValues = z.input<
  typeof createStockRequestSchema
>;

export const createInventoryStockReturnSchema = z.object({
  returnId: z.string().min(1).optional(),
  warehouseId: z.string().min(1),
  salesUserId: z.string().min(1),
  notes: z.string().trim().optional(),
  isDraft: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        productUnitId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1),
});

export type CreateInventoryStockReturnInput = z.infer<
  typeof createInventoryStockReturnSchema
>;
export type CreateInventoryStockReturnFormValues = z.input<
  typeof createInventoryStockReturnSchema
>;

export const countStockReturnSchema = z.object({
  returnId: z.string().min(1),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        goodQty: z.coerce.number().int().min(0),
        damagedQty: z.coerce.number().int().min(0),
        expiredQty: z.coerce.number().int().min(0),
      })
    )
    .min(1)
    .superRefine((items, ctx) => {
      if (new Set(items.map((item) => item.itemId)).size !== items.length) {
        ctx.addIssue({
          code: "custom",
          message: "Return items must be unique",
        });
      }
    }),
});

export type CountStockReturnInput = z.infer<typeof countStockReturnSchema>;
export type CountStockReturnFormValues = z.input<typeof countStockReturnSchema>;
