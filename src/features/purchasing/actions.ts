"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { assertWarehouseAccess, ValidationError } from "@/lib/rbac/guards";
import { getNextSequenceNumber } from "@/lib/sequences";
import { serializeForClient } from "@/lib/serialize";
import {
  supplierSchema,
  purchaseOrderSchema,
  updatePurchaseOrderSchema,
  goodsReceiptSchema,
  supplierInvoiceSchema,
  supplierPaymentSchema,
} from "./schemas";
import { z } from "zod";
import {
  Prisma,
  PurchaseOrderStatus,
  SupplierInvoiceStatus,
  StockMovementType,
  PaymentMethod,
} from "@prisma/client";

// ==========================================
// Supplier Actions
// ==========================================

export const createSupplierAction = permissionAction("supplier:manage")
  .schema(supplierSchema)
  .action(async ({ parsedInput }) => {
    const supplier = await db.supplier.create({
      data: {
        name: parsedInput.name,
        contactPerson: parsedInput.contactPerson || null,
        phone: parsedInput.phone || null,
        email: parsedInput.email || null,
        tin: parsedInput.tin || null,
        address: parsedInput.address || null,
        bankName: parsedInput.bankName || null,
        bankAccountName: parsedInput.bankAccountName || null,
        bankAccountNumber: parsedInput.bankAccountNumber || null,
        isWithholdingExempt: parsedInput.isWithholdingExempt ?? false,
        paymentTermsDays: parsedInput.paymentTermsDays,
        isActive: parsedInput.isActive,
      },
    });

    revalidatePath("/purchasing/suppliers");
    return { supplier };
  });

export const updateSupplierAction = permissionAction("supplier:manage")
  .schema(supplierSchema.extend({ id: z.string().min(1) }))
  .action(async ({ parsedInput }) => {
    const { id, ...data } = parsedInput;

    const supplier = await db.supplier.update({
      where: { id },
      data: {
        name: data.name,
        contactPerson: data.contactPerson || null,
        phone: data.phone || null,
        email: data.email || null,
        tin: data.tin || null,
        address: data.address || null,
        bankName: data.bankName || null,
        bankAccountName: data.bankAccountName || null,
        bankAccountNumber: data.bankAccountNumber || null,
        isWithholdingExempt: data.isWithholdingExempt ?? false,
        paymentTermsDays: data.paymentTermsDays,
        isActive: data.isActive,
      },
    });

    revalidatePath("/purchasing/suppliers");
    return { supplier };
  });

export const toggleSupplierActiveAction = permissionAction("supplier:manage")
  .schema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput }) => {
    const existing = await db.supplier.findUnique({
      where: { id: parsedInput.id },
      select: { isActive: true },
    });

    if (!existing) {
      throw new ValidationError("Supplier not found");
    }

    const supplier = await db.supplier.update({
      where: { id: parsedInput.id },
      data: { isActive: !existing.isActive },
    });

    revalidatePath("/purchasing/suppliers");
    return { supplier };
  });

// ==========================================
// Purchase Order Actions
// ==========================================

export const createPurchaseOrderAction = permissionAction("purchase:create")
  .schema(purchaseOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const warehouse = await db.warehouse.findUnique({
      where: { id: parsedInput.warehouseId },
      select: { id: true, code: true },
    });

    if (!warehouse) {
      throw new ValidationError("Warehouse not found");
    }

    // Calculate item totals and overall total
    let totalAmount = new Prisma.Decimal(0);
    const itemRecords = parsedInput.items.map((item) => {
      const lineTotal = new Prisma.Decimal(item.unitCost).mul(item.quantityOrdered);
      totalAmount = totalAmount.plus(lineTotal);
      return {
        productId: item.productId,
        productUnitId: item.productUnitId,
        quantityOrdered: item.quantityOrdered,
        unitCost: new Prisma.Decimal(item.unitCost),
        totalCost: lineTotal,
      };
    });

    const order = await db.$transaction(async (tx) => {
      const orderNumber = await getNextSequenceNumber(tx, {
        warehouseId: warehouse.id,
        branchCode: warehouse.code,
        docType: "PO",
      });

      return tx.purchaseOrder.create({
        data: {
          warehouseId: warehouse.id,
          number: orderNumber,
          supplierId: parsedInput.supplierId,
          status: PurchaseOrderStatus.DRAFT,
          orderDate: parsedInput.orderDate,
          expectedDate: parsedInput.expectedDate || null,
          notes: parsedInput.notes || null,
          totalAmount,
          createdById: ctx.user.id,
          items: {
            create: itemRecords,
          },
        },
        include: {
          items: true,
        },
      });
    });

    revalidatePath("/purchasing/orders");
    return { order: serializeForClient(order) };
  });

