import { z } from "zod";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid date");

const money = z
  .string()
  .regex(/^\d+(?:\.\d{1,2})?$/, "Enter a valid ETB amount");

const employeeFields = {
  warehouseId: z.string().min(1),
  employeeNumber: z.string().trim().min(1).max(40),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(30).nullable().optional(),
  email: z.union([z.string().trim().email(), z.literal("")]).nullable().optional(),
  jobTitle: z.string().trim().min(1).max(100),
  hireDate: dateOnly,
  terminationDate: dateOnly.nullable().optional(),
  isActive: z.boolean().default(true),
  basicSalary: money,
  allowances: money,
};

export const updateEmployeeSchema = z.object({
  id: z.string().min(1),
  ...employeeFields,
  effectiveDate: dateOnly,
});
export const employeeIdSchema = z.object({ id: z.string().min(1) });

export const leaveTypeSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60),
  shortCode: z.string().trim().min(1).max(3).regex(/^[A-Za-z0-9]+$/),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  isPaid: z.boolean(),
  annualEntitlementDays: z.number().min(0).max(365).nullable(),
  requiresApproval: z.boolean().default(true),
  isActive: z.boolean().default(true),
});
export const leaveTypeIdSchema = z.object({ id: z.string().min(1) });

export const applyLeaveSchema = z.object({
  employeeId: z.string().min(1),
  leaveTypeId: z.string().min(1),
  startDate: dateOnly,
  endDate: dateOnly,
  startHalfDay: z.boolean(),
  endHalfDay: z.boolean(),
  reason: z.string().trim().max(500).optional(),
}).superRefine((value, ctx) => {
  if (
    value.startDate === value.endDate &&
    value.startHalfDay &&
    value.endHalfDay
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endHalfDay"],
      message: "A same-day request can select at most one half.",
    });
  }
});

export const reviewLeaveSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        employeeId: z.string().min(1),
        date: dateOnly,
        status: z.enum(["PRESENT", "ABSENT", "DAY_OFF"]),
        note: z.string().trim().max(500).optional(),
      })
    )
    .min(1)
    .max(100)
    .superRefine((records, ctx) => {
      const seen = new Set<string>();
      records.forEach((record, index) => {
        const key = `${record.employeeId}:${record.date}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: [index, "employeeId"],
            message: "Duplicate employee and date record.",
          });
        }
        seen.add(key);
      });
    }),
});

export const payrollPeriodSchema = z
  .object({ periodStart: dateOnly, periodEnd: dateOnly })
  .refine((value) => value.periodStart <= value.periodEnd, {
    path: ["periodEnd"],
    message: "Period end must not be before period start",
  });

export const salarySlipIdSchema = z.object({ id: z.string().min(1) });

export const payrollSettingsSchema = z.object({
  weeklyOffDays: z
    .array(
      z.enum([
        "SUNDAY",
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
        "SATURDAY",
      ])
    )
    .min(1)
    .max(7),
  absentDaysAffectPay: z.boolean(),
});

export const expenseTypeSchema = z.object({
  name: z.string().trim().min(2).max(60),
});
export const expenseTypeIdSchema = z.object({ id: z.string().min(1) });

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type LeaveTypeInput = z.infer<typeof leaveTypeSchema>;
export type ApplyLeaveInput = z.infer<typeof applyLeaveSchema>;
export type PayrollSettingsInput = z.infer<typeof payrollSettingsSchema>;
