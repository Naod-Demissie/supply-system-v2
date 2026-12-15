"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PaymentMethod, Prisma, Role, VerificationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { ForbiddenError, ValidationError } from "@/lib/rbac/guards";
import { computeOrderTotals } from "@/server/services/order-totals.service";
import { allocateFefoForLocation } from "@/server/services/fefo.service";
import { applyStockMovement } from "@/server/services/stock.service";
import { getNextSequenceNumber } from "@/lib/sequences";
import { getAddisAbabaTodayRange } from "@/lib/calendar/date-utils";
import { notifyOrderCustomer } from "@/lib/email/order-emails";

const confirmOrderSchema = z.object({
  orderId: z.string().min(1),
  warehouseId: z.string().min(1, "Warehouse is required"),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        confirmedQty: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export const confirmOnlineOrderAction = permissionAction("order:confirm")
  .schema(confirmOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const order = await db.salesOrder.findUnique({
      where: { id: parsedInput.orderId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                vatApplicable: true,
                chargeDelivery: true,
                deliveryFee: true,
              },
            },
          },
        },
      },
    });
    if (!order) throw new ValidationError("Order not found");
    if (order.status !== "PENDING") {
      throw new ValidationError("Only pending orders can be confirmed");
    }

    const warehouse = await db.warehouse.findFirst({
      where: { id: parsedInput.warehouseId, kind: "WAREHOUSE", isActive: true },
    });
    if (!warehouse) throw new ValidationError("Valid active warehouse is required");

    const qtyMap = new Map(parsedInput.items.map((i) => [i.itemId, i.confirmedQty]));
    let totalConfirmedUnits = 0;
    for (const item of order.items) {
      const qty = qtyMap.get(item.id) ?? item.quantity;
      if (qty < 0 || qty > item.quantity) {
        throw new ValidationError("Confirmed quantity cannot exceed ordered quantity");
      }
      totalConfirmedUnits += qty;
    }
    if (totalConfirmedUnits <= 0) {
      throw new ValidationError("At least one item must have a confirmed quantity > 0");
    }

    const setting = await db.setting.findUnique({
      where: { id: "singleton" },
      select: { vatRate: true, pricesIncludeVat: true },
    });
    const vatRate = Number(setting?.vatRate ?? 15);
    const pricesIncludeVat = setting?.pricesIncludeVat ?? false;

    const computed = computeOrderTotals({
      vatRate,
      pricesIncludeVat,
      items: order.items.map((item) => ({
        quantity: qtyMap.get(item.id) ?? item.quantity,
        unitPrice: item.unitPrice,
        vatApplicable: item.product.vatApplicable,
        chargeDelivery: item.product.chargeDelivery,
        deliveryFeePerUnit: item.product.deliveryFee,
      })),
    });

    await db.$transaction(async (tx) => {
      for (let i = 0; i < order.items.length; i++) {
        const item = order.items[i];
        const confirmedQty = qtyMap.get(item.id) ?? item.quantity;
        const line = computed.lines[i];
        await tx.salesOrderItem.update({
          where: { id: item.id },
          data: {
            confirmedQuantity: confirmedQty,
            vatAmount: line.vatAmount,
            deliveryFee: line.deliveryFee,
            lineTotal: line.lineTotal,
          },
        });
      }

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: "CONFIRMED",
          warehouseId: warehouse.id,
          confirmedAt: new Date(),
          confirmedById: ctx.user.id,
          subtotal: computed.subtotal,
          vatAmount: computed.vatAmount,
          deliveryFee: computed.deliveryFee,
          total: computed.total,
        },
      });
    }, { maxWait: 10000, timeout: 25000 });

    await notifyOrderCustomer(order.id, "CONFIRMED");

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    return { success: true };
  });

const cancelOrderSchema = z.object({
  orderId: z.string().min(1),
  reason: z.string().trim().min(3, "Cancellation reason is required"),
});

