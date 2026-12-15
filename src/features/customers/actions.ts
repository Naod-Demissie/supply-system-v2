"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { ValidationError } from "@/lib/rbac/guards";
import {
  creditAccountSchema,
  updateCreditAccountSchema,
  updateCustomerCreditSettingsSchema,
  collectCreditPaymentSchema,
} from "./schemas";
import { Prisma, Role } from "@prisma/client";
import { serializeForClient } from "@/lib/serialize";
import { getNextSequenceNumber } from "@/lib/sequences";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";

export const createCreditAccountAction = permissionAction("customer:create")
  .schema(creditAccountSchema)
  .action(async ({ parsedInput, ctx }) => {
    const duplicateMatches = await db.customer.findMany({
      where: {
        OR: [
          ...(parsedInput.phone ? [{ phone: parsedInput.phone }] : []),
          ...(parsedInput.tin ? [{ tin: parsedInput.tin }] : []),
        ],
      },
      select: {
        id: true,
        code: true,
        businessName: true,
        phone: true,
        tin: true,
      },
      take: 3,
    });

    const firstWarehouse = await db.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, code: true },
    });

    const account = await db.$transaction(async (tx) => {
      const code = firstWarehouse
        ? await getNextSequenceNumber(tx, {
            warehouseId: firstWarehouse.id,
            branchCode: firstWarehouse.code,
            docType: "CUS",
          })
        : `CUS-${Date.now().toString(36).toUpperCase()}`;

      const isSalesRep = ctx.user.role === Role.SALES;
      return tx.customer.create({
        data: {
          code,
          businessName: parsedInput.name,
          businessType: parsedInput.businessType,
          contactPerson: parsedInput.contactPerson || parsedInput.name,
          phone: parsedInput.phone || "",
          email: parsedInput.email || null,
          tin: parsedInput.tin || null,
          tradeLicenseNo: parsedInput.tradeLicenseNo || null,
          creditEnabled: isSalesRep ? false : parsedInput.creditEnabled,
          creditLimit: isSalesRep
            ? new Prisma.Decimal(0)
            : new Prisma.Decimal((parsedInput.creditLimit ?? 0).toFixed(2)),
          creditTermsDays: isSalesRep ? 30 : (parsedInput.creditTermsDays ?? 30),
          source: isSalesRep ? "FIELD" : "OFFICE",
          createdById: ctx.user.id,
          balance: new Prisma.Decimal(0),
        },
      });
    });

    revalidatePath("/customers");
    return {
      account: serializeForClient({ ...account, name: account.businessName }),
      duplicateWarning:
        duplicateMatches.length > 0
          ? `Possible duplicate customer(s) found: ${duplicateMatches
              .map((d) => `${d.businessName} (${d.code})`)
              .join(", ")}`
          : null,
    };
  });

export const updateCreditAccountAction = permissionAction("customer:update")
  .schema(updateCreditAccountSchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.customer.findUnique({
      where: { id: parsedInput.id },
      select: { id: true },
    });
    if (!existing) throw new ValidationError("Customer not found");

    const updatedAccount = await db.customer.update({
      where: { id: parsedInput.id },
      data: {
        businessName: parsedInput.name,
        phone: parsedInput.phone || undefined,
        contactPerson: parsedInput.contactPerson || undefined,
        tin: parsedInput.tin === "" ? null : parsedInput.tin,
      },
    });

    revalidatePath("/customers");
    revalidatePath(`/customers/${existing.id}`);
    return {
      account: serializeForClient({
        ...updatedAccount,
        name: updatedAccount.businessName,
      }),
    };
  });

export const updateCustomerCreditSettingsAction = permissionAction(
  "customer:creditSettings"
)
  .schema(updateCustomerCreditSettingsSchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.customer.findUnique({
      where: { id: parsedInput.id },
      select: { id: true },
    });
    if (!existing) throw new ValidationError("Customer not found");

    const updated = await db.customer.update({
      where: { id: parsedInput.id },
      data: {
        creditEnabled: parsedInput.creditEnabled,
        creditLimit: new Prisma.Decimal(parsedInput.creditLimit.toFixed(2)),
        creditTermsDays: parsedInput.creditTermsDays,
      },
    });

    revalidatePath("/customers");
    revalidatePath(`/customers/${existing.id}`);
    return { customer: serializeForClient(updated) };
  });

