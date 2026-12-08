import { z } from "zod";
import { tinSchema } from "@/lib/validation";
import { CalendarPref } from "@prisma/client";

export const updateSettingsSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "Company name must be at least 2 characters")
    .max(100, "Company name cannot exceed 100 characters"),
  logoDataUrl: z
    .string()
    .max(700_000, "Logo must be 512 KB or smaller")
    .regex(
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
      "Logo must be a PNG, JPEG, or WebP image"
    )
    .nullable(),
  tin: tinSchema,
  vatRegistrationNo: z.string().trim().max(50).optional().or(z.literal("")),
  licenseNo: z.string().trim().max(50).optional().or(z.literal("")),
  vatRate: z
    .number()
    .min(0, "VAT rate must be non-negative")
    .max(100, "VAT rate cannot exceed 100%"),
  pricesIncludeVat: z.boolean(),
  defaultExpiryAlertDays: z
    .number()
    .int()
    .min(15, "Expiry alert window must be at least 15 days")
    .max(365, "Expiry alert window cannot exceed 365 days"),
  blockNearExpiryDays: z.number().int().min(1).max(365).nullable().optional(),
  defaultLowStockThreshold: z
    .number()
    .int()
    .min(1, "Low stock threshold must be at least 1")
    .max(10000, "Low stock threshold cannot exceed 10,000")
    .optional()
    .default(10),
  blockSaleOnOverdue: z.boolean().optional().default(true),
  overdueGraceDays: z.number().int().min(0).max(365).optional().default(0),
  creditReminderEmails: z.boolean().optional().default(false),
  commissionEnabled: z.boolean().optional().default(false),
  commissionRate: z.number().min(0).max(100).optional().default(0),
  lowStockEmailEnabled: z.boolean(),
  expiryEmailEnabled: z.boolean(),
  dailySummaryEmailEnabled: z.boolean(),
  receiptFooter: z
    .string()
    .trim()
    .max(300, "Receipt footer cannot exceed 300 characters")
    .optional()
    .or(z.literal("")),
  defaultLocale: z.enum(["en", "am"]),
  defaultCalendar: z.nativeEnum(CalendarPref),
  bankAccounts: z
    .array(
      z.object({
        id: z.string(),
        bankId: z.string(),
        bankName: z.string(),
        accountNumber: z.string().trim().min(1, "Account number is required"),
        accountHolder: z.string().trim().optional(),
        accountHolderName: z.string().trim().optional(),
        isPrimary: z.boolean().optional(),
      })
    )
    .optional()
    .default([]),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
