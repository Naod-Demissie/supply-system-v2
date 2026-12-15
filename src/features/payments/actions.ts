"use server";

import { authedAction } from "@/lib/safe-action";
import { db } from "@/lib/db";
import { verifyChekiReceipt, type ChekiVerifyResult } from "@/lib/cheki";
import { resolveChekiBankForAccount } from "@/lib/constants/supplier-accounts";
import { can } from "@/lib/rbac/permissions";
import { ForbiddenError, ValidationError } from "@/lib/rbac/guards";
import { verifyChekiSchema } from "./schemas";

const PAYMENT_VERIFY_PERMISSIONS = [
  "order:verifyPayment",
  "sale:create",
  "customer:collect",
  "sale:read",
] as const;

export const verifyChekiPaymentAction = authedAction
  .schema(verifyChekiSchema)
  .action(async ({ parsedInput, ctx }): Promise<ChekiVerifyResult> => {
    const allowed = PAYMENT_VERIFY_PERMISSIONS.some((perm) =>
      can(ctx.user.role, perm)
    );
    if (!allowed) {
      throw new ForbiddenError("You do not have permission to verify payments");
    }

    let resolvedBank = parsedInput.bank?.trim().toLowerCase() || "";
    let resolvedAccountNumber = parsedInput.accountNumber?.trim() || undefined;

    if (parsedInput.bankAccountId) {
      const bankAccount = await db.bankAccount.findUnique({
        where: { id: parsedInput.bankAccountId },
        select: {
          id: true,
          bankName: true,
          name: true,
          accountNumber: true,
          isActive: true,
        },
      });

      if (!bankAccount || !bankAccount.isActive) {
        throw new ValidationError("Selected bank account is not active");
      }

      const config = resolveChekiBankForAccount(
        bankAccount.bankName || bankAccount.name,
        bankAccount.accountNumber
      );

      if (!config.chekiBank) {
        return {
          success: false,
          verified: false,
          error: `Instant Cheki.et verification is not supported for ${
            bankAccount.bankName || bankAccount.name
          }. Please verify this receipt manually.`,
        };
      }

      resolvedBank = config.chekiBank;
      if (!resolvedAccountNumber && config.defaultAccountDigits) {
        resolvedAccountNumber = config.defaultAccountDigits;
      }
    }

    if (!resolvedBank) {
      throw new ValidationError("Bank identifier is required for verification");
    }

    return verifyChekiReceipt({
      bank: resolvedBank,
      reference: parsedInput.reference,
      accountNumber: resolvedAccountNumber,
      phoneNumber: parsedInput.phoneNumber?.trim() || undefined,
    });
  });
