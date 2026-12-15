"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PaymentMethod, Prisma, Role, SaleChannel } from "@prisma/client";
import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import {
  assertWarehouseAccess,
  ForbiddenError,
  requirePermission,
  ValidationError,
} from "@/lib/rbac/guards";
import { getNextSequenceNumber } from "@/lib/sequences";
import {
  getAddisAbabaDateOnly,
  getAddisAbabaTodayDateOnly,
  getAddisAbabaTodayRange,
} from "@/lib/calendar/date-utils";
import { notifyOrderCustomer } from "@/lib/email/order-emails";
import { allocateFefoForLocation } from "@/server/services/fefo.service";
import { applyStockMovement } from "@/server/services/stock.service";
import { createSale, voidSale } from "@/server/services/sale.service";
import {
  countStockReturnSchema,
  createInventoryStockReturnSchema,
  createStockIssueSchema,
  createStockRequestSchema,
  reloadStockIssueSchema,
} from "@/features/field-workflow/schemas";
import {
  completeStockReturn,
  findOrCreateDestBatch,
} from "@/features/field-workflow/return-completion";

// ---------------------------------------------------------------------------
// Stock Requests (Field Sales -> Warehouse)
// ---------------------------------------------------------------------------
export const createStockRequestAction = permissionAction("request:create")
  .schema(createStockRequestSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role !== Role.SALES) {
      throw new ForbiddenError("Only sales reps can request stock");
    }
    const van = await db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: ctx.user.id, isActive: true },
      select: { id: true, code: true },
    });
    if (!van)
      throw new ValidationError("No active van assigned to your account");

    const productIds = [
      ...new Set(parsedInput.items.map((item) => item.productId)),
    ];
    const productUnitIds = [
      ...new Set(parsedInput.items.map((item) => item.productUnitId)),
    ];
    const [products, productUnits] = await Promise.all([
      db.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        select: { id: true },
      }),
      db.productUnit.findMany({
        where: { id: { in: productUnitIds } },
        select: { id: true, productId: true, factor: true },
      }),
    ]);
    if (products.length !== productIds.length) {
      throw new ValidationError("All requested products must be active");
    }
    const unitsById = new Map(productUnits.map((unit) => [unit.id, unit]));
    for (const item of parsedInput.items) {
      const unit = unitsById.get(item.productUnitId);
      if (!unit || unit.productId !== item.productId || unit.factor < 1) {
        throw new ValidationError("Selected unit does not belong to product");
      }
      if (!Number.isSafeInteger(item.quantity * unit.factor)) {
        throw new ValidationError("Requested quantity is too large");
      }
    }

    const request = await db.$transaction(async (tx) => {
      const number = await getNextSequenceNumber(tx, {
        warehouseId: van.id,
        branchCode: van.code,
        docType: "REQ",
      });

      return tx.stockRequest.create({
        data: {
          number,
          salesUserId: ctx.user.id,
          notes: parsedInput.notes || null,
          items: {
            create: parsedInput.items.map((i) => ({
              productId: i.productId,
              productUnitId: i.productUnitId,
              quantity: i.quantity,
            })),
          },
        },
        select: { id: true, number: true },
      });
    });

    revalidatePath("/inventory/requests");
    revalidatePath("/inventory/issues");
    revalidatePath("/inventory/van-stock");
    return { success: true, id: request.id, number: request.number };
  });

