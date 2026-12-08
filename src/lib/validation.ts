import { z } from "zod";

export function normalizeEthiopianPhone(val: string): string {
  const normalized = val.trim().replace(/[\s().-]/g, "");
  if (/^0(?:[1-5]\d{8}|[79]\d{8})$/.test(normalized)) {
    return `+251${normalized.slice(1)}`;
  }
  return normalized;
}

export const ethiopianPhoneSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      // Mobile: +2519/09 or +2517/07 (9 digits after prefix or 10 total with 0)
      // Landline: +2511/01
      const mobileRegex = /^(\+251[79]\d{8}|0[79]\d{8})$/;
      const landlineRegex = /^(\+251[1-5]\d{8}|0[1-5]\d{8})$/;
      return mobileRegex.test(val) || landlineRegex.test(val);
    },
    {
      message: "Invalid Ethiopian phone number. Must start with +251 or 09/07/01.",
    }
  )
  .transform((val) => {
    if (val.startsWith("0")) {
      return `+251${val.slice(1)}`;
    }
    return val;
  });

export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => {
    const normalized = value.replace(/[\s().-]/g, "");
    if (/^0(?:[1-5]\d{8}|[79]\d{8})$/.test(normalized)) {
      return `+251${normalized.slice(1)}`;
    }
    return normalized;
  })
  .pipe(
    z.string().regex(/^\+[1-9]\d{6,14}$/, {
      message: "Enter a valid phone number with country code",
    })
  );

export const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .transform((value) => (value === "" ? undefined : value))
  .pipe(phoneSchema.optional());

export const optionalEthiopianPhoneSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .transform((val) => (val === "" ? undefined : val))
  .pipe(ethiopianPhoneSchema.optional());

export const tinSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, { message: "TIN must be exactly 10 digits" });

export const optionalTinSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .transform((val) => (val === "" ? undefined : val))
  .pipe(tinSchema.optional());

export const ethiopianAddressSchema = z.object({
  region: z.string().min(1, "Region is required"),
  zone: z.string().trim().optional(),
  woreda: z.string().trim().optional(),
  kebele: z.string().trim().optional(),
  street: z.string().trim().optional(),
});

export const optionalEthiopianAddressSchema = ethiopianAddressSchema.partial();
