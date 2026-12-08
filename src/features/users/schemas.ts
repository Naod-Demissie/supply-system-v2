import { z } from "zod";
import { Role, CalendarPref } from "@prisma/client";
import { optionalPhoneSchema } from "@/lib/validation";

export const userBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z
    .string()
    .trim()
    .email("Valid email address is required"),
  phone: optionalPhoneSchema,
  role: z.nativeEnum(Role),
  warehouseIds: z.array(z.string()),
  isActive: z.boolean(),
  locale: z.enum(["en", "am"]),
  calendarPref: z.nativeEnum(CalendarPref),
});

const staffProfileFields = {
  employeeNumber: z
    .string()
    .trim()
    .max(40, "Employee number cannot exceed 40 characters")
    .optional()
    .or(z.literal("")),
  jobTitle: z.string().trim().max(100).optional().or(z.literal("")),
  staffWarehouseId: z.string().min(1).optional().or(z.literal("")),
  vanWarehouseId: z.string().optional().or(z.literal("")),
  hireDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid hire date")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }, "Enter a valid hire date")
    .optional()
    .or(z.literal("")),
  basicSalary: z
    .string()
    .trim()
    .regex(
      /^\d+(?:\.\d{1,2})?$/,
      "Enter a non-negative amount with at most two decimal places"
    )
    .optional()
    .or(z.literal("")),
  allowances: z
    .string()
    .trim()
    .regex(
      /^\d+(?:\.\d{1,2})?$/,
      "Enter a non-negative amount with at most two decimal places"
    )
    .optional()
    .or(z.literal("")),
};

export const createUserSchema = userBaseSchema
  .extend(staffProfileFields)
  .superRefine((data, ctx) => {
    if (data.role === Role.SYSTEM_ADMIN) return;

    if (data.warehouseIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one warehouse must be assigned for staff accounts.",
        path: ["warehouseIds"],
      });
    }
    if (!data.staffWarehouseId || !data.warehouseIds.includes(data.staffWarehouseId)) {
      ctx.addIssue({
        code: "custom",
        message: "Select a staff warehouse from the assigned warehouses.",
        path: ["staffWarehouseId"],
      });
    }
    if (!data.hireDate) {
      ctx.addIssue({
        code: "custom",
        message: "Hire date is required.",
        path: ["hireDate"],
      });
    }
  });

export const updateUserSchema = userBaseSchema
  .extend({
    id: z.string().min(1, "User ID is required"),
  })
  .extend(staffProfileFields)
  .superRefine((data, ctx) => {
    if (data.role === Role.SYSTEM_ADMIN) return;

    if (data.warehouseIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one warehouse must be assigned for staff accounts.",
        path: ["warehouseIds"],
      });
    }
    if (data.staffWarehouseId && !data.warehouseIds.includes(data.staffWarehouseId)) {
      ctx.addIssue({
        code: "custom",
        message: "Select a staff warehouse from the assigned warehouses.",
        path: ["staffWarehouseId"],
      });
    }
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