export const rejectStockRequestAction = permissionAction("request:manage")
  .schema(
    z.object({ requestId: z.string().min(1), notes: z.string().optional() })
  )
  .action(async ({ parsedInput }) => {
    const req = await db.stockRequest.findUnique({
      where: { id: parsedInput.requestId },
      select: { id: true, status: true },
    });
    if (!req) throw new ValidationError("Stock request not found");
    if (req.status !== "PENDING") {
      throw new ValidationError("Only pending requests can be rejected");
    }

    const updated = await db.stockRequest.updateMany({
      where: { id: req.id, status: "PENDING" },
      data: {
        status: "REJECTED",
        notes: parsedInput.notes || undefined,
      },
    });
    if (updated.count !== 1) {
      throw new ValidationError("Only pending requests can be rejected");
    }

    revalidatePath("/inventory/requests");
    revalidatePath("/inventory/issues");
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Stock Issues (Warehouse -> Van)
// ---------------------------------------------------------------------------
export const createStockIssueAction = permissionAction("issue:create")
  .schema(createStockIssueSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (parsedInput.requestId) {
      requirePermission(ctx.user, "request:manage");
    }
    const [sourceWh, vanWh, salesRep] = await Promise.all([
      db.warehouse.findFirst({
        where: {
          id: parsedInput.warehouseId,
          kind: "WAREHOUSE",
          isActive: true,
        },
        select: { id: true, code: true },
      }),
      db.warehouse.findFirst({
        where: {
          kind: "VAN",
          ownerUserId: parsedInput.salesUserId,
          isActive: true,
        },
        select: { id: true, code: true },
      }),
      db.user.findFirst({
        where: {
          id: parsedInput.salesUserId,
          role: "SALES",
          isActive: true,
        },
        select: { id: true },
      }),
    ]);

    if (!sourceWh)
      throw new ValidationError("Active source warehouse is required");
    if (!vanWh || !salesRep) {
      throw new ValidationError(
        "Selected sales representative has no active van"
      );
    }
    await assertWarehouseAccess(ctx.user, sourceWh.id);

    const productIds = [
      ...new Set(parsedInput.items.map((item) => item.productId)),
    ];
    const activeProducts = await db.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      select: { id: true },
    });
    if (activeProducts.length !== productIds.length) {
      throw new ValidationError("All issued products must be active");
    }

    const issue = await db.$transaction(async (tx) => {
      const { start, end } = getAddisAbabaTodayRange();
      const existingTodayIssue = await tx.stockIssue.findFirst({
        where: {
          salesUserId: parsedInput.salesUserId,
          status: { not: "CANCELLED" },
          createdAt: { gte: start, lt: end },
          ...(parsedInput.issueId ? { id: { not: parsedInput.issueId } } : {}),
        },
        select: { id: true, number: true },
      });
      if (existingTodayIssue) {
        throw new ValidationError(
          `Sales rep already has an issue (${existingTodayIssue.number}) for today. Please reload that issue instead.`
        );
      }

      if (parsedInput.requestId) {
        const request = await tx.stockRequest.findUnique({
          where: { id: parsedInput.requestId },
          select: {
            id: true,
            salesUserId: true,
            status: true,
            items: {
              select: {
                productId: true,
                productUnitId: true,
                quantity: true,
              },
            },
          },
        });
        if (!request || request.status !== "PENDING") {
          throw new ValidationError("Stock request is no longer pending");
        }
        if (request.salesUserId !== parsedInput.salesUserId) {
          throw new ValidationError(
            "The issue sales representative must match the request"
          );
        }
        const requestedItems = new Map(
          request.items.map((item) => [
            `${item.productId}:${item.productUnitId}`,
            item.quantity,
          ])
        );
        const issueItems = new Map(
          parsedInput.items.map((item) => [
            `${item.productId}:${item.productUnitId}`,
            item.quantity,
          ])
        );
        if (
          issueItems.size !== parsedInput.items.length ||
          requestedItems.size !== issueItems.size ||
          [...requestedItems].some(
            ([key, quantity]) => issueItems.get(key) !== quantity
          )
        ) {
          throw new ValidationError(
            "Issued products and quantities must match the stock request"
          );
        }
      }

      const selectedUnits = await tx.productUnit.findMany({
        where: {
          id: { in: parsedInput.items.map((item) => item.productUnitId) },
        },
        select: { id: true, productId: true, factor: true, defaultPrice: true },
      });
      const unitsById = new Map(selectedUnits.map((unit) => [unit.id, unit]));

      if (parsedInput.isDraft) {
        const draftItems = parsedInput.items.map((item) => {
          const unit = unitsById.get(item.productUnitId);
          if (!unit || unit.productId !== item.productId || unit.factor < 1) {
            throw new ValidationError("Selected unit does not belong to product");
          }
          const baseQuantity = item.quantity * unit.factor;
          const unitPriceValue =
            item.unitPrice !== undefined
              ? item.unitPrice / unit.factor
              : Number(unit.defaultPrice) / unit.factor;
          return {
            productId: item.productId,
            productUnitId: unit.id,
            batchId: null,
            quantity: baseQuantity,
            unitCost: new Prisma.Decimal(0),
            unitPrice: new Prisma.Decimal(unitPriceValue.toFixed(4)),
            reloadNumber: 0,
            isDraft: true,
            remark: item.remark || null,
          };
        });

        if (parsedInput.issueId) {
          const existingDraft = await tx.stockIssue.findUnique({
            where: { id: parsedInput.issueId },
            select: { id: true, number: true, status: true },
          });
          if (!existingDraft || existingDraft.status !== "DRAFT") {
            throw new ValidationError("Only draft issues can be updated");
          }
          await tx.stockIssueItem.deleteMany({
            where: { issueId: existingDraft.id },
          });
          await tx.stockIssue.update({
            where: { id: existingDraft.id },
            data: {
              warehouseId: sourceWh.id,
              vanWarehouseId: vanWh.id,
              salesUserId: parsedInput.salesUserId,
              notes: parsedInput.notes || null,
              items: { create: draftItems },
            },
          });
          return { id: existingDraft.id, number: existingDraft.number };
        }

        const draftNumber = await getNextSequenceNumber(tx, {
          warehouseId: sourceWh.id,
          branchCode: sourceWh.code,
          docType: "ISS",
        });

        return tx.stockIssue.create({
          data: {
            number: draftNumber,
            warehouseId: sourceWh.id,
            vanWarehouseId: vanWh.id,
            salesUserId: parsedInput.salesUserId,
            status: "DRAFT",
            createdById: ctx.user.id,
            approvedById: ctx.user.id,
            approvedAt: new Date(),
            notes: parsedInput.notes || null,
            items: { create: draftItems },
          },
          select: { id: true, number: true },
        });
      }

      const existingDraftForFinalize = parsedInput.issueId
        ? await tx.stockIssue.findUnique({
            where: { id: parsedInput.issueId },
            select: { id: true, number: true, status: true },
          })
        : null;
      if (parsedInput.issueId && (!existingDraftForFinalize || existingDraftForFinalize.status !== "DRAFT")) {
        throw new ValidationError("Only draft issues can be finalized");
      }

      const number =
        existingDraftForFinalize?.number ??
        (await getNextSequenceNumber(tx, {
          warehouseId: sourceWh.id,
          branchCode: sourceWh.code,
          docType: "ISS",
        }));

      const issueItems: Array<{
        productId: string;
        productUnitId: string;
        batchId: string;
        quantity: number;
        unitCost: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        reloadNumber: number;
        isDraft: boolean;
        remark: string | null;
      }> = [];

      for (const item of parsedInput.items) {
        const unit = unitsById.get(item.productUnitId);
        if (!unit || unit.productId !== item.productId || unit.factor < 1) {
          throw new ValidationError("Selected unit does not belong to product");
        }
        const baseQuantity = item.quantity * unit.factor;
        if (!Number.isSafeInteger(baseQuantity)) {
          throw new ValidationError("Issued quantity is too large");
        }
        const unitPriceValue =
          item.unitPrice !== undefined
            ? item.unitPrice / unit.factor
            : Number(unit.defaultPrice) / unit.factor;

        const allocations = await allocateFefoForLocation(tx, {
          warehouseId: sourceWh.id,
          productId: item.productId,
          baseQuantity,
        });

        for (const alloc of allocations) {
          issueItems.push({
            productId: item.productId,
            productUnitId: unit.id,
            batchId: alloc.batchId,
            quantity: alloc.quantity,
            unitCost: new Prisma.Decimal(alloc.unitCost),
            unitPrice: new Prisma.Decimal(unitPriceValue.toFixed(4)),
            reloadNumber: 0,
            isDraft: false,
            remark: item.remark || null,
          });
        }
      }

      const created = existingDraftForFinalize
        ? await (async () => {
            await tx.stockIssueItem.deleteMany({
              where: { issueId: existingDraftForFinalize.id },
            });
            return tx.stockIssue.update({
              where: { id: existingDraftForFinalize.id },
              data: {
                warehouseId: sourceWh.id,
                vanWarehouseId: vanWh.id,
                salesUserId: parsedInput.salesUserId,
                status: "PENDING_APPROVAL",
                approvedById: ctx.user.id,
                approvedAt: new Date(),
                notes: parsedInput.notes || null,
                items: { create: issueItems },
              },
              select: { id: true, number: true },
            });
          })()
        : await tx.stockIssue.create({
            data: {
              number,
              warehouseId: sourceWh.id,
              vanWarehouseId: vanWh.id,
              salesUserId: parsedInput.salesUserId,
              status: "PENDING_APPROVAL",
              createdById: ctx.user.id,
              approvedById: ctx.user.id,
              approvedAt: new Date(),
              notes: parsedInput.notes || null,
              items: { create: issueItems },
            },
            select: { id: true, number: true },
          });

      if (parsedInput.requestId && !parsedInput.isDraft) {
        const updatedRequest = await tx.stockRequest.updateMany({
          where: { id: parsedInput.requestId, status: "PENDING" },
          data: { status: "CONVERTED", issueId: created.id },
        });
        if (updatedRequest.count !== 1) {
          throw new ValidationError("Stock request is no longer pending");
        }
      }

      return created;
    });

    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${issue.id}`);
    revalidatePath("/inventory/requests");
    revalidatePath("/inventory/van-stock");
    return {
      success: true,
      id: issue.id,
      number: issue.number,
      isDraft: Boolean(parsedInput.isDraft),
    };
  });

export const reloadStockIssueAction = permissionAction("issue:create")
  .schema(reloadStockIssueSchema)
  .action(async ({ parsedInput, ctx }) => {
    const issue = await db.stockIssue.findUnique({
      where: { id: parsedInput.issueId },
      include: {
        items: {
          select: {
            id: true,
            reloadNumber: true,
            isDraft: true,
          },
        },
      },
    });
    if (!issue) throw new ValidationError("Stock issue not found");
    if (issue.status === "DRAFT" || issue.status === "CANCELLED") {
      throw new ValidationError(
        "Only finalized stock issues can be reloaded"
      );
    }
    if (
      getAddisAbabaDateOnly(issue.createdAt) !== getAddisAbabaTodayDateOnly()
    ) {
      throw new ValidationError(
        "Reload is only allowed for today's stock issues"
      );
    }
    await assertWarehouseAccess(ctx.user, issue.warehouseId);

    const maxCompletedReload = issue.items
      .filter((i) => !i.isDraft)
      .reduce((max, i) => Math.max(max, i.reloadNumber), 0);
    const nextReloadNumber = maxCompletedReload + 1;

    await db.$transaction(async (tx) => {
      const selectedUnits = await tx.productUnit.findMany({
        where: {
          id: { in: parsedInput.items.map((item) => item.productUnitId) },
        },
        select: { id: true, productId: true, factor: true, defaultPrice: true },
      });
      const unitsById = new Map(selectedUnits.map((unit) => [unit.id, unit]));

      // Remove any prior draft reload rows before saving new draft or confirming
      await tx.stockIssueItem.deleteMany({
        where: { issueId: issue.id, isDraft: true },
      });

      if (parsedInput.isDraft) {
        const draftReloadItems = parsedInput.items.map((item) => {
          const unit = unitsById.get(item.productUnitId);
          if (!unit || unit.productId !== item.productId || unit.factor < 1) {
            throw new ValidationError("Selected unit does not belong to product");
          }
          const baseQuantity = item.quantity * unit.factor;
          const unitPriceValue =
            item.unitPrice !== undefined
              ? item.unitPrice / unit.factor
              : Number(unit.defaultPrice) / unit.factor;
          return {
            issueId: issue.id,
            productId: item.productId,
            productUnitId: unit.id,
            batchId: null,
            quantity: baseQuantity,
            unitCost: new Prisma.Decimal(0),
            unitPrice: new Prisma.Decimal(unitPriceValue.toFixed(4)),
            reloadNumber: nextReloadNumber,
            isDraft: true,
            remark: item.remark || null,
          };
        });

        await tx.stockIssueItem.createMany({ data: draftReloadItems });
        return;
      }

      const reloadItemsToCreate: Array<{
        issueId: string;
        productId: string;
        productUnitId: string;
        batchId: string;
        quantity: number;
        unitCost: Prisma.Decimal;
        unitPrice: Prisma.Decimal;
        reloadNumber: number;
        isDraft: boolean;
        remark: string | null;
      }> = [];

      for (const item of parsedInput.items) {
        const unit = unitsById.get(item.productUnitId);
        if (!unit || unit.productId !== item.productId || unit.factor < 1) {
          throw new ValidationError("Selected unit does not belong to product");
        }
        const baseQuantity = item.quantity * unit.factor;
        if (!Number.isSafeInteger(baseQuantity)) {
          throw new ValidationError("Reload quantity is too large");
        }
        const unitPriceValue =
          item.unitPrice !== undefined
            ? item.unitPrice / unit.factor
            : Number(unit.defaultPrice) / unit.factor;

        const allocations = await allocateFefoForLocation(tx, {
          warehouseId: issue.warehouseId,
          productId: item.productId,
          baseQuantity,
        });

        for (const alloc of allocations) {
          reloadItemsToCreate.push({
            issueId: issue.id,
            productId: item.productId,
            productUnitId: unit.id,
            batchId: alloc.batchId,
            quantity: alloc.quantity,
            unitCost: new Prisma.Decimal(alloc.unitCost),
            unitPrice: new Prisma.Decimal(unitPriceValue.toFixed(4)),
            reloadNumber: nextReloadNumber,
            isDraft: false,
            remark: item.remark || null,
          });
        }
      }

      await tx.stockIssueItem.createMany({ data: reloadItemsToCreate });
      await tx.stockIssue.update({
        where: { id: issue.id },
        data: { status: "PENDING_APPROVAL" },
      });
    });

    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${issue.id}`);
    revalidatePath("/inventory/van-stock");
    return {
      success: true,
      id: issue.id,
      reloadNumber: nextReloadNumber,
      isDraft: Boolean(parsedInput.isDraft),
    };
  });