export const cancelOnlineOrderAction = permissionAction("order:confirm")
  .schema(cancelOrderSchema)
  .action(async ({ parsedInput }) => {
    const order = await db.salesOrder.findUnique({
      where: { id: parsedInput.orderId },
      select: { id: true, status: true },
    });
    if (!order) throw new ValidationError("Order not found");
    if (order.status !== "PENDING" && order.status !== "CONFIRMED") {
      throw new ValidationError("Only pending or confirmed orders can be cancelled");
    }

    await db.salesOrder.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelReason: parsedInput.reason,
      },
    });

    await notifyOrderCustomer(order.id, "CANCELLED");

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    return { success: true };
  });

const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  approved: z.boolean(),
  bankAccountId: z.string().trim().optional(),
  paymentReference: z.string().trim().optional(),
  chekiVerification: z
    .object({
      verified: z.boolean(),
      bank: z.string().optional(),
      bankCode: z.string().optional(),
      reference: z.string().optional(),
      amount: z.number().optional(),
      currency: z.string().optional(),
      senderName: z.string().optional(),
      receiverName: z.string().optional(),
      receiverAccount: z.string().optional(),
      date: z.string().optional(),
      sourceUrl: z.string().optional(),
    })
    .optional(),
});

export const verifyOrderPaymentAction = permissionAction("order:verifyPayment")
  .schema(verifyPaymentSchema)
  .action(async ({ parsedInput, ctx }) => {
    const order = await db.salesOrder.findUnique({
      where: { id: parsedInput.orderId },
      include: { sale: { select: { id: true } } },
    });
    if (!order) throw new ValidationError("Order not found");
    if (order.paymentMethod !== "BANK_TRANSFER") {
      throw new ValidationError("Only Bank Transfer orders require verification");
    }

    const nextBankAccountId = parsedInput.bankAccountId ?? order.bankAccountId;
    const nextReference =
      parsedInput.paymentReference !== undefined
        ? parsedInput.paymentReference || null
        : order.paymentReference;

    await db.$transaction(async (tx) => {
      const nextStatus = parsedInput.approved ? "VERIFIED" : "REJECTED";
      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          paymentVerification: nextStatus,
          paymentVerifiedAt: new Date(),
          paymentVerifiedById: ctx.user.id,
          bankAccountId: nextBankAccountId,
          paymentReference: nextReference,
          ...(parsedInput.chekiVerification
            ? { paymentVerifiedData: parsedInput.chekiVerification }
            : {}),
        },
      });

      if (order.sale && parsedInput.approved) {
        await tx.sale.update({
          where: { id: order.sale.id },
          data: {
            amountPaid: order.total,
            amountDue: new Prisma.Decimal(0),
            bankAccountId: nextBankAccountId ?? undefined,
            reference: nextReference ?? undefined,
            verification: "VERIFIED",
            verifiedById: ctx.user.id,
            verifiedAt: new Date(),
          },
        });
      }
    }, { maxWait: 10000, timeout: 25000 });

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    return { success: true };
  });

const dispatchOrderSchema = z.object({
  orderId: z.string().min(1),
  salesUserId: z.string().min(1, "Sales representative is required"),
});

