import { z } from "zod";
import { BusinessType } from "@prisma/client";
import { optionalPhoneSchema } from "@/lib/validation";

export const creditAccountSchema = z.object({
  warehouseId: z.string().min(1, "Warehouse is required").optional(),
  name: z.string().trim().min(2, "Customer name must be at least 2 characters"),
  businessType: z.nativeEnum(BusinessType).optional().default(BusinessType.RESTAURANT),
  contactPerson: z.string().trim().optional().or(z.literal("")),
  phone: optionalPhoneSchema,
  email: z.string().trim().email().optional().or(z.literal("")),
  tin: z.string().trim().optional().or(z.literal("")),
  tradeLicenseNo: z.string().trim().optional().or(z.literal("")),
  creditEnabled: z.boolean().optional().default(false),
  creditLimit: z.coerce.number().min(0).optional().default(0),
  creditTermsDays: z.coerce.number().int().min(0).max(365).optional().default(30),
});

export const updateCreditAccountSchema = z.object({
  id: z.string().min(1, "Customer ID is required"),
  name: z.string().trim().min(2, "Customer name must be at least 2 characters"),
  phone: optionalPhoneSchema,
  contactPerson: z.string().trim().optional().or(z.literal("")),
  tin: z.string().trim().optional().or(z.literal("")),
});

export const updateCustomerCreditSettingsSchema = z.object({
  id: z.string().min(1, "Customer ID is required"),
  creditEnabled: z.boolean(),
  creditLimit: z.coerce.number().min(0, "Credit limit must be >= 0"),
  creditTermsDays: z.coerce.number().int().min(0).max(365),
});

export const collectCreditPaymentSchema = z
  .object({
    creditAccountId: z.string().min(1, "Customer is required"),
    amount: z.coerce
      .number()
      .min(0.01, "Amount must be at least 0.01 ETB")
      .refine(
        (val) => Math.round(val * 100) === Number((val * 100).toFixed(6)),
        "Amount cannot have more than 2 decimal places"
      ),
    method: z.enum(["CASH", "BANK_TRANSFER"]),
    bankAccountId: z.string().trim().optional(),
    chekiVerified: z.boolean().optional(),
    reference: z.string().trim().optional().or(z.literal("")),
    notes: z.string().trim().optional().or(z.literal("")),
    withholdingAmount: z.coerce.number().min(0).optional().default(0),
    withholdingCertNo: z.string().trim().optional().or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.method === "BANK_TRANSFER") {
        return Boolean(data.reference && data.reference.trim().length > 0);
      }
      return true;
    },
    {
      message: "Bank Transfer payments require a reference number",
      path: ["reference"],
    }
  );

export type CreditAccountInput = z.infer<typeof creditAccountSchema>;
export type UpdateCreditAccountInput = z.infer<typeof updateCreditAccountSchema>;
export type UpdateCustomerCreditSettingsInput = z.infer<
  typeof updateCustomerCreditSettingsSchema
>;
export type CollectCreditPaymentInput = z.infer<typeof collectCreditPaymentSchema>;