const confirmIssueReceiptSchema = z.object({
  issueId: z.string().min(1),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        receivedQty: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export const confirmStockIssueReceiptAction = permissionAction(
  "issue:confirmReceipt"
)
  .schema(confirmIssueReceiptSchema)
  .action(async ({ parsedInput, ctx }) => {
    const issue = await db.stockIssue.findUnique({
      where: { id: parsedInput.issueId },
      include: {
        vanWarehouse: { select: { id: true, code: true } },
        items: {
          include: {
            batch: true,
          },
        },
      },
    });
    if (!issue) throw new ValidationError("Stock issue not found");
    if (issue.status !== "PENDING_APPROVAL") {
      throw new ValidationError("Issue handover already processed");
    }
    if (issue.salesUserId !== ctx.user.id) {
      throw new ValidationError(
        "Only the assigned sales rep can confirm handover"
      );
    }

    const qtyMap = new Map(
      parsedInput.items.map((i) => [i.itemId, i.receivedQty])
    );

    const dispatchedOrderIds = await db.$transaction(async (tx) => {
      let hasDiscrepancy = false;
      const receivedReloadNumbers = new Set<number>();

      for (const item of issue.items) {
        if (item.isDraft || item.receivedQty !== null || !item.batch) continue;
        receivedReloadNumbers.add(item.reloadNumber);
        const receivedQty = qtyMap.get(item.id) ?? item.quantity;
        await tx.stockIssueItem.update({
          where: { id: item.id },
          data: { receivedQty },
        });

        if (receivedQty > 0) {
          await applyStockMovement(tx, {
            warehouseId: issue.warehouseId,
            productId: item.productId,
            batchId: item.batch.id,
            type: "ISSUE_OUT",
            quantityDelta: -receivedQty,
            unitCost: item.unitCost,
            refType: "STOCK_ISSUE",
            refId:
              item.reloadNumber > 0
                ? `${issue.number}-R${item.reloadNumber}`
                : issue.number,
            createdById: ctx.user.id,
          });
          const vanBatch = await findOrCreateDestBatch(
            tx,
            issue.vanWarehouseId,
            item.batch
          );
          await applyStockMovement(tx, {
            warehouseId: issue.vanWarehouseId,
            productId: item.productId,
            batchId: vanBatch.id,
            type: "ISSUE_IN",
            quantityDelta: receivedQty,
            unitCost: item.unitCost,
            refType: "STOCK_ISSUE",
            refId: issue.id,
            createdById: ctx.user.id,
          });
        }

        const diff = receivedQty - item.quantity;
        if (diff !== 0) {
          hasDiscrepancy = true;
          await tx.discrepancyRecord.create({
            data: {
              type: diff < 0 ? "ISSUE_SHORTAGE" : "ISSUE_OVERAGE",
              salesUserId: issue.salesUserId,
              refType: "STOCK_ISSUE",
              refId: issue.id,
              productId: item.productId,
              quantity: Math.abs(diff),
              note: `Issued ${item.quantity}, received ${receivedQty} on ${issue.number}`,
              recordedById: ctx.user.id,
            },
          });
        }
      }

      await tx.stockIssue.update({
        where: { id: issue.id },
        data: {
          status: hasDiscrepancy ? "DISCREPANCY" : "RECEIVED",
          receivedById: ctx.user.id,
          receivedAt: new Date(),
        },
      });

      const pendingOrders = await tx.salesOrder.findMany({
        where: {
          stockIssueId: issue.id,
          status: "PENDING_DISPATCH",
        },
        include: {
          sale: { select: { id: true } },
          items: {
            include: {
              productUnit: { select: { id: true, factor: true } },
            },
          },
        },
      });

      const newlyDispatchedOrderIds: string[] = [];
      for (const order of pendingOrders) {
        if (
          order.stockIssueReloadNumber !== null &&
          !receivedReloadNumbers.has(order.stockIssueReloadNumber)
        ) {
          continue;
        }
        if (order.sale) continue;

        const saleItemsData: Prisma.SaleItemCreateWithoutSaleInput[] = [];
        for (const orderItem of order.items) {
          const qty = orderItem.confirmedQuantity ?? orderItem.quantity;
          if (qty <= 0) continue;

          const baseQty = qty * orderItem.productUnit.factor;
          const allocations = await allocateFefoForLocation(tx, {
            warehouseId: issue.vanWarehouseId,
            productId: orderItem.productId,
            baseQuantity: baseQty,
          });

          for (let idx = 0; idx < allocations.length; idx++) {
            const alloc = allocations[idx];
            const ratio = alloc.quantity / baseQty;
            const allocLineTotal = new Prisma.Decimal(orderItem.lineTotal)
              .mul(ratio)
              .toDecimalPlaces(2);
            const allocVat = new Prisma.Decimal(orderItem.vatAmount)
              .mul(ratio)
              .toDecimalPlaces(2);

            saleItemsData.push({
              product: { connect: { id: orderItem.productId } },
              productUnit: { connect: { id: orderItem.productUnitId } },
              batch: { connect: { id: alloc.batchId } },
              quantity: idx === 0 ? qty : 0,
              baseQuantity: alloc.quantity,
              unitPrice: orderItem.unitPrice,
              unitCostSnapshot: alloc.unitCost,
              vatAmount: allocVat,
              lineTotal: allocLineTotal,
            });
          }
        }

        const saleNumber = await getNextSequenceNumber(tx, {
          warehouseId: issue.vanWarehouseId,
          branchCode: issue.vanWarehouse.code,
          docType: "INV",
        });

        const isBankVerified =
          order.paymentMethod === "BANK_TRANSFER" &&
          order.paymentVerification === "VERIFIED";

        const createdSale = await tx.sale.create({
          data: {
            number: saleNumber,
            channel: "ONLINE",
            status: "PENDING",
            warehouseId: issue.vanWarehouseId,
            customerId: order.customerId,
            salesOrderId: order.id,
            soldById: issue.salesUserId,
            subtotal: order.subtotal,
            vatAmount: order.vatAmount,
            deliveryFee: order.deliveryFee,
            total: order.total,
            paymentMethod: order.paymentMethod,
            amountPaid: isBankVerified ? order.total : new Prisma.Decimal(0),
            amountDue: isBankVerified ? new Prisma.Decimal(0) : order.total,
            verification: order.paymentVerification,
            proofUrl: order.paymentProofUrl,
            idempotencyKey: `ORDER-${order.id}`,
            items: { create: saleItemsData },
          },
          select: { id: true },
        });

        await tx.salesOrder.update({
          where: { id: order.id },
          data: {
            status: "DISPATCHED",
            dispatchedAt: new Date(),
            saleId: createdSale.id,
          },
        });

        newlyDispatchedOrderIds.push(order.id);
      }

      return newlyDispatchedOrderIds;
    });

    for (const orderId of dispatchedOrderIds) {
      await notifyOrderCustomer(orderId, "DISPATCHED");
      revalidatePath(`/orders/${orderId}`);
      revalidatePath(`/account/orders/${orderId}`);
    }
    if (dispatchedOrderIds.length > 0) {
      revalidatePath("/orders");
      revalidatePath("/sales");
    }

    revalidatePath("/inventory");
    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${issue.id}`);
    revalidatePath("/inventory/van-stock");
    return { success: true };
  });

const resolveDiscrepancySchema = z.object({
  issueId: z.string().min(1),
  resolution: z.enum(["RETURNED_TO_WAREHOUSE", "WRITTEN_OFF", "ACCEPTED"]),
  note: z.string().trim().min(2),
});

export const resolveStockIssueDiscrepancyAction = permissionAction(
  "issue:resolve"
)
  .schema(resolveDiscrepancySchema)
  .action(async ({ parsedInput, ctx }) => {
    const issue = await db.stockIssue.findUnique({
      where: { id: parsedInput.issueId },
      include: { items: { include: { batch: true } } },
    });
    if (!issue) throw new ValidationError("Stock issue not found");
    if (issue.status !== "DISCREPANCY") {
      throw new ValidationError("Only issues with discrepancy can be resolved");
    }

    await db.$transaction(async (tx) => {
      for (const item of issue.items) {
        if (item.isDraft || !item.batchId) continue;
        const received = item.receivedQty ?? item.quantity;
        const shortage = item.quantity - received;
        if (
          shortage > 0 &&
          parsedInput.resolution !== "RETURNED_TO_WAREHOUSE"
        ) {
          await applyStockMovement(tx, {
            warehouseId: issue.warehouseId,
            productId: item.productId,
            batchId: item.batchId,
            type:
              parsedInput.resolution === "WRITTEN_OFF"
                ? "WRITE_OFF_DAMAGED"
                : "ADJUSTMENT_OUT",
            quantityDelta: -shortage,
            unitCost: item.unitCost,
            refType: "ISSUE_RESOLUTION",
            refId: issue.id,
            reason: `${parsedInput.resolution} (${shortage} units): ${parsedInput.note}`,
            createdById: ctx.user.id,
          });
        }
        await tx.stockIssueItem.update({
          where: { id: item.id },
          data: { resolution: parsedInput.resolution },
        });
      }

      await tx.stockIssue.update({
        where: { id: issue.id },
        data: {
          status: "RESOLVED",
          resolvedById: ctx.user.id,
          resolvedAt: new Date(),
          resolutionNote: parsedInput.note,
        },
      });
    });

    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${issue.id}`);
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Stock Returns (Van -> Warehouse)
// ---------------------------------------------------------------------------
const createReturnSchema = z.object({
  warehouseId: z.string().min(1).optional(),
  notes: z.string().trim().optional(),
  items: z
    .array(
      z.object({
        batchId: z.string().min(1),
        declaredQty: z.coerce.number().int().min(1),
      })
    )
    .min(1),
});

export const createStockReturnAction = permissionAction("return:create")
  .schema(createReturnSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role !== Role.SALES) {
      throw new ValidationError(
        "Staff must create returns from the inventory return form"
      );
    }

    const [van, explicitWh, latestIssue] = await Promise.all([
      db.warehouse.findFirst({
        where: { kind: "VAN", ownerUserId: ctx.user.id, isActive: true },
        select: { id: true, code: true },
      }),
      parsedInput.warehouseId
        ? db.warehouse.findFirst({
            where: {
              id: parsedInput.warehouseId,
              kind: "WAREHOUSE",
              isActive: true,
            },
            select: { id: true },
          })
        : Promise.resolve(null),
      !parsedInput.warehouseId
        ? db.stockIssue.findFirst({
            where: { salesUserId: ctx.user.id },
            orderBy: { createdAt: "desc" },
            select: { warehouseId: true },
          })
        : Promise.resolve(null),
    ]);

    const destWh =
      explicitWh ??
      (latestIssue
        ? await db.warehouse.findFirst({
            where: {
              id: latestIssue.warehouseId,
              kind: "WAREHOUSE",
              isActive: true,
            },
            select: { id: true },
          })
        : null) ??
      (await db.warehouse.findFirst({
        where: { kind: "WAREHOUSE", isActive: true },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      }));

    if (!van)
      throw new ValidationError("No active van assigned to your account");
    if (!destWh)
      throw new ValidationError("Valid destination warehouse is required");

    const batchIds = parsedInput.items.map((i) => i.batchId);
    const batches = await db.stockBatch.findMany({
      where: { id: { in: batchIds }, warehouseId: van.id },
    });
    const batchMap = new Map(batches.map((b) => [b.id, b]));

    for (const item of parsedInput.items) {
      const b = batchMap.get(item.batchId);
      if (!b || b.quantityOnHand < item.declaredQty) {
        throw new ValidationError("Insufficient van stock for return");
      }
    }

    const ret = await db.$transaction(async (tx) => {
      const number = await getNextSequenceNumber(tx, {
        warehouseId: van.id,
        branchCode: van.code,
        docType: "RET",
      });

      return tx.stockReturn.create({
        data: {
          number,
          vanWarehouseId: van.id,
          warehouseId: destWh.id,
          salesUserId: ctx.user.id,
          status: "SUBMITTED",
          notes: parsedInput.notes || null,
          items: {
            create: parsedInput.items.map((i) => {
              const b = batchMap.get(i.batchId)!;
              return {
                productId: b.productId,
                batchId: b.id,
                declaredQty: i.declaredQty,
                unitCost: b.unitCost,
              };
            }),
          },
        },
        select: { id: true, number: true },
      });
    });

    revalidatePath("/inventory/returns");
    revalidatePath("/inventory/issues");
    revalidatePath("/inventory/van-stock");
    return { success: true, id: ret.id, number: ret.number };
  });

export const createInventoryStockReturnAction = permissionAction(
  "return:create"
)
  .schema(createInventoryStockReturnSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (
      ctx.user.role === Role.SALES &&
      parsedInput.salesUserId !== ctx.user.id
    ) {
      throw new ValidationError(
        "Sales representatives can only return stock from their own van"
      );
    }

    const [warehouse, van, salesRep] = await Promise.all([
      db.warehouse.findFirst({
        where: {
          id: parsedInput.warehouseId,
          kind: "WAREHOUSE",
          isActive: true,
        },
        select: { id: true },
      }),
      db.warehouse.findFirst({
        where: {
          kind: "VAN",
          ownerUserId: parsedInput.salesUserId,
          isActive: true,
        },
        select: { id: true, code: true },
      }),
      db.user.findFirst({
        where: {
          id: parsedInput.salesUserId,
          role: Role.SALES,
          isActive: true,
        },
        select: { id: true },
      }),
    ]);

    if (!warehouse) {
      throw new ValidationError("Valid destination warehouse is required");
    }
    if (!van || !salesRep) {
      throw new ValidationError(
        "Selected sales representative has no active van"
      );
    }
    await assertWarehouseAccess(ctx.user, warehouse.id);

    const productIds = [
      ...new Set(parsedInput.items.map((item) => item.productId)),
    ];
    const productUnitIds = [
      ...new Set(parsedInput.items.map((item) => item.productUnitId)),
    ];
    const [activeProducts, productUnits] = await Promise.all([
      db.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        select: { id: true },
      }),
      db.productUnit.findMany({
        where: { id: { in: productUnitIds } },
        select: { id: true, productId: true, factor: true },
      }),
    ]);
    if (activeProducts.length !== productIds.length) {
      throw new ValidationError("All returned products must be active");
    }
    const unitsById = new Map(productUnits.map((unit) => [unit.id, unit]));
    const returnItems = parsedInput.items.map((item) => {
      const unit = unitsById.get(item.productUnitId);
      if (!unit || unit.productId !== item.productId || unit.factor < 1) {
        throw new ValidationError("Selected unit does not belong to product");
      }
      const baseQuantity = item.quantity * unit.factor;
      if (!Number.isSafeInteger(baseQuantity)) {
        throw new ValidationError("Returned quantity is too large");
      }
      return { productId: item.productId, baseQuantity };
    });

    const targetStatus = parsedInput.isDraft ? "DRAFT" : "SUBMITTED";

    const stockReturn = await db.$transaction(async (tx) => {
      const created = parsedInput.returnId
        ? await (async () => {
            const existing = await tx.stockReturn.findUnique({
              where: { id: parsedInput.returnId },
              select: { id: true, number: true, status: true },
            });
            if (!existing || existing.status !== "DRAFT") {
              throw new ValidationError("Only draft returns can be updated");
            }
            await tx.stockReturnItem.deleteMany({
              where: { returnId: existing.id },
            });
            return tx.stockReturn.update({
              where: { id: existing.id },
              data: {
                vanWarehouseId: van.id,
                warehouseId: warehouse.id,
                salesUserId: salesRep.id,
                status: targetStatus,
                submittedAt: new Date(),
                notes: parsedInput.notes || null,
              },
              select: { id: true, number: true },
            });
          })()
        : await (async () => {
            const number = await getNextSequenceNumber(tx, {
              warehouseId: van.id,
              branchCode: van.code,
              docType: "RET",
            });
            return tx.stockReturn.create({
              data: {
                number,
                vanWarehouseId: van.id,
                warehouseId: warehouse.id,
                salesUserId: salesRep.id,
                status: targetStatus,
                notes: parsedInput.notes || null,
              },
              select: { id: true, number: true },
            });
          })();

      for (const item of returnItems) {
        const allocations = await allocateFefoForLocation(tx, {
          warehouseId: van.id,
          productId: item.productId,
          baseQuantity: item.baseQuantity,
          excludeNearExpiry: false,
        });

        for (const allocation of allocations) {
          await tx.stockReturnItem.create({
            data: {
              returnId: created.id,
              productId: item.productId,
              batchId: allocation.batchId,
              declaredQty: allocation.quantity,
              goodQty: 0,
              damagedQty: 0,
              expiredQty: 0,
              unitCost: allocation.unitCost,
            },
          });
        }
      }
      return created;
    });

    revalidatePath("/inventory/issues");
    revalidatePath("/inventory");
    revalidatePath("/inventory/van-stock");
    revalidatePath("/inventory/van-stock");
    revalidatePath(`/inventory/returns/${stockReturn.id}`);
    return {
      success: true,
      id: stockReturn.id,
      number: stockReturn.number,
    };
  });