export const updatePurchaseOrderAction = permissionAction("purchase:update")
  .schema(updatePurchaseOrderSchema)
  .action(async ({ parsedInput, ctx }) => {
    const existing = await db.purchaseOrder.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, warehouseId: true, status: true },
    });

    if (!existing) {
      throw new ValidationError("Purchase order not found");
    }

    assertWarehouseAccess(ctx.user, existing.warehouseId);

    if (existing.status !== PurchaseOrderStatus.DRAFT) {
      throw new ValidationError("Only DRAFT purchase orders can be edited");
    }

    const cleanNotes =
      parsedInput.notes && parsedInput.notes.trim().length > 0
        ? parsedInput.notes.trim()
        : null;

    let totalAmount = new Prisma.Decimal(0);
    const itemRecords = parsedInput.items.map((item) => {
      const lineTotal = new Prisma.Decimal(item.unitCost).mul(item.quantityOrdered);
      totalAmount = totalAmount.plus(lineTotal);
      return {
        purchaseOrderId: existing.id,
        productId: item.productId,
        productUnitId: item.productUnitId,
        quantityOrdered: item.quantityOrdered,
        unitCost: new Prisma.Decimal(item.unitCost),
        totalCost: lineTotal,
      };
    });

    const order = await db.$transaction(async (tx) => {
      await tx.purchaseOrderItem.deleteMany({
        where: { purchaseOrderId: existing.id },
      });

      return tx.purchaseOrder.update({
        where: { id: existing.id },
        data: {
          supplierId: parsedInput.supplierId,
          expectedDate: parsedInput.expectedDate || null,
          notes: cleanNotes,
          totalAmount,
          items: {
            create: itemRecords,
          },
        },
        include: {
          items: true,
        },
      });
    });

    revalidatePath(`/purchasing/orders/${existing.id}`);
    revalidatePath("/purchasing/orders");
    return { order: serializeForClient(order) };
  });

export const sendPurchaseOrderAction = permissionAction("purchase:update")
  .schema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput, ctx }) => {
    const existing = await db.purchaseOrder.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, warehouseId: true, status: true },
    });

    if (!existing) {
      throw new ValidationError("Purchase order not found");
    }

    assertWarehouseAccess(ctx.user, existing.warehouseId);

    if (existing.status !== PurchaseOrderStatus.DRAFT) {
      throw new ValidationError("Only DRAFT orders can be marked as SENT");
    }

    const order = await db.purchaseOrder.update({
      where: { id: existing.id },
      data: { status: PurchaseOrderStatus.SENT },
    });

    revalidatePath(`/purchasing/orders/${existing.id}`);
    revalidatePath("/purchasing/orders");
    return { order: serializeForClient(order) };
  });

export const cancelPurchaseOrderAction = permissionAction("purchase:update")
  .schema(z.object({ id: z.string().min(1) }))
  .action(async ({ parsedInput, ctx }) => {
    const existing = await db.purchaseOrder.findUnique({
      where: { id: parsedInput.id },
      include: {
        goodsReceipts: { select: { id: true } },
      },
    });

    if (!existing) {
      throw new ValidationError("Purchase order not found");
    }

    assertWarehouseAccess(ctx.user, existing.warehouseId);

    if (existing.goodsReceipts.length > 0) {
      throw new ValidationError(
        "Cannot cancel a purchase order that already has goods receipts recorded"
      );
    }

    if (
      existing.status === PurchaseOrderStatus.RECEIVED ||
      existing.status === PurchaseOrderStatus.PARTIALLY_RECEIVED
    ) {
      throw new ValidationError("Received orders cannot be cancelled");
    }

    const order = await db.purchaseOrder.update({
      where: { id: existing.id },
      data: { status: PurchaseOrderStatus.CANCELLED },
    });

    revalidatePath(`/purchasing/orders/${existing.id}`);
    revalidatePath("/purchasing/orders");
    return { order: serializeForClient(order) };
  });

