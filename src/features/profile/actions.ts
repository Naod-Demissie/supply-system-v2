"use server";

import { db } from "@/lib/db";
import { authedAction } from "@/lib/safe-action";
import { updateProfileSchema, changePasswordSchema } from "./schemas";
import { ValidationError, NotFoundError } from "@/lib/rbac/guards";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export const updateProfileAction = authedAction
  .schema(updateProfileSchema)
  .action(async ({ parsedInput, ctx }) => {
    await db.user.update({
      where: { id: ctx.user.id },
      data: {
        name: parsedInput.name,
        phone: parsedInput.phone,
        locale: parsedInput.locale,
        calendarPref: parsedInput.calendarPref,
        ...(parsedInput.notifyLowStock !== undefined && { notifyLowStock: parsedInput.notifyLowStock }),
        ...(parsedInput.notifyExpiry !== undefined && { notifyExpiry: parsedInput.notifyExpiry }),
        ...(parsedInput.notifyDailySummary !== undefined && { notifyDailySummary: parsedInput.notifyDailySummary }),
        ...(parsedInput.notifyShiftVariance !== undefined && { notifyShiftVariance: parsedInput.notifyShiftVariance }),
      },
    });

    const cookieStore = await cookies();
    cookieStore.set("NEXT_LOCALE", parsedInput.locale, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });
    cookieStore.set("supply_calendar", parsedInput.calendarPref, {
      path: "/",
      maxAge: 31536000,
      sameSite: "lax",
    });

    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return { success: true };
  });

export const changePasswordAction = authedAction
  .schema(changePasswordSchema)
  .action(async ({ parsedInput, ctx }) => {
    const account = await db.account.findFirst({
      where: {
        userId: ctx.user.id,
        providerId: "credential",
      },
    });

    if (!account || !account.password) {
      throw new NotFoundError("Password authentication account not found for this user.");
    }

    const isValid = await verifyPassword({
      hash: account.password,
      password: parsedInput.currentPassword,
    });

    if (!isValid) {
      throw new ValidationError("Current password is incorrect.");
    }

    const newHashed = await hashPassword(parsedInput.newPassword);

    await db.account.update({
      where: { id: account.id },
      data: { password: newHashed },
    });

    return { success: true };
  });
