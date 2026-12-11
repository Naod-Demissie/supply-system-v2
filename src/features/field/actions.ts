"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  BusinessType,
  PaymentMethod,
  Prisma,
  Role,
  SaleChannel,
  VisitOutcome,
} from "@prisma/client";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { ValidationError } from "@/lib/rbac/guards";
import { createSale } from "@/server/services/sale.service";
import { getNextSequenceNumber } from "@/lib/sequences";
import { getFieldCustomerWhere } from "./customer-scope";

export const checkInFieldDayAction = permissionAction("field:access")
  .schema(
    z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      notes: z.string().trim().optional(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role !== Role.SALES) {
      throw new ValidationError("Only sales representatives can check in");
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const existing = await db.fieldDay.findUnique({
      where: { userId_date: { userId: ctx.user.id, date: today } },
    });
    if (existing) {
      if (existing.status === "ACTIVE") return { id: existing.id };
      throw new ValidationError("Today's field day is already closed");
    }

    const fd = await db.fieldDay.create({
      data: {
        userId: ctx.user.id,
        date: today,
        checkInAt: new Date(),
        checkInLat: parsedInput.lat ?? null,
        checkInLng: parsedInput.lng ?? null,
        notes: parsedInput.notes || null,
        status: "ACTIVE",
      },
      select: { id: true },
    });

    revalidatePath("/dashboard");
    return { id: fd.id };
  });

export const checkOutFieldDayAction = permissionAction("field:access")
  .schema(
    z.object({
      fieldDayId: z.string().min(1),
      lat: z.number().optional().nullable(),
      lng: z.number().optional().nullable(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const fd = await db.fieldDay.findFirst({
      where: {
        id: parsedInput.fieldDayId,
        userId: ctx.user.id,
        status: "ACTIVE",
      },
    });
    if (!fd) throw new ValidationError("No active field day found");

    await db.fieldDay.update({
      where: { id: fd.id },
      data: {
        status: "CLOSED",
        checkOutAt: new Date(),
        checkOutLat: parsedInput.lat ?? null,
        checkOutLng: parsedInput.lng ?? null,
      },
    });

    revalidatePath("/dashboard");
    return { success: true };
  });

export const startVisitAction = permissionAction("field:access")
  .schema(
    z.object({
      customerId: z.string().min(1),
      lat: z.number().optional().nullable(),
      lng: z.number().optional().nullable(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const fd = await db.fieldDay.findUnique({
      where: { userId_date: { userId: ctx.user.id, date: today } },
    });
    if (!fd || fd.status !== "ACTIVE") {
      throw new ValidationError(
        "Please check in to start your field day first"
      );
    }

    const customer = await db.customer.findFirst({
      where: {
        id: parsedInput.customerId,
        ...(await getFieldCustomerWhere(ctx.user.id)),
      },
      select: { id: true },
    });
    if (!customer) throw new ValidationError("Customer not found");

    const visit = await db.visit.create({
      data: {
        fieldDayId: fd.id,
        userId: ctx.user.id,
        customerId: parsedInput.customerId,
        lat: parsedInput.lat ?? null,
        lng: parsedInput.lng ?? null,
      },
      select: { id: true },
    });

    revalidatePath("/dashboard");
    revalidatePath("/customers");
    return { id: visit.id };
  });

export const completeVisitAction = permissionAction("field:access")
  .schema(
    z.object({
      visitId: z.string().min(1),
      outcome: z.nativeEnum(VisitOutcome),
      notes: z.string().trim().optional(),
      photoUrl: z.string().optional(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const visit = await db.visit.findFirst({
      where: { id: parsedInput.visitId, userId: ctx.user.id },
    });
    if (!visit) throw new ValidationError("Visit not found");

    await db.visit.update({
      where: { id: visit.id },
      data: {
        outcome: parsedInput.outcome,
        notes: parsedInput.notes || null,
        photoUrl: parsedInput.photoUrl || null,
        checkOutAt: new Date(),
      },
    });

    revalidatePath("/dashboard");
    revalidatePath(`/sales/visits/${visit.id}`);
    return { success: true };
  });

export const createFieldSaleAction = permissionAction("sale:create")
  .schema(
    z
      .object({
        customerId: z.string().min(1),
        paymentMethod: z.nativeEnum(PaymentMethod),
        amountPaid: z.coerce.number().min(0).optional(),
        bankAccountId: z.string().min(1).optional(),
        reference: z.string().trim().optional(),
        proofUrl: z.string().optional(),
        visitId: z.string().optional(),
        notes: z.string().trim().optional(),
        idempotencyKey: z.string().min(1),
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              productUnitId: z.string().min(1),
              quantity: z.coerce.number().int().min(1),
            })
          )
          .min(1),
      })
      .superRefine((input, ctx) => {
        if (input.paymentMethod === PaymentMethod.BANK_TRANSFER) {
          if (!input.bankAccountId) {
            ctx.addIssue({
              code: "custom",
              path: ["bankAccountId"],
              message: "Select the bank account that received the transfer",
            });
          }
          if (!input.proofUrl) {
            ctx.addIssue({
              code: "custom",
              path: ["proofUrl"],
              message: "Upload the bank transfer proof",
            });
          }
        }
      })
  )
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role !== Role.SALES) {
      throw new ValidationError(
        "Only sales representatives can record field sales"
      );
    }

    const customer = await db.customer.findFirst({
      where: {
        id: parsedInput.customerId,
        ...(await getFieldCustomerWhere(ctx.user.id)),
      },
      select: { id: true },
    });
    if (!customer) throw new ValidationError("Customer not found");

    if (parsedInput.visitId) {
      const visit = await db.visit.findFirst({
        where: {
          id: parsedInput.visitId,
          userId: ctx.user.id,
          customerId: parsedInput.customerId,
          checkOutAt: null,
        },
        select: { id: true },
      });
      if (!visit) throw new ValidationError("Active visit not found");
    }

    const van = await db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: ctx.user.id, isActive: true },
      select: { id: true },
    });
    if (!van)
      throw new ValidationError("No active van assigned to your account");

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const activeDay = await db.fieldDay.findFirst({
      where: { userId: ctx.user.id, date: today, status: "ACTIVE" },
      select: { id: true },
    });
    if (!activeDay) {
      throw new ValidationError("Check in before recording a field sale");
    }

    if (parsedInput.paymentMethod === PaymentMethod.BANK_TRANSFER) {
      const bankAccount = await db.bankAccount.findFirst({
        where: { id: parsedInput.bankAccountId, isActive: true, type: "BANK" },
        select: { id: true },
      });
      if (!bankAccount)
        throw new ValidationError("Select an active bank account");
    }

    const sale = await db.$transaction(async (tx) => {
      const created = await createSale(tx, {
        warehouseId: van.id,
        customerId: parsedInput.customerId,
        channel: SaleChannel.FIELD,
        soldById: ctx.user.id,
        paymentMethod: parsedInput.paymentMethod,
        amountPaid: parsedInput.amountPaid,
        bankAccountId: parsedInput.bankAccountId,
        reference: parsedInput.reference,
        proofUrl: parsedInput.proofUrl,
        visitId: parsedInput.visitId,
        fieldDayId: activeDay?.id,
        notes: parsedInput.notes,
        idempotencyKey: parsedInput.idempotencyKey,
        items: parsedInput.items,
      });

      if (parsedInput.visitId) {
        await tx.visit.update({
          where: { id: parsedInput.visitId },
          data: {
            saleId: created.id,
            outcome: "SALE",
            checkOutAt: new Date(),
          },
        });
      }
      return created;
    });

    revalidatePath("/dashboard");
    revalidatePath("/inventory/van-stock");
    revalidatePath("/sales/new");
    revalidatePath("/sales");
    return { success: true, id: sale.id, number: sale.number };
  });

