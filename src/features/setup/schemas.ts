import { z } from "zod";
import { optionalPhoneSchema, tinSchema } from "@/lib/validation";

export const setupSystemSchema = z.object({
  // Pharmacy Settings
  companyName: z.string().trim().min(2, "Pharmacy name is required (at least 2 characters)"),
  tin: tinSchema,
  vatRegistrationNo: z.string().trim().optional(),
  licenseNo: z.string().trim().optional(),
  vatRate: z.number().min(0).max(100),
  pricesIncludeVat: z.boolean(),

  // First Warehouse
  branchName: z.string().trim().min(2, "Warehouse name is required"),
  branchCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Warehouse code must be 2-10 uppercase alphanumeric characters (e.g. BR01)"),
  region: z.string().trim().min(2, "Region is required"),
  branchPhone: optionalPhoneSchema,

  // Initial System Admin account
  ownerName: z.string().trim().min(2, "System Admin name is required"),
  ownerEmail: z.string().trim().toLowerCase().email("Valid email required"),
  ownerPassword: z.string().min(8, "Password must be at least 8 characters"),
  ownerPhone: optionalPhoneSchema,
});

export type SetupSystemInput = z.infer<typeof setupSystemSchema>;
