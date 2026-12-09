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

    await db.$transaction(async (tx) => {
      await tx.setting.upsert({
        where: { id: "singleton" },
        create: {
          id: "singleton",
          ...allFields,
        },
        update: isFullAdmin ? allFields : taxBankFields,
      });

      if (isFullAdmin && Array.isArray(parsedInput.bankAccounts)) {
        const existing = await tx.bankAccount.findMany({
          where: { isActive: true },
          select: { id: true },
        });
        const existingIds = new Set(existing.map((e) => e.id));
        const keptIds = new Set(
          parsedInput.bankAccounts
            .map((a) => a.id)
            .filter((id) => existingIds.has(id))
        );

        const toDeactivate = [...existingIds].filter((id) => !keptIds.has(id));
        if (toDeactivate.length > 0) {
          await tx.bankAccount.updateMany({
            where: { id: { in: toDeactivate } },
            data: { isActive: false },
          });
        }

        for (const acc of parsedInput.bankAccounts) {
          const holderName =
            acc.accountHolder?.trim() ||
            acc.accountHolderName?.trim() ||
            acc.bankName;
          if (existingIds.has(acc.id)) {
            await tx.bankAccount.update({
              where: { id: acc.id },
              data: {
                name: holderName,
                bankName: acc.bankName,
                accountNumber: acc.accountNumber,
                isActive: true,
                showOnStorefront: true,
              },
            });
          } else {
            await tx.bankAccount.create({
              data: {
                name: holderName,
                bankName: acc.bankName,
                accountNumber: acc.accountNumber,
                type: "BANK",
                showOnStorefront: true,
                isActive: true,
              },
            });
          }
        }
      }
    });

    revalidateTag(CACHE_TAGS.SETTINGS, "max");
    revalidatePath("/settings");
    revalidatePath("/checkout");
    revalidatePath("/sales/new");
    revalidatePath("/sales/van-sale");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return { success: true };
  });
