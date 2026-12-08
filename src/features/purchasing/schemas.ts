import { z } from "zod";
import { optionalPhoneSchema, optionalTinSchema } from "@/lib/validation";

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name must be at least 2 characters"),
  contactPerson: z.string().trim().optional().or(z.literal("")),
  phone: optionalPhoneSchema,
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .optional()
    .or(z.literal(""))
    .transform((val) => (val === "" ? undefined : val)),
  tin: optionalTinSchema,
  address: z.string().trim().optional().or(z.literal("")),
  bankName: z.string().trim().optional().or(z.literal("")),
  bankAccountName: z.string().trim().optional().or(z.literal("")),
  bankAccountNumber: z.string().trim().optional().or(z.literal("")),
  isWithholdingExempt: z.boolean().default(false),
  paymentTermsDays: z
    .coerce
    .number()
    .int("Payment terms must be an integer")
    .min(0, "Payment terms must be >= 0")
    .max(365, "Payment terms cannot exceed 365 days")
    .default(30),
  isActive: z.boolean().default(true),
});

export const purchaseOrderItemSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  productUnitId: z.string().min(1, "Unit is required"),
  quantityOrdered: z.coerce.number().int("Quantity must be a whole number").min(1, "Quantity must be at least 1"),
  unitCost: z.coerce.number().min(0, "Unit cost must be at least 0"),
});

export const purchaseOrderSchema = z
  .object({
    warehouseId: z.string().min(1, "Warehouse is required"),
    supplierId: z.string().min(1, "Supplier is required"),
    orderDate: z.coerce.date().default(() => new Date()),
    expectedDate: z.coerce.date().optional().nullable(),
    notes: z.string().trim().optional().or(z.literal("")),
    items: z
      .array(purchaseOrderItemSchema)
      .min(1, "At least one item must be added to the purchase order"),
  })
  .refine(
    (data) => {
      if (data.expectedDate && data.orderDate) {
        const orderTime = new Date(data.orderDate).setHours(0, 0, 0, 0);
        const expectedTime = new Date(data.expectedDate).setHours(0, 0, 0, 0);
        return expectedTime >= orderTime;
      }
      return true;
    },
    {
      message: "Expected date cannot be earlier than order date",
      path: ["expectedDate"],
    }
  );

export const updatePurchaseOrderSchema = z
  .object({
    id: z.string().min(1, "Order ID is required"),
    supplierId: z.string().min(1, "Supplier is required"),
    expectedDate: z.coerce.date().optional().nullable(),
    notes: z.string().trim().optional().or(z.literal("")),
    items: z
      .array(purchaseOrderItemSchema)
      .min(1, "At least one item must be added to the purchase order"),
  });

export const goodsReceiptItemSchema = z.object({
  purchaseOrderItemId: z.string().optional().nullable(),
  productId: z.string().min(1, "Product is required"),
  productUnitId: z.string().min(1, "Unit is required"),
  quantityReceived: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  batchNumber: z.string().trim().min(1, "Batch number is required"),
  manufactureDate: z
    .preprocess(
      (val) => (val === "" || val === null || val === undefined ? undefined : val),
      z.coerce.date().optional()
    ),
  expiryDate: z
    .preprocess(
      (val) => (val === "" || val === null || val === undefined ? undefined : val),
      z.coerce.date().optional()
    )
    .refine(
      (d) => {
        if (!d) return true; // optional for non-expiring products
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return new Date(d).getTime() > today.getTime();
      },
      { message: "Expiry date must be in the future" }
    ),
  storageCondition: z.string().trim().max(120).optional().or(z.literal("")),
  unitCost: z.coerce.number().min(0, "Unit cost must be at least 0"),
}).refine(
  (item) => {
    if (item.manufactureDate && item.expiryDate) {
      return new Date(item.expiryDate).getTime() > new Date(item.manufactureDate).getTime();
    }
    return true;
  },
  {
    message: "Expiry date must be after manufacture date",
    path: ["expiryDate"],
  }
);

export const goodsReceiptSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  supplierId: z.string().min(1, "Supplier is required"),
  purchaseOrderId: z.string().optional().nullable(),
  receivedDate: z.coerce.date().default(() => new Date()),
  supplierInvoiceNo: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
  items: z
    .array(goodsReceiptItemSchema)
    .min(1, "At least one item must be received"),
});

export const supplierInvoiceSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required"),
  supplierId: z.string().min(1, "Supplier is required"),
  invoiceNo: z.string().trim().min(1, "Invoice number is required"),
  invoiceDate: z.coerce.date().default(() => new Date()),
  dueDate: z.coerce.date().optional().nullable(),
  amount: z.coerce.number().positive("Invoice amount must be positive"),
  vatAmount: z.coerce.number().min(0).default(0),
  withholdingAmount: z.coerce.number().min(0).default(0),
  goodsReceiptId: z.string().optional().nullable(),
  notes: z.string().trim().optional().or(z.literal("")),
});

export const supplierPaymentSchema = z.object({
  supplierInvoiceId: z.string().min(1, "Invoice ID is required"),
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  withholdingAmount: z.coerce.number().min(0).default(0),
  method: z.enum(["CASH", "BANK_TRANSFER"]),
  bankAccountId: z.string().optional().nullable().or(z.literal("")),
  reference: z.string().trim().optional().or(z.literal("")),
  paidAt: z.coerce.date().default(() => new Date()),
  notes: z.string().trim().optional().or(z.literal("")),
}).refine(
  (data) => data.method !== "BANK_TRANSFER" || Boolean(data.bankAccountId && data.bankAccountId.trim().length > 0),
  {
    message: "Select a bank account for bank transfer payments",
    path: ["bankAccountId"],
  }
);

export type SupplierInput = z.infer<typeof supplierSchema>;
export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
export type GoodsReceiptInput = z.infer<typeof goodsReceiptSchema>;
export type SupplierInvoiceInput = z.infer<typeof supplierInvoiceSchema>;
export type SupplierPaymentInput = z.infer<typeof supplierPaymentSchema>;
