import { z } from "zod";
import { CalendarPref } from "@prisma/client";
import { optionalPhoneSchema } from "@/lib/validation";

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  phone: optionalPhoneSchema,
  locale: z.enum(["en", "am"]),
  calendarPref: z.nativeEnum(CalendarPref),
  notifyLowStock: z.boolean().optional(),
  notifyExpiry: z.boolean().optional(),
  notifyDailySummary: z.boolean().optional(),
  notifyShiftVariance: z.boolean().optional(),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters long"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
