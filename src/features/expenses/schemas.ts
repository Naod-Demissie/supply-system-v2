import { z } from "zod";

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const amount = z
  .string()
  .regex(/^\d+(?:\.\d{1,2})?$/)
  .refine((value) => /[1-9]/.test(value), "Amount must be greater than zero");

export const quickExpenseSchema = z.object({
  warehouseId: z.string().min(1),
  expenseTypeId: z.string().min(1),
  amount,
  expenseDate: dateOnly,
  reference: z.string().trim().max(80).optional(),
  note: z.string().trim().max(500).optional(),
});

export const updateExpenseSchema = quickExpenseSchema.extend({
  id: z.string().min(1, "Expense ID is required"),
});

export const deleteExpenseSchema = z.object({
  id: z.string().min(1, "Expense ID is required"),
});
