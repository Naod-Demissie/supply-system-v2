import { z } from "zod";
import { ETHIOPIAN_REGIONS } from "@/lib/constants/ethiopia";
import { optionalPhoneSchema } from "@/lib/validation";

const validRegionIds = [
  ...ETHIOPIAN_REGIONS.map((r) => r.id),
  ...ETHIOPIAN_REGIONS.map((r) => r.nameEn),
];

export const warehouseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Warehouse name must be at least 2 characters")
    .max(80, "Warehouse name cannot exceed 80 characters"),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,10}$/, "Code must be 2-10 uppercase letters or numbers"),
  phone: optionalPhoneSchema,
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
  licenseNo: z.string().trim().max(50).optional().or(z.literal("")),
  region: z.string().refine((val) => validRegionIds.includes(val), {
    message: "Please select a valid Ethiopian region",
  }),
  zone: z.string().trim().max(60).optional(),
  woreda: z.string().trim().max(60).optional(),
  kebele: z.string().trim().max(60).optional(),
  streetAddress: z.string().trim().max(120).optional(),
  isActive: z.boolean(),
});

export const createBranchSchema = warehouseSchema;

export const updateBranchSchema = warehouseSchema.extend({
  id: z.string().min(1, "Warehouse ID is required"),
});

export type WarehouseInput = z.infer<typeof warehouseSchema>;
export type CreateWarehouseInput = z.infer<typeof createBranchSchema>;
export type UpdateWarehouseInput = z.infer<typeof updateBranchSchema>;

export const vanSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Van brand must be at least 2 characters")
    .max(80, "Van brand cannot exceed 80 characters"),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9 -]{2,20}$/,
      "Van plate must be 2-20 uppercase letters, numbers, spaces, or hyphens"
    ),
  ownerUserId: z.string().trim().optional().or(z.literal("")),
  isActive: z.boolean(),
});

export const createVanSchema = vanSchema;
export const updateVanSchema = vanSchema.extend({
  id: z.string().min(1, "Van ID is required"),
});

export type VanInput = z.infer<typeof vanSchema>;
export type CreateVanInput = z.infer<typeof createVanSchema>;
export type UpdateVanInput = z.infer<typeof updateVanSchema>;