export const countStockReturnAction = permissionAction("return:count")
  .schema(countStockReturnSchema)
  .action(async ({ parsedInput, ctx }) => {
    const ret = await db.stockReturn.findUnique({
      where: { id: parsedInput.returnId },
      include: {
        items: {
          include: {
            batch: {
              select: {
                productId: true,
                batchNumber: true,
                manufactureDate: true,
                expiryDate: true,
                unitCost: true,
                supplierId: true,
              },
            },
          },
        },
      },
    });
    if (!ret) throw new ValidationError("Stock return not found");
    if (ret.status !== "SUBMITTED") {
      throw new ValidationError("Return must be in SUBMITTED status to count");
    }
    await assertWarehouseAccess(ctx.user, ret.warehouseId);

    const map = new Map(parsedInput.items.map((i) => [i.itemId, i]));
    if (
      map.size !== ret.items.length ||
      ret.items.some((item) => !map.has(item.id))
    ) {
      throw new ValidationError(
        "Every return item must be counted exactly once"
      );
    }
    for (const item of ret.items) {
      const count = map.get(item.id)!;
      if (
        count.goodQty + count.damagedQty + count.expiredQty >
        item.declaredQty
      ) {
        throw new ValidationError(
          "Counted quantity cannot exceed the declared quantity"
        );
      }
    }

    await db.$transaction(async (tx) => {
      const countsMatchDeclaration = ret.items.every((item) => {
        const count = map.get(item.id)!;
        return (
          count.goodQty + count.damagedQty + count.expiredQty ===
          item.declaredQty
        );
      });

      for (const item of ret.items) {
        const c = map.get(item.id);
        if (!c) continue;
        await tx.stockReturnItem.update({
          where: { id: item.id },
          data: {
            goodQty: c.goodQty,
            damagedQty: c.damagedQty,
            expiredQty: c.expiredQty,
          },
        });
      }

      if (countsMatchDeclaration) {
        await completeStockReturn(
          tx,
          ret,
          ret.items.map((item) => {
            const count = map.get(item.id)!;
            return {
              productId: item.productId,
              batchId: item.batchId,
              declaredQty: item.declaredQty,
              goodQty: count.goodQty,
              damagedQty: count.damagedQty,
              expiredQty: count.expiredQty,
              unitCost: item.unitCost,
              batch: item.batch,
            };
          }),
          ctx.user.id
        );
      }

      await tx.stockReturn.update({
        where: { id: ret.id },
        data: {
          status: countsMatchDeclaration ? "COMPLETED" : "DISCREPANCY",
          countedById: ctx.user.id,
          countedAt: new Date(),
          ...(countsMatchDeclaration ? { completedAt: new Date() } : {}),
        },
      });
    });

    revalidatePath("/inventory/returns");
    revalidatePath("/inventory/issues");
    revalidatePath("/inventory/van-stock");
    return { success: true };
  });

