"use server";

import { db } from "@/lib/db";
import { authedAction } from "@/lib/safe-action";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { updateSettingsSchema } from "./schemas";
import { Prisma } from "@prisma/client";
import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache";

export const updateSettingsAction = authedAction
  .schema(updateSettingsSchema)
  .action(async ({ parsedInput, ctx }) => {
    const isFullAdmin = can(ctx.user.role, "settings:update");
    if (!isFullAdmin) {
      requirePermission(ctx.user, "settings:taxBank");
    }

    const vatRateDecimal = new Prisma.Decimal(parsedInput.vatRate.toFixed(2));
    const commissionRateDecimal = new Prisma.Decimal(
      (parsedInput.commissionRate ?? 0).toFixed(2)
    );

    const taxBankFields = {
      vatRate: vatRateDecimal,
      pricesIncludeVat: parsedInput.pricesIncludeVat,
    };

    const allFields = {
      companyName: parsedInput.companyName,
      logoDataUrl: parsedInput.logoDataUrl,
      tin: parsedInput.tin,
      vatRegistrationNo: parsedInput.vatRegistrationNo,
      licenseNo: parsedInput.licenseNo,
      ...taxBankFields,
      defaultExpiryAlertDays: parsedInput.defaultExpiryAlertDays,
      blockNearExpiryDays: parsedInput.blockNearExpiryDays ?? null,
      defaultLowStockThreshold: parsedInput.defaultLowStockThreshold,
      blockSaleOnOverdue: parsedInput.blockSaleOnOverdue,
      overdueGraceDays: parsedInput.overdueGraceDays,
      creditReminderEmails: parsedInput.creditReminderEmails,
      commissionEnabled: parsedInput.commissionEnabled,
      commissionRate: commissionRateDecimal,
      lowStockEmailEnabled: parsedInput.lowStockEmailEnabled,
      expiryEmailEnabled: parsedInput.expiryEmailEnabled,
      dailySummaryEmailEnabled: parsedInput.dailySummaryEmailEnabled,
      receiptFooter: parsedInput.receiptFooter,
      defaultLocale: parsedInput.defaultLocale,
      defaultCalendar: parsedInput.defaultCalendar,
    };

    await db.setting.upsert({
      where: { id: "singleton" },
      create: {
        id: "singleton",
        ...allFields,
      },
      update: isFullAdmin ? allFields : taxBankFields,
    });

    revalidateTag(CACHE_TAGS.SETTINGS, "max");
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return { success: true };
  });