export const collectCreditPaymentAction = permissionAction("customer:collect")
  .schema(collectCreditPaymentSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role === Role.SALES) {
      const visibleCustomer = await db.customer.findFirst({
        where: {
          id: parsedInput.creditAccountId,
          ...(await getFieldCustomerWhere(ctx.user.id)),
        },
        select: { id: true },
      });
      if (!visibleCustomer) throw new ValidationError("Customer not found");
    }

    const account = await db.customer.findUnique({
      where: { id: parsedInput.creditAccountId },
      select: { id: true, balance: true, businessName: true },
    });
    if (!account) throw new ValidationError("Customer not found");

    const paymentAmount = new Prisma.Decimal(parsedInput.amount.toFixed(2));
    const withholdingAmount = new Prisma.Decimal(
      (parsedInput.withholdingAmount ?? 0).toFixed(2)
    );
    const totalSettled = paymentAmount.add(withholdingAmount);

    if (paymentAmount.lessThan(new Prisma.Decimal("0.01"))) {
      throw new ValidationError("Payment amount must be at least 0.01 ETB");
    }
    if (totalSettled.greaterThan(account.balance)) {
      throw new ValidationError(
        `Settled amount (${totalSettled.toFixed(2)} ETB) cannot exceed customer balance of ${account.balance.toFixed(2)} ETB`
      );
    }

    const result = await db.$transaction(async (tx) => {
      const firstWarehouse = await tx.warehouse.findFirst({
        where: { kind: "WAREHOUSE", isActive: true },
        select: { id: true, code: true },
      });
      const number = firstWarehouse
        ? await getNextSequenceNumber(tx, {
            warehouseId: firstWarehouse.id,
            branchCode: firstWarehouse.code,
            docType: "RCT",
          })
        : `RCT-${Date.now()}`;

      const payment = await tx.customerPayment.create({
        data: {
          number,
          customerId: account.id,
          amount: paymentAmount,
          method: parsedInput.method,
          bankAccountId:
            parsedInput.method === "BANK_TRANSFER" && parsedInput.bankAccountId
              ? parsedInput.bankAccountId
              : null,
          reference: parsedInput.reference || null,
          notes: parsedInput.notes || null,
          verification:
            parsedInput.method === "BANK_TRANSFER" && parsedInput.chekiVerified
              ? "VERIFIED"
              : parsedInput.method === "BANK_TRANSFER"
                ? "PENDING"
                : "NOT_REQUIRED",
          verifiedById:
            parsedInput.method === "BANK_TRANSFER" && parsedInput.chekiVerified
              ? ctx.user.id
              : null,
          verifiedAt:
            parsedInput.method === "BANK_TRANSFER" && parsedInput.chekiVerified
              ? new Date()
              : null,
          receivedById: ctx.user.id,
        },
      });

      // Allocate oldest-invoice-first across unpaid/partial credit sales
      const openSales = await tx.sale.findMany({
        where: {
          customerId: account.id,
          status: "COMPLETED",
          amountDue: { gt: 0 },
        },
        orderBy: { soldAt: "asc" },
        select: { id: true, amountPaid: true, amountDue: true },
      });

      let remaining = totalSettled;
      for (const sale of openSales) {
        if (remaining.lte(0)) break;
        const alloc = remaining.lte(sale.amountDue)
          ? remaining
          : sale.amountDue;
        if (alloc.gt(0)) {
          await tx.customerPaymentAllocation.create({
            data: {
              paymentId: payment.id,
              saleId: sale.id,
              amount: alloc,
            },
          });
          const newDue = sale.amountDue.sub(alloc);
          await tx.sale.update({
            where: { id: sale.id },
            data: {
              amountPaid: sale.amountPaid.add(alloc),
              amountDue: newDue,
            },
          });
          remaining = remaining.sub(alloc);
        }
      }

      const updatedCustomer = await tx.customer.update({
        where: { id: account.id },
        data: { balance: { decrement: totalSettled } },
      });

      return { payment, updatedCustomer };
    });

    revalidatePath("/customers");
    revalidatePath(`/customers/${account.id}`);
    return {
      payment: serializeForClient(result.payment),
      newBalance: result.updatedCustomer.balance.toFixed(2),
    };
  });
