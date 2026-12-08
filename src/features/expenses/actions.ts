"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import {
  assertWarehouseAccess,
  NotFoundError,
  ValidationError,
} from "@/lib/rbac/guards";
import { parseDateOnly } from "@/features/staff/date-utils";
import { deleteExpenseSchema, quickExpenseSchema, updateExpenseSchema } from "./schemas";

export const createExpenseAction = permissionAction("expense:create")
  .schema(quickExpenseSchema)
  .action(async ({ parsedInput, ctx }) => {
    await assertWarehouseAccess(ctx.user, parsedInput.warehouseId);
    const amount = new Prisma.Decimal(parsedInput.amount);
    if (amount.lte(0)) throw new ValidationError("Amount must be greater than zero.");

    const expenseType = await db.expenseType.findUnique({
      where: { id: parsedInput.expenseTypeId },
      select: { id: true },
    });
    if (!expenseType) throw new NotFoundError("Expense type not found.");

    const expense = await db.expense.create({
      data: {
        warehouseId: parsedInput.warehouseId,
        expenseTypeId: expenseType.id,
        amount,
        expenseDate: parseDateOnly(parsedInput.expenseDate),
        reference: parsedInput.reference || null,
        note: parsedInput.note || null,
        description: parsedInput.note || null,
        createdById: ctx.user.id,
      },
      include: {
        expenseType: { select: { id: true, name: true } },
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/reports/profit");
    revalidatePath("/dashboard");
    return { expense };
  });

export const updateExpenseAction = permissionAction("expense:create")
  .schema(updateExpenseSchema)
  .action(async ({ parsedInput, ctx }) => {
    const existing = await db.expense.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, warehouseId: true },
    });
    if (!existing) throw new NotFoundError("Expense record not found.");
    await assertWarehouseAccess(ctx.user, existing.warehouseId);

    const amount = new Prisma.Decimal(parsedInput.amount);
    if (amount.lte(0)) throw new ValidationError("Amount must be greater than zero.");

    const expenseType = await db.expenseType.findUnique({
      where: { id: parsedInput.expenseTypeId },
      select: { id: true },
    });
    if (!expenseType) throw new NotFoundError("Expense type not found.");

    const expense = await db.expense.update({
      where: { id: parsedInput.id },
      data: {
        expenseTypeId: expenseType.id,
        amount,
        expenseDate: parseDateOnly(parsedInput.expenseDate),
        reference: parsedInput.reference || null,
        note: parsedInput.note || null,
        description: parsedInput.note || null,
      },
      include: {
        expenseType: { select: { id: true, name: true } },
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/reports/profit");
    revalidatePath("/dashboard");
    return { success: true, expense };
  });

export const deleteExpenseAction = permissionAction("expense:create")
  .schema(deleteExpenseSchema)
  .action(async ({ parsedInput, ctx }) => {
    const expense = await db.expense.findUnique({
      where: { id: parsedInput.id },
      select: {
        id: true,
        warehouseId: true,
      },
    });
    if (!expense) throw new NotFoundError("Expense record not found.");
    await assertWarehouseAccess(ctx.user, expense.warehouseId);
    await db.expense.delete({ where: { id: expense.id } });

    revalidatePath("/expenses");
    revalidatePath("/reports/profit");
    revalidatePath("/dashboard");
    return { success: true };
  });