// ==========================================
// Goods Receipt Actions (Receiving & Stock)
// ==========================================

export const createGoodsReceiptAction = permissionAction("purchase:receive")
  .schema(goodsReceiptSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const warehouse = await db.warehouse.findUnique({
      where: { id: parsedInput.warehouseId },
      select: { id: true, code: true },
    });

    if (!warehouse) {
      throw new ValidationError("Warehouse not found");
    }

    // Process goods receipt atomically inside a transaction
    const receipt = await db.$transaction(async (tx) => {
      if (parsedInput.purchaseOrderId) {
        const po = await tx.purchaseOrder.findUnique({
          where: { id: parsedInput.purchaseOrderId },
          include: { items: true },
        });
        if (!po) {
          throw new ValidationError("Purchase order not found");
        }
        if (po.status !== PurchaseOrderStatus.SENT && po.status !== PurchaseOrderStatus.PARTIALLY_RECEIVED) {
          throw new ValidationError(`Cannot receive goods against a purchase order with status ${po.status}`);
        }
        const poItemMap = new Map(po.items.map((pi) => [pi.id, pi]));
        for (const item of parsedInput.items) {
          if (item.purchaseOrderItemId) {
            const poItem = poItemMap.get(item.purchaseOrderItemId);
            if (!poItem) {
              throw new ValidationError("Purchase order line item not found");
            }
            const remaining = poItem.quantityOrdered - poItem.quantityReceived;
            if (item.quantityReceived > remaining) {
              throw new ValidationError(
                `Cannot over-receive PO line: ordered ${poItem.quantityOrdered}, already received ${poItem.quantityReceived}, remaining ${remaining}`
              );
            }
          }
        }
      }

      const grnNumber = await getNextSequenceNumber(tx, {
        warehouseId: warehouse.id,
        branchCode: warehouse.code,
        docType: "GRN",
      });

      const grn = await tx.goodsReceipt.create({
        data: {
          warehouseId: warehouse.id,
          number: grnNumber,
          supplierId: parsedInput.supplierId,
          purchaseOrderId: parsedInput.purchaseOrderId || null,
          receivedDate: parsedInput.receivedDate,
          supplierInvoiceNo: parsedInput.supplierInvoiceNo || null,
          notes: parsedInput.notes || null,
          receivedById: ctx.user.id,
        },
      });

      for (const item of parsedInput.items) {
        // Fetch unit factor
        const unit = await tx.productUnit.findUnique({
          where: { id: item.productUnitId },
          select: { factor: true },
        });

        if (!unit) {
          throw new ValidationError(`Unit ${item.productUnitId} not found`);
        }

        const baseQuantity = item.quantityReceived * unit.factor;
        // Cost per base unit = item.unitCost / factor
        const baseUnitCost = new Prisma.Decimal(item.unitCost).dividedBy(unit.factor);

        // Normalize expiry to UTC midnight (or default far future date if trackExpiry is false)
        const expiryDate = item.expiryDate ? new Date(item.expiryDate) : new Date("2099-12-31T00:00:00.000Z");
        const utcMidnightExpiry = new Date(
          Date.UTC(
            expiryDate.getUTCFullYear(),
            expiryDate.getUTCMonth(),
            expiryDate.getUTCDate()
          )
        );

        const mfgDate = item.manufactureDate
          ? new Date(
              Date.UTC(
                new Date(item.manufactureDate).getUTCFullYear(),
                new Date(item.manufactureDate).getUTCMonth(),
                new Date(item.manufactureDate).getUTCDate()
              )
            )
          : null;

        // Check if matching batch exists
        const existingBatch = await tx.stockBatch.findUnique({
          where: {
            warehouseId_productId_batchNumber_expiryDate: {
              warehouseId: warehouse.id,
              productId: item.productId,
              batchNumber: item.batchNumber,
              expiryDate: utcMidnightExpiry,
            },
          },
        });

        let targetBatchId: string;

        if (existingBatch) {
          // Weighted average cost computation
          const existingTotalValuation = existingBatch.unitCost.mul(existingBatch.quantityOnHand);
          const incomingTotalValuation = baseUnitCost.mul(baseQuantity);
          const newTotalQuantity = existingBatch.quantityOnHand + baseQuantity;

          const newUnitCost = newTotalQuantity > 0
            ? existingTotalValuation.plus(incomingTotalValuation).dividedBy(newTotalQuantity)
            : baseUnitCost;

          const updatedBatch = await tx.stockBatch.update({
            where: { id: existingBatch.id },
            data: {
              quantityOnHand: newTotalQuantity,
              unitCost: newUnitCost,
            },
          });
          targetBatchId = updatedBatch.id;
        } else {
          // Create new batch
          const newBatch = await tx.stockBatch.create({
            data: {
              warehouseId: warehouse.id,
              productId: item.productId,
              batchNumber: item.batchNumber,
              manufactureDate: mfgDate,
              expiryDate: utcMidnightExpiry,
              quantityOnHand: baseQuantity,
              unitCost: baseUnitCost,
              supplierId: parsedInput.supplierId,
            },
          });
          targetBatchId = newBatch.id;
        }

        // Create GoodsReceiptItem
        await tx.goodsReceiptItem.create({
          data: {
            goodsReceiptId: grn.id,
            purchaseOrderItemId: item.purchaseOrderItemId || null,
            productId: item.productId,
            productUnitId: item.productUnitId,
            quantityReceived: item.quantityReceived,
            batchNumber: item.batchNumber,
            manufactureDate: mfgDate,
            expiryDate: utcMidnightExpiry,
            unitCost: new Prisma.Decimal(item.unitCost),
            batchId: targetBatchId,
          },
        });

        // Create StockMovement
        await tx.stockMovement.create({
          data: {
            warehouseId: warehouse.id,
            productId: item.productId,
            batchId: targetBatchId,
            type: StockMovementType.RECEIPT,
            quantityDelta: baseQuantity,
            unitCost: baseUnitCost,
            refType: "GOODS_RECEIPT",
            refId: grn.id,
            reason: `Goods receipt ${grn.number}`,
            createdById: ctx.user.id,
          },
        });

        // Update PurchaseOrderItem quantity received if linked
        if (item.purchaseOrderItemId) {
          await tx.purchaseOrderItem.update({
            where: { id: item.purchaseOrderItemId },
            data: {
              quantityReceived: {
                increment: item.quantityReceived,
              },
            },
          });
        }
      }

      // If linked to PO, update PO status
      if (parsedInput.purchaseOrderId) {
        const poItems = await tx.purchaseOrderItem.findMany({
          where: { purchaseOrderId: parsedInput.purchaseOrderId },
          select: { quantityOrdered: true, quantityReceived: true },
        });

        const allReceived = poItems.every(
          (p) => p.quantityReceived >= p.quantityOrdered
        );
        const someReceived = poItems.some((p) => p.quantityReceived > 0);

        let newStatus: PurchaseOrderStatus = PurchaseOrderStatus.PARTIALLY_RECEIVED;
        if (allReceived) {
          newStatus = PurchaseOrderStatus.RECEIVED;
        } else if (!someReceived) {
          newStatus = PurchaseOrderStatus.SENT;
        }

        await tx.purchaseOrder.update({
          where: { id: parsedInput.purchaseOrderId },
          data: { status: newStatus },
        });
      }

      return grn;
    });

    revalidatePath("/purchasing/receipts");
    revalidatePath("/purchasing/orders");
    revalidatePath("/inventory");
    return { receipt: serializeForClient(receipt) };
  });