export const acknowledgeStockReturnAction = permissionAction(
  "return:acknowledge"
)
  .schema(z.object({ returnId: z.string().min(1) }))
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role !== Role.SALES) {
      throw new ValidationError(
        "Only the sales rep can acknowledge this return"
      );
    }
    const ret = await db.stockReturn.findUnique({
      where: { id: parsedInput.returnId },
      include: { items: { include: { batch: true } } },
    });
    if (!ret) throw new ValidationError("Stock return not found");
    if (ret.status !== "DISCREPANCY" && ret.status !== "COUNTED") {
      throw new ValidationError(
        "Return must have a discrepancy count before acknowledgement"
      );
    }
    if (ret.salesUserId !== ctx.user.id) {
      throw new ValidationError(
        "Only the sales rep can acknowledge this return"
      );
    }

    await db.$transaction(async (tx) => {
      await completeStockReturn(
        tx,
        ret,
        ret.items.map((item) => ({
          productId: item.productId,
          batchId: item.batchId,
          declaredQty: item.declaredQty,
          goodQty: item.goodQty ?? 0,
          damagedQty: item.damagedQty ?? 0,
          expiredQty: item.expiredQty ?? 0,
          unitCost: item.unitCost,
          batch: item.batch,
        })),
        ctx.user.id
      );

      await tx.stockReturn.update({
        where: { id: ret.id },
        data: {
          status: "COMPLETED",
          acknowledgedAt: new Date(),
          completedAt: new Date(),
        },
      });
    });

    revalidatePath("/inventory/returns");
    revalidatePath("/inventory/issues");
    revalidatePath("/inventory/van-stock");
    revalidatePath("/inventory/van-stock");
    return { success: true };
  });