export const createFieldCustomerAction = permissionAction("customer:create")
  .schema(
    z.object({
      businessName: z.string().trim().min(2),
      businessType: z.nativeEnum(BusinessType).default(BusinessType.RESTAURANT),
      contactPerson: z.string().trim().min(2),
      phone: z.string().trim().min(9),
      email: z.string().trim().email().optional().or(z.literal("")),
      tin: z.string().trim().optional(),
      lat: z.number().optional().nullable(),
      lng: z.number().optional().nullable(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const salesProfile = await db.salesProfile.findUnique({
      where: { userId: ctx.user.id },
      select: { routeId: true },
    });
    const firstWh = await db.warehouse.findFirst({
      where: { kind: "WAREHOUSE", isActive: true },
      select: { id: true, code: true },
    });

    const customer = await db.$transaction(async (tx) => {
      const code = firstWh
        ? await getNextSequenceNumber(tx, {
            warehouseId: firstWh.id,
            branchCode: firstWh.code,
            docType: "CUS",
          })
        : `CUS-${Date.now().toString(36).toUpperCase()}`;

      return tx.customer.create({
        data: {
          code,
          businessName: parsedInput.businessName,
          businessType: parsedInput.businessType,
          contactPerson: parsedInput.contactPerson,
          phone: parsedInput.phone,
          email: parsedInput.email || null,
          tin: parsedInput.tin || null,
          lat: parsedInput.lat ?? null,
          lng: parsedInput.lng ?? null,
          source: "FIELD",
          routeId: salesProfile?.routeId ?? null,
          createdById: ctx.user.id,
          balance: new Prisma.Decimal(0),
        },
        select: { id: true, code: true, businessName: true },
      });
    });

    revalidatePath("/customers");
    return { success: true, customer };
  });