// ==========================================
// Supplier Invoices & Payments Actions
// ==========================================

export const createSupplierInvoiceAction = permissionAction("supplierInvoice:manage")
  .schema(supplierInvoiceSchema)
  .action(async ({ parsedInput, ctx }) => {
    assertWarehouseAccess(ctx.user, parsedInput.warehouseId);

    const supplier = await db.supplier.findUnique({
      where: { id: parsedInput.supplierId },
      select: { paymentTermsDays: true },
    });

    // Compute due date from terms if not provided
    let dueDate = parsedInput.dueDate;
    if (!dueDate && supplier?.paymentTermsDays) {
      const invDate = new Date(parsedInput.invoiceDate);
      dueDate = new Date(invDate.getTime() + supplier.paymentTermsDays * 24 * 60 * 60 * 1000);
    }

    const invoice = await db.supplierInvoice.create({
      data: {
        warehouseId: parsedInput.warehouseId,
        supplierId: parsedInput.supplierId,
        invoiceNo: parsedInput.invoiceNo,
        invoiceDate: parsedInput.invoiceDate,
        dueDate: dueDate || null,
        amount: new Prisma.Decimal(parsedInput.amount),
        vatAmount: new Prisma.Decimal(parsedInput.vatAmount ?? 0),
        withholdingAmount: new Prisma.Decimal(parsedInput.withholdingAmount ?? 0),
        goodsReceiptId: parsedInput.goodsReceiptId || null,
        status: SupplierInvoiceStatus.UNPAID,
        notes: parsedInput.notes || null,
        createdById: ctx.user.id,
      },
    });

    revalidatePath("/purchasing/invoices");
    return { invoice: serializeForClient(invoice) };
  });