// ---------------------------------------------------------------------------
// Back-Office / Direct Sales
// ---------------------------------------------------------------------------
const createOfficeSaleSchema = z
  .object({
    warehouseId: z.string().min(1),
    customerId: z.string().min(1),
    paymentMethod: z.nativeEnum(PaymentMethod),
    amountPaid: z.coerce.number().min(0).optional(),
    bankAccountId: z.string().min(1).optional(),
    reference: z.string().trim().optional(),
    proofUrl: z.string().optional(),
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
  });

export const createOfficeSaleAction = permissionAction("sale:create")
  .schema(createOfficeSaleSchema)
  .action(async ({ parsedInput, ctx }) => {
    if (ctx.user.role === Role.SALES) {
      throw new ForbiddenError("Sales representatives must record field sales from their assigned van.");
    }

    const sale = await db.$transaction(async (tx) => {
      return createSale(tx, {
        warehouseId: parsedInput.warehouseId,
        customerId: parsedInput.customerId,
        channel: SaleChannel.OFFICE,
        soldById: ctx.user.id,
        paymentMethod: parsedInput.paymentMethod,
        amountPaid: parsedInput.amountPaid,
        bankAccountId: parsedInput.bankAccountId,
        reference: parsedInput.reference,
        proofUrl: parsedInput.proofUrl,
        notes: parsedInput.notes,
        idempotencyKey: parsedInput.idempotencyKey,
        items: parsedInput.items,
      });
    });

    revalidatePath("/sales");
    revalidatePath("/customers");
    revalidatePath("/inventory");
    return { success: true, id: sale.id, number: sale.number };
  });

