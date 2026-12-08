"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { ValidationError } from "@/lib/rbac/guards";
import { computeOrderTotals } from "@/server/services/order-totals.service";
import { allocateFefoForLocation } from "@/server/services/fefo.service";
import { applyStockMovement } from "@/server/services/stock.service";
import { getNextSequenceNumber } from "@/lib/sequences";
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

    await db.$transaction(async (tx) => {
      const nextStatus = parsedInput.approved ? "VERIFIED" : "REJECTED";
      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          paymentVerification: nextStatus,
          paymentVerifiedAt: new Date(),
          paymentVerifiedById: ctx.user.id,
        },
      });

      if (order.sale && parsedInput.approved) {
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

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    return { success: true };
  });

const orderIdSchema = z.object({
  orderId: z.string().min(1),
});

export const dispatchOnlineOrderAction = permissionAction("order:dispatch")
  .schema(orderIdSchema)
  .action(async ({ parsedInput, ctx }) => {
    const order = await db.salesOrder.findUnique({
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
    });
    if (!order) throw new ValidationError("Order not found");
    if (order.status !== "CONFIRMED" || !order.warehouseId || !order.warehouse) {
      throw new ValidationError("Order must be confirmed with a warehouse before dispatch");
    }
    if (order.sale) {
      throw new ValidationError("Order has already been dispatched");
    }

    const warehouseId = order.warehouseId;
    const warehouseCode = order.warehouse.code;

    const sale = await db.$transaction(async (tx) => {
      const saleNumber = await getNextSequenceNumber(tx, {
        warehouseId,
        branchCode: warehouseCode,
        docType: "INV",
      });

      const isPaid = order.paymentVerification === "VERIFIED";
      const saleItemsData: Prisma.SaleItemCreateWithoutSaleInput[] = [];

      for (const item of order.items) {
        const qty = item.confirmedQuantity ?? item.quantity;
        if (qty <= 0) continue;

        const baseQty = qty * item.productUnit.factor;
        const allocations = await allocateFefoForLocation(tx, {
          warehouseId,
          productId: item.productId,
          baseQuantity: baseQty,
        });

        for (let idx = 0; idx < allocations.length; idx++) {
          const alloc = allocations[idx];
          await applyStockMovement(tx, {
            warehouseId,
            productId: item.productId,
            batchId: alloc.batchId,
            type: "SALE",
            quantityDelta: -alloc.quantity,
            unitCost: alloc.unitCost,
            refType: "SALES_ORDER",
            refId: order.id,
            createdById: ctx.user.id,
          });

          const ratio = alloc.quantity / baseQty;
          const allocLineTotal = new Prisma.Decimal(item.lineTotal)
            .mul(ratio)
            .toDecimalPlaces(2);
          const allocVat = new Prisma.Decimal(item.vatAmount)
            .mul(ratio)
            .toDecimalPlaces(2);

          saleItemsData.push({
            product: { connect: { id: item.productId } },
            productUnit: { connect: { id: item.productUnitId } },
            batch: { connect: { id: alloc.batchId } },
            quantity: idx === 0 ? qty : 0,
            baseQuantity: alloc.quantity,
            unitPrice: item.unitPrice,
            unitCostSnapshot: alloc.unitCost,
            vatAmount: allocVat,
            lineTotal: allocLineTotal,
          });
        }
      }

      const createdSale = await tx.sale.create({
        data: {
          number: saleNumber,
          channel: "ONLINE",
          warehouseId,
          customerId: order.customerId,
          salesOrderId: order.id,
          soldById: ctx.user.id,
          subtotal: order.subtotal,
          vatAmount: order.vatAmount,
          deliveryFee: order.deliveryFee,
          total: order.total,
          paymentMethod: order.paymentMethod,
          amountPaid: isPaid ? order.total : new Prisma.Decimal(0),
          amountDue: isPaid ? new Prisma.Decimal(0) : order.total,
          verification: order.paymentVerification,
          idempotencyKey: `ORDER-${order.id}`,
          items: { create: saleItemsData },
        },
        select: { id: true, number: true },
      });

      await tx.salesOrder.update({
        where: { id: order.id },
        data: {
          status: "DISPATCHED",
          dispatchedAt: new Date(),
          dispatchedById: ctx.user.id,
          saleId: createdSale.id,
        },
      });

      return createdSale;
    }, { maxWait: 10000, timeout: 25000 });

    await notifyOrderCustomer(order.id, "DISPATCHED");

    revalidatePath("/orders");
    revalidatePath(`/orders/${order.id}`);
    revalidatePath(`/account/orders/${order.id}`);
    return { success: true, saleId: sale.id, saleNumber: sale.number };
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
      include: { sale: { select: { id: true } } },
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
    return { success: true };
  });