export const recordSupplierPaymentAction = permissionAction("supplierInvoice:manage")
  .schema(supplierPaymentSchema)
  .action(async ({ parsedInput, ctx }) => {
    const invoice = await db.supplierInvoice.findUnique({
      where: { id: parsedInput.supplierInvoiceId },
      select: {
        id: true,
        warehouseId: true,
        amount: true,
        paidAmount: true,
        status: true,
      },
    });

    if (!invoice) {
      throw new ValidationError("Supplier invoice not found");
    }

    assertWarehouseAccess(ctx.user, invoice.warehouseId);

    const remaining = invoice.amount.minus(invoice.paidAmount);
    const paymentAmount = new Prisma.Decimal(parsedInput.amount);

    if (paymentAmount.greaterThan(remaining)) {
      throw new ValidationError(
        `Payment amount (${paymentAmount.toFixed(2)} ETB) cannot exceed the remaining balance of ${remaining.toFixed(2)} ETB`
      );
    }

    const result = await db.$transaction(async (tx) => {
      const payment = await tx.supplierPayment.create({
        data: {
          supplierInvoiceId: invoice.id,
          amount: paymentAmount,
          withholdingAmount: new Prisma.Decimal(parsedInput.withholdingAmount ?? 0),
          method: parsedInput.method as PaymentMethod,
          bankAccountId: parsedInput.bankAccountId || null,
          reference: parsedInput.reference || null,
          paidAt: parsedInput.paidAt,
          notes: parsedInput.notes || null,
          createdById: ctx.user.id,
        },
      });

      const newPaidAmount = invoice.paidAmount.plus(paymentAmount);
      const newStatus = newPaidAmount.greaterThanOrEqualTo(invoice.amount)
        ? SupplierInvoiceStatus.PAID
        : SupplierInvoiceStatus.PARTIALLY_PAID;

      const updatedInvoice = await tx.supplierInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          status: newStatus,
        },
      });

      return {
        payment: serializeForClient(payment),
        invoice: serializeForClient(updatedInvoice),
      };
    });

    revalidatePath(`/purchasing/invoices/${invoice.id}`);
    revalidatePath("/purchasing/invoices");
    return result;
  });