export const voidOfficeSaleAction = permissionAction("sale:void")
  .schema(
    z.object({ saleId: z.string().min(1), reason: z.string().trim().min(3) })
  )
  .action(async ({ parsedInput, ctx }) => {
    await db.$transaction(async (tx) => {
      await voidSale(tx, {
        saleId: parsedInput.saleId,
        reason: parsedInput.reason,
        voidedById: ctx.user.id,
      });
    });

    revalidatePath("/sales");
    revalidatePath("/customers");
    revalidatePath("/inventory");
    return { success: true };
  });

export const updateFiscalReceiptNumberAction = permissionAction("sale:readOwn")
  .schema(
    z.object({
      saleId: z.string().min(1),
      fiscalReceiptNumber: z.string().trim().max(80),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const sale = await db.sale.findUnique({
      where: { id: parsedInput.saleId },
      select: { id: true, soldById: true },
    });
    if (!sale) throw new ValidationError("Sale not found");
    if (ctx.user.role === Role.SALES && sale.soldById !== ctx.user.id) {
      throw new ForbiddenError("You can only update your own sales");
    }

    await db.sale.update({
      where: { id: sale.id },
      data: { fiscalReceiptNumber: parsedInput.fiscalReceiptNumber || null },
    });

    revalidatePath(`/sales/${sale.id}`);
    revalidatePath("/sales");
    return { success: true };
  });