export const dispatchOnlineOrderAction = permissionAction("order:dispatch")
  .schema(dispatchOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const [order, salesRep, van] = await Promise.all([
      db.salesOrder.findUnique({
        where: { id: parsedInput.orderId },
        include: {
          warehouse: { select: { id: true, code: true } },
          items: {
            include: {
              product: { select: { id: true, name: true } },
              productUnit: { select: { id: true, factor: true } },
            },
          },
          sale: { select: { id: true } },
        },
      }),
      db.user.findFirst({
        where: {
          id: parsedInput.salesUserId,
          role: Role.SALES,
          isActive: true,
        },
        select: { id: true, name: true },
      }),
      db.warehouse.findFirst({
        where: {
          kind: "VAN",
          ownerUserId: parsedInput.salesUserId,
          isActive: true,
        },
        select: { id: true, code: true },
      }),
    ]);

    if (!order) throw new ValidationError("Order not found");
    if (order.status !== "CONFIRMED" || !order.warehouseId || !order.warehouse) {
      throw new ValidationError("Order must be confirmed with a warehouse before dispatch");
    }
    if (order.sale) {
      throw new ValidationError("Order has already been dispatched");
    }
    if (!salesRep || !van) {
      throw new ValidationError("Selected sales representative has no active van");
    }

    const warehouseId = order.warehouseId;
    const warehouseCode = order.warehouse.code;

    const result = await db.$transaction(async (tx) => {
      const { start, end } = getAddisAbabaTodayRange();
      const existingTodayIssue = await tx.stockIssue.findFirst({
        where: {
          salesUserId: salesRep.id,
          status: { not: "CANCELLED" },
          createdAt: { gte: start, lt: end },
        },
        include: {
          items: {
            select: {
              reloadNumber: true,
              isDraft: true,
            },
          },
        },
      });

      if (existingTodayIssue) {
        if (existingTodayIssue.warehouseId !== warehouseId) {
          throw new ValidationError(
            `Sales rep already has today's issue (${existingTodayIssue.number}) from another warehouse`
          );
        }
        if (existingTodayIssue.status === "DRAFT") {
          throw new ValidationError(
            `Sales rep has an unfinalized draft issue (${existingTodayIssue.number}) today. Finalize or cancel it first.`
          );
        }
      }

      const nextReloadNumber = existingTodayIssue
        ? existingTodayIssue.items
            .filter((i) => !i.isDraft)
            .reduce((max, i) => Math.max(max, i.reloadNumber), 0) + 1
        : 0;

      const issueItemsData: Array<{
        productId: string;
        productUnitId: string;
        batchId: string;
        quantity: number;
        unitCost: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        reloadNumber: number;
        isDraft: boolean;
      }> = [];

      for (const item of order.items) {
        const qty = item.confirmedQuantity ?? item.quantity;
        if (qty <= 0) continue;

        const baseQty = qty * item.productUnit.factor;
        const unitPriceBase = new Prisma.Decimal(item.unitPrice)
          .div(item.productUnit.factor)
          .toDecimalPlaces(4);

        const allocations = await allocateFefoForLocation(tx, {
          warehouseId,
          productId: item.productId,
          baseQuantity: baseQty,
        });

        for (const alloc of allocations) {
          issueItemsData.push({
            productId: item.productId,
            productUnitId: item.productUnitId,
            batchId: alloc.batchId,
            quantity: alloc.quantity,
            unitCost: new Prisma.Decimal(alloc.unitCost),
            unitPrice: unitPriceBase,
            reloadNumber: nextReloadNumber,
            isDraft: false,
          });
        }
      }

      let issueId: string;
      let issueNumber: string;

      if (existingTodayIssue) {
        await tx.stockIssueItem.createMany({
          data: issueItemsData.map((item) => ({
            ...item,
            issueId: existingTodayIssue.id,
          })),
        });
        await tx.stockIssue.update({
          where: { id: existingTodayIssue.id },
          data: { status: "PENDING_APPROVAL" },
        });
        issueId = existingTodayIssue.id;
        issueNumber = existingTodayIssue.number;
      } else {
        issueNumber = await getNextSequenceNumber(tx, {
          warehouseId,
          branchCode: warehouseCode,
          docType: "ISS",
        });

        const createdIssue = await tx.stockIssue.create({
          data: {
            number: issueNumber,
            warehouseId,
            vanWarehouseId: van.id,
            salesUserId: salesRep.id,
            purpose: "VAN_LOAD",
            status: "PENDING_APPROVAL",
            createdById: ctx.user.id,
            approvedById: ctx.user.id,
            approvedAt: new Date(),
            items: { create: issueItemsData },
          },
          select: { id: true },
        });
        issueId = createdIssue.id;
      }

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: "PENDING_DISPATCH",
          dispatchedById: ctx.user.id,
          assignedSalesUserId: salesRep.id,
          deliveryPersonName: salesRep.name,
          stockIssueId: issueId,
          stockIssueReloadNumber: nextReloadNumber,
        },
      });

      return {
        issueId,
        issueNumber,
        isReload: Boolean(existingTodayIssue),
      };
    }, { maxWait: 10000, timeout: 25000 });

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${result.issueId}`);
    return {
      success: true,
      issueId: result.issueId,
      issueNumber: result.issueNumber,
      isReload: result.isReload,
    };
  });

async function completePendingOrderSale(
  tx: Prisma.TransactionClient,
  input: {
    saleId: string;
    actorUserId: string;
    actorRole: Role;
    paymentMethod?: PaymentMethod;
    bankAccountId?: string | null;
    reference?: string | null;
    proofUrl?: string | null;
    codCollected?: boolean;
  }
) {
  const sale = await tx.sale.findUnique({
    where: { id: input.saleId },
    include: {
      warehouse: { select: { kind: true } },
      items: true,
      customer: {
        select: {
          id: true,
          businessName: true,
          creditEnabled: true,
          creditLimit: true,
          creditTermsDays: true,
          balance: true,
        },
      },
      salesOrder: {
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          paymentVerification: true,
          paymentProofUrl: true,
        },
      },
    },
  });

  if (!sale) throw new ValidationError("Sale not found");
  if (sale.status !== "PENDING") {
    throw new ValidationError("Only pending sales can be completed");
  }
  if (input.actorRole === Role.SALES && sale.soldById !== input.actorUserId) {
    throw new ForbiddenError("You can only complete your own pending sales");
  }

  const effectivePaymentMethod = input.paymentMethod ?? sale.paymentMethod;
  let amountPaid = sale.total;
  let amountDue = new Prisma.Decimal(0);
  let dueDate: Date | null = null;
  let verification: VerificationStatus = sale.verification;
  let verifiedById: string | null = sale.verifiedById;
  let verifiedAt: Date | null = sale.verifiedAt;
  const bankAccountId = input.bankAccountId ?? sale.bankAccountId;
  const proofUrl =
    input.proofUrl ?? sale.proofUrl ?? sale.salesOrder?.paymentProofUrl ?? null;

  if (effectivePaymentMethod === PaymentMethod.BANK_TRANSFER) {
    if (sale.salesOrder?.paymentVerification === "VERIFIED") {
      verification = "VERIFIED";
    } else {
      if (!bankAccountId) {
        throw new ValidationError("Select the bank account that received the transfer");
      }
      if (!proofUrl) {
        throw new ValidationError("Upload the bank transfer proof");
      }
      verification = "PENDING";
    }
  } else if (effectivePaymentMethod === PaymentMethod.CASH) {
    const collected = input.codCollected ?? true;
    if (!collected) {
      throw new ValidationError("Confirm cash collection before completing the sale");
    }
    verification = "VERIFIED";
    verifiedById = input.actorUserId;
    verifiedAt = new Date();
  } else if (effectivePaymentMethod === PaymentMethod.CREDIT) {
    if (!sale.customer.creditEnabled) {
      throw new ValidationError(
        `Credit is not enabled for ${sale.customer.businessName}`
      );
    }
    const setting = await tx.setting.findUnique({
      where: { id: "singleton" },
      select: { blockSaleOnOverdue: true, overdueGraceDays: true },
    });
    if (setting?.blockSaleOnOverdue !== false) {
      const graceDays = setting?.overdueGraceDays ?? 0;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - graceDays);
      const overdueCount = await tx.sale.count({
        where: {
          customerId: sale.customerId,
          status: "COMPLETED",
          amountDue: { gt: 0 },
          dueDate: { lt: cutoff },
        },
      });
      if (overdueCount > 0) {
        throw new ValidationError(
          "Customer has overdue credit invoices exceeding grace period"
        );
      }
    }

    amountPaid = new Prisma.Decimal(0);
    amountDue = sale.total;
    const projectedBalance = sale.customer.balance.add(amountDue);
    if (projectedBalance.gt(sale.customer.creditLimit)) {
      throw new ValidationError(
        `Credit limit exceeded (${projectedBalance.toFixed(2)} > ${sale.customer.creditLimit.toFixed(2)} ETB)`
      );
    }
    dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (sale.customer.creditTermsDays || 30));
    verification = "NOT_REQUIRED";
  }

  if (sale.warehouse.kind === "VAN") {
    for (const item of sale.items) {
      await applyStockMovement(tx, {
        warehouseId: sale.warehouseId,
        productId: item.productId,
        batchId: item.batchId,
        type: "SALE",
        quantityDelta: -item.baseQuantity,
        unitCost: item.unitCostSnapshot,
        refType: "SALE",
        refId: sale.number,
        createdById: sale.soldById,
      });
    }
  }

  if (amountDue.gt(0)) {
    await tx.customer.update({
      where: { id: sale.customerId },
      data: { balance: { increment: amountDue } },
    });
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const activeFieldDay = await tx.fieldDay.findFirst({
    where: { userId: sale.soldById, date: today, status: "ACTIVE" },
    select: { id: true },
  });

  const updatedSale = await tx.sale.update({
    where: { id: sale.id },
    data: {
      status: "COMPLETED",
      soldAt: new Date(),
      fieldDayId: sale.fieldDayId ?? activeFieldDay?.id ?? null,
      paymentMethod: effectivePaymentMethod,
      amountPaid,
      amountDue,
      dueDate,
      bankAccountId,
      reference: input.reference ?? sale.reference,
      proofUrl,
      verification,
      verifiedById,
      verifiedAt,
    },
    select: { id: true, number: true, salesOrderId: true },
  });

  if (sale.salesOrder && sale.salesOrder.status === "DISPATCHED") {
    await tx.salesOrder.update({
      where: { id: sale.salesOrder.id },
      data: {
        status: "DELIVERED",
        deliveredAt: new Date(),
        deliveredById: input.actorUserId,
        ...(effectivePaymentMethod === PaymentMethod.CASH
          ? {
              paymentVerification: "VERIFIED",
              paymentVerifiedById: input.actorUserId,
              paymentVerifiedAt: new Date(),
            }
          : {}),
      },
    });
  }

  return updatedSale;
}

const completePendingSaleSchema = z.object({
  saleId: z.string().min(1),
  paymentMethod: z.nativeEnum(PaymentMethod).optional(),
  bankAccountId: z.string().optional().nullable(),
  reference: z.string().trim().optional().nullable(),
  proofUrl: z.string().optional().nullable(),
  codCollected: z.boolean().optional(),
});

export const completePendingSaleAction = permissionAction("sale:create")
  .schema(completePendingSaleSchema)
  .action(async ({ parsedInput, ctx }) => {
    const result = await db.$transaction(
      async (tx) => {
        return completePendingOrderSale(tx, {
          saleId: parsedInput.saleId,
          actorUserId: ctx.user.id,
          actorRole: ctx.user.role,
          paymentMethod: parsedInput.paymentMethod,
          bankAccountId: parsedInput.bankAccountId,
          reference: parsedInput.reference,
          proofUrl: parsedInput.proofUrl,
          codCollected: parsedInput.codCollected,
        });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    if (result.salesOrderId) {
      await notifyOrderCustomer(result.salesOrderId, "DELIVERED");
      revalidatePath("/orders");
      revalidatePath(`/orders/${result.salesOrderId}`);
      revalidatePath(`/account/orders/${result.salesOrderId}`);
    }

    revalidatePath("/sales");
    revalidatePath(`/sales/${result.id}`);
    revalidatePath("/inventory/van-stock");
    revalidatePath("/customers");
    return { success: true, saleId: result.id, number: result.number };
  });

const cancelPendingSaleSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().trim().min(3, "Cancellation reason is required"),
});

export const cancelPendingSaleAction = permissionAction("sale:create")
  .schema(cancelPendingSaleSchema)
  .action(async ({ parsedInput, ctx }) => {
    const sale = await db.sale.findUnique({
      where: { id: parsedInput.saleId },
      select: {
        id: true,
        number: true,
        status: true,
        soldById: true,
        warehouseId: true,
        salesOrderId: true,
        warehouse: { select: { kind: true } },
        items: {
          select: {
            productId: true,
            batchId: true,
            baseQuantity: true,
            unitCostSnapshot: true,
          },
        },
        salesOrder: {
          select: {
            id: true,
            number: true,
          },
        },
      },
    });
    if (!sale) throw new ValidationError("Sale not found");
    if (sale.status !== "PENDING") {
      throw new ValidationError("Only pending sales can be cancelled");
    }
    if (ctx.user.role === Role.SALES && sale.soldById !== ctx.user.id) {
      throw new ForbiddenError("You can only cancel your own pending sales");
    }

    await db.$transaction(async (tx) => {
      if (sale.warehouse.kind === "WAREHOUSE") {
        for (const item of sale.items) {
          await applyStockMovement(tx, {
            warehouseId: sale.warehouseId,
            productId: item.productId,
            batchId: item.batchId,
            type: "RETURN_IN",
            quantityDelta: item.baseQuantity,
            unitCost: item.unitCostSnapshot,
            refType: "SALES_ORDER_CANCEL",
            refId: sale.salesOrder?.number ?? sale.number,
            reason: parsedInput.reason,
            createdById: ctx.user.id,
          });
        }
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "VOIDED",
          voidReason: parsedInput.reason,
          voidedById: ctx.user.id,
          voidedAt: new Date(),
        },
      });

      if (sale.salesOrderId) {
        await tx.salesOrder.update({
          where: { id: sale.salesOrderId },
          data: {
            status: "CANCELLED",
            cancelReason: parsedInput.reason,
          },
        });
      }
    });

    if (sale.salesOrderId) {
      await notifyOrderCustomer(sale.salesOrderId, "CANCELLED");
      revalidatePath("/orders");
      revalidatePath(`/orders/${sale.salesOrderId}`);
      revalidatePath(`/account/orders/${sale.salesOrderId}`);
    }

    revalidatePath("/sales");
    revalidatePath(`/sales/${sale.id}`);
    revalidatePath("/inventory/issues");
    revalidatePath("/inventory");
    return { success: true };
  });

const deliverOrderSchema = z.object({
  orderId: z.string().min(1),
  codCollected: z.boolean().default(false),
});

export const deliverOnlineOrderAction = permissionAction("order:deliver")
  .schema(deliverOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const order = await db.salesOrder.findUnique({
      where: { id: parsedInput.orderId },
      include: { sale: { select: { id: true, status: true } } },
    });
    if (!order) throw new ValidationError("Order not found");
    if (order.status !== "DISPATCHED") {
      throw new ValidationError("Order must be dispatched before marking delivered");
    }
    if (
      order.paymentMethod === "BANK_TRANSFER" &&
      order.paymentVerification !== "VERIFIED"
    ) {
      throw new ValidationError(
        "Bank transfer payment must be verified by an Accountant before delivery"
      );
    }

    await db.$transaction(async (tx) => {
      if (order.sale && order.sale.status === "PENDING") {
        await completePendingOrderSale(tx, {
          saleId: order.sale.id,
          actorUserId: ctx.user.id,
          actorRole: ctx.user.role,
          codCollected:
            order.paymentMethod === "CASH" ? parsedInput.codCollected : true,
        });
        return;
      }

      const isCodCollected =
        order.paymentMethod === "CASH" && parsedInput.codCollected;

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          deliveredById: ctx.user.id,
          ...(isCodCollected
            ? {
                paymentVerification: "VERIFIED",
                paymentVerifiedById: ctx.user.id,
                paymentVerifiedAt: new Date(),
              }
            : {}),
        },
      });

      if (order.sale && isCodCollected) {
        await tx.sale.update({
          where: { id: order.sale.id },
          data: {
            amountPaid: order.total,
            amountDue: new Prisma.Decimal(0),
            verification: "VERIFIED",
            verifiedById: ctx.user.id,
            verifiedAt: new Date(),
          },
        });
      }
    }, { maxWait: 10000, timeout: 25000 });

    await notifyOrderCustomer(order.id, "DELIVERED");

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    revalidatePath("/sales");
    revalidatePath("/inventory/van-stock");
    return { success: true };
  });
