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
import { allocateFefoForLocation } from "@/server/services/fefo.service";
import { applyStockMovement } from "@/server/services/stock.service";
import { createSale, voidSale } from "@/server/services/sale.service";
import {
  countStockReturnSchema,
  createInventoryStockReturnSchema,
  createStockIssueSchema,
  createStockRequestSchema,
} from "@/features/field-workflow/schemas";

async function findOrCreateDestBatch(
  tx: Prisma.TransactionClient,
  destWarehouseId: string,
  sourceBatch: {
    productId: string;
    batchNumber: string;
    manufactureDate: Date | null;
    expiryDate: Date;
    unitCost: Prisma.Decimal;
    supplierId: string | null;
  }
) {
  const existing = await tx.stockBatch.findUnique({
    where: {
      warehouseId_productId_batchNumber_expiryDate: {
        warehouseId: destWarehouseId,
        productId: sourceBatch.productId,
        batchNumber: sourceBatch.batchNumber,
        expiryDate: sourceBatch.expiryDate,
      },
    },
    select: { id: true },
  });
  if (existing) return existing;

  return tx.stockBatch.create({
    data: {
      warehouseId: destWarehouseId,
      productId: sourceBatch.productId,
      batchNumber: sourceBatch.batchNumber,
      manufactureDate: sourceBatch.manufactureDate,
      expiryDate: sourceBatch.expiryDate,
      quantityOnHand: 0,
      unitCost: sourceBatch.unitCost,
      supplierId: sourceBatch.supplierId,
    },
    select: { id: true },
  });
}

interface ReturnCompletionItem {
  productId: string;
  batchId: string;
  declaredQty: number;
  goodQty: number;
  damagedQty: number;
  expiredQty: number;
  unitCost: Prisma.Decimal;
  batch: {
    productId: string;
    batchNumber: string;
    manufactureDate: Date | null;
    expiryDate: Date;
    unitCost: Prisma.Decimal;
    supplierId: string | null;
  };
}

async function completeStockReturn(
  tx: Prisma.TransactionClient,
  ret: {
    id: string;
    number: string;
    vanWarehouseId: string;
    warehouseId: string;
    salesUserId: string;
  },
  items: ReturnCompletionItem[],
  createdById: string
) {
  for (const item of items) {
    const totalCounted = item.goodQty + item.damagedQty + item.expiredQty;

    if (totalCounted > 0) {
      await applyStockMovement(tx, {
        warehouseId: ret.vanWarehouseId,
        productId: item.productId,
        batchId: item.batchId,
        type: "RETURN_OUT",
        quantityDelta: -totalCounted,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
    }

    if (item.goodQty > 0) {
      const destinationBatch = await findOrCreateDestBatch(
        tx,
        ret.warehouseId,
        item.batch
      );
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: "RETURN_IN",
        quantityDelta: item.goodQty,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
    }

    for (const [quantity, movementType, reason] of [
      [item.damagedQty, "WRITE_OFF_DAMAGED", "Damaged stock returned"],
      [item.expiredQty, "WRITE_OFF_EXPIRED", "Expired stock returned"],
    ] as const) {
      if (quantity <= 0) continue;
      const destinationBatch = await findOrCreateDestBatch(
        tx,
        ret.warehouseId,
        item.batch
      );
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: "RETURN_IN",
        quantityDelta: quantity,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        createdById,
      });
      await applyStockMovement(tx, {
        warehouseId: ret.warehouseId,
        productId: item.productId,
        batchId: destinationBatch.id,
        type: movementType,
        quantityDelta: -quantity,
        unitCost: item.unitCost,
        refType: "STOCK_RETURN",
        refId: ret.id,
        reason,
        createdById,
      });
    }

    if (totalCounted < item.declaredQty) {
      await tx.discrepancyRecord.create({
        data: {
          type: "RETURN_SHORT",
          salesUserId: ret.salesUserId,
          refType: "STOCK_RETURN",
          refId: ret.id,
          productId: item.productId,
          quantity: item.declaredQty - totalCounted,
          note: `Declared ${item.declaredQty}, counted ${totalCounted} on ${ret.number}`,
          recordedById: createdById,
        },
      });
    }
  }
}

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

      const number = await getNextSequenceNumber(tx, {
        warehouseId: sourceWh.id,
        branchCode: sourceWh.code,
        docType: "ISS",
      });

      const issueItems: Array<{
        productId: string;
        batchId: string;
        quantity: number;
        unitCost: Prisma.Decimal;
      }> = [];

      const selectedUnits = await tx.productUnit.findMany({
        where: {
          id: { in: parsedInput.items.map((item) => item.productUnitId) },
        },
        select: { id: true, productId: true, factor: true },
      });
      const unitsById = new Map(selectedUnits.map((unit) => [unit.id, unit]));

      for (const item of parsedInput.items) {
        const unit = unitsById.get(item.productUnitId);
        if (!unit || unit.productId !== item.productId || unit.factor < 1) {
          throw new ValidationError("Selected unit does not belong to product");
        }
        const baseQuantity = item.quantity * unit.factor;
        if (!Number.isSafeInteger(baseQuantity)) {
          throw new ValidationError("Issued quantity is too large");
        }
        const allocations = await allocateFefoForLocation(tx, {
          warehouseId: sourceWh.id,
          productId: item.productId,
          baseQuantity,
        });

        for (const alloc of allocations) {
          await applyStockMovement(tx, {
            warehouseId: sourceWh.id,
            productId: item.productId,
            batchId: alloc.batchId,
            type: "ISSUE_OUT",
            quantityDelta: -alloc.quantity,
            unitCost: alloc.unitCost,
            refType: "STOCK_ISSUE",
            refId: number,
            createdById: ctx.user.id,
          });
          issueItems.push({
            productId: item.productId,
            batchId: alloc.batchId,
            quantity: alloc.quantity,
            unitCost: new Prisma.Decimal(alloc.unitCost),
          });
        }
      }

      const created = await tx.stockIssue.create({
        data: {
          number,
          warehouseId: sourceWh.id,
          vanWarehouseId: vanWh.id,
          salesUserId: parsedInput.salesUserId,
          status: "PENDING_RECEIPT",
          createdById: ctx.user.id,
          approvedById: ctx.user.id,
          approvedAt: new Date(),
          notes: parsedInput.notes || null,
          items: { create: issueItems },
        },
        select: { id: true, number: true },
      });

      if (parsedInput.requestId) {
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
    revalidatePath("/inventory/requests");
    revalidatePath("/inventory/van-stock");
    return { success: true, id: issue.id, number: issue.number };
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
        items: {
          include: {
            batch: true,
          },
        },
      },
    });
    if (!issue) throw new ValidationError("Stock issue not found");
    if (issue.status !== "PENDING_RECEIPT") {
      throw new ValidationError("Issue receipt already processed");
    }
    if (issue.salesUserId !== ctx.user.id) {
      throw new ValidationError(
        "Only the assigned sales rep can confirm receipt"
      );
    }

    const qtyMap = new Map(
      parsedInput.items.map((i) => [i.itemId, i.receivedQty])
    );

    await db.$transaction(async (tx) => {
      let hasDiscrepancy = false;

      for (const item of issue.items) {
        const receivedQty = qtyMap.get(item.id) ?? item.quantity;
        await tx.stockIssueItem.update({
          where: { id: item.id },
          data: { receivedQty },
        });

        if (receivedQty > 0) {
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
    });

    revalidatePath("/inventory/issues");
    revalidatePath(`/inventory/issues/${issue.id}`);
    revalidatePath("/inventory/van-stock");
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
        const received = item.receivedQty ?? item.quantity;
        const shortage = item.quantity - received;
        if (
          shortage > 0 &&
          parsedInput.resolution === "RETURNED_TO_WAREHOUSE"
        ) {
          await applyStockMovement(tx, {
            warehouseId: issue.warehouseId,
            productId: item.productId,
            batchId: item.batchId,
            type: "ADJUSTMENT_IN",
            quantityDelta: shortage,
            unitCost: item.unitCost,
            refType: "ISSUE_RESOLUTION",
            refId: issue.id,
            reason: parsedInput.note,
            createdById: ctx.user.id,
          });
        } else if (shortage > 0) {
          await tx.stockMovement.create({
            data: {
              warehouseId: issue.warehouseId,
              productId: item.productId,
              batchId: item.batchId,
              type: "WRITE_OFF_DAMAGED",
              quantityDelta: 0,
              unitCost: item.unitCost,
              refType: "ISSUE_RESOLUTION",
              refId: issue.id,
              reason: `${parsedInput.resolution} (${shortage} units): ${parsedInput.note}`,
              createdById: ctx.user.id,
            },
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
  warehouseId: z.string().min(1),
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

    const [van, destWh] = await Promise.all([
      db.warehouse.findFirst({
        where: { kind: "VAN", ownerUserId: ctx.user.id, isActive: true },
        select: { id: true, code: true },
      }),
      db.warehouse.findFirst({
        where: {
          id: parsedInput.warehouseId,
          kind: "WAREHOUSE",
          isActive: true,
        },
        select: { id: true },
      }),
    ]);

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

    const stockReturn = await db.$transaction(async (tx) => {
      const number = await getNextSequenceNumber(tx, {
        warehouseId: van.id,
        branchCode: van.code,
        docType: "RET",
      });
      const now = new Date();
      const created = await tx.stockReturn.create({
        data: {
          number,
          vanWarehouseId: van.id,
          warehouseId: warehouse.id,
          salesUserId: salesRep.id,
          status: "COMPLETED",
          countedById: ctx.user.role === Role.SALES ? null : ctx.user.id,
          countedAt: ctx.user.role === Role.SALES ? null : now,
          completedAt: now,
          notes: parsedInput.notes || null,
        },
        select: { id: true, number: true },
      });

      for (const item of returnItems) {
        const allocations = await allocateFefoForLocation(tx, {
          warehouseId: van.id,
          productId: item.productId,
          baseQuantity: item.baseQuantity,
          excludeNearExpiry: false,
        });

        for (const allocation of allocations) {
          const sourceBatch = await tx.stockBatch.findUnique({
            where: { id: allocation.batchId },
            select: {
              productId: true,
              batchNumber: true,
              manufactureDate: true,
              expiryDate: true,
              unitCost: true,
              supplierId: true,
            },
          });
          if (!sourceBatch) {
            throw new ValidationError("Van stock batch no longer exists");
          }

          await applyStockMovement(tx, {
            warehouseId: van.id,
            productId: item.productId,
            batchId: allocation.batchId,
            type: "RETURN_OUT",
            quantityDelta: -allocation.quantity,
            unitCost: allocation.unitCost,
            refType: "STOCK_RETURN",
            refId: created.id,
            createdById: ctx.user.id,
          });

          const destinationBatch = await findOrCreateDestBatch(
            tx,
            warehouse.id,
            sourceBatch
          );
          await applyStockMovement(tx, {
            warehouseId: warehouse.id,
            productId: item.productId,
            batchId: destinationBatch.id,
            type: "RETURN_IN",
            quantityDelta: allocation.quantity,
            unitCost: allocation.unitCost,
            refType: "STOCK_RETURN",
            refId: created.id,
            createdById: ctx.user.id,
          });

          await tx.stockReturnItem.create({
            data: {
              returnId: created.id,
              productId: item.productId,
              batchId: allocation.batchId,
              declaredQty: allocation.quantity,
              goodQty: allocation.quantity,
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
// Cash Remittances & Day Close
// ---------------------------------------------------------------------------
const submitRemittanceSchema = z.object({
  bankAccountId: z.string().min(1),
  amount: z.coerce.number().positive(),
  reference: z.string().trim().optional(),
  depositSlipUrl: z.string().optional(),
  depositedAt: z.string().min(1),
  fieldDayId: z.string().optional(),
  notes: z.string().trim().optional(),
});

export const submitCashRemittanceAction = permissionAction("remittance:submit")
  .schema(submitRemittanceSchema)
  .action(async ({ parsedInput, ctx }) => {
    const firstWh = await db.warehouse.findFirst({
      where: { isActive: true },
      select: { id: true, code: true },
    });
    if (!firstWh) throw new ValidationError("No active warehouse found");

    const rem = await db.$transaction(async (tx) => {
      const number = await getNextSequenceNumber(tx, {
        warehouseId: firstWh.id,
        branchCode: firstWh.code,
        docType: "DEP",
      });

      return tx.cashRemittance.create({
        data: {
          number,
          submittedById: ctx.user.id,
          bankAccountId: parsedInput.bankAccountId,
          amount: new Prisma.Decimal(parsedInput.amount.toFixed(2)),
          reference: parsedInput.reference || null,
          depositSlipUrl: parsedInput.depositSlipUrl || null,
          depositedAt: new Date(parsedInput.depositedAt),
          fieldDayId: parsedInput.fieldDayId || null,
          notes: parsedInput.notes || null,
        },
        select: { id: true, number: true },
      });
    });

    revalidatePath("/sales/remittances");
    revalidatePath("/sales/remittances/submit");
    return { success: true, id: rem.id, number: rem.number };
  });

const verifyRemittanceSchema = z.object({
  remittanceId: z.string().min(1),
  approved: z.boolean(),
  rejectReason: z.string().trim().optional(),
});

export const verifyCashRemittanceAction = permissionAction("remittance:verify")
  .schema(verifyRemittanceSchema)
  .action(async ({ parsedInput, ctx }) => {
    const rem = await db.cashRemittance.findUnique({
      where: { id: parsedInput.remittanceId },
      select: { id: true, status: true },
    });
    if (!rem) throw new ValidationError("Remittance not found");
    if (rem.status !== "PENDING") {
      throw new ValidationError("Remittance already processed");
    }

    await db.cashRemittance.update({
      where: { id: rem.id },
      data: {
        status: parsedInput.approved ? "VERIFIED" : "REJECTED",
        verifiedById: ctx.user.id,
        verifiedAt: new Date(),
        rejectReason: parsedInput.approved
          ? null
          : parsedInput.rejectReason || "Rejected",
      },
    });

    revalidatePath("/sales/remittances");
    return { success: true };
  });

export const submitDayCloseAction = permissionAction("dayClose:submit")
  .schema(
    z.object({ fieldDayId: z.string().min(1), notes: z.string().optional() })
  )
  .action(async ({ parsedInput, ctx }) => {
    const fieldDay = await db.fieldDay.findFirst({
      where: { id: parsedInput.fieldDayId, userId: ctx.user.id },
      include: {
        sales: {
          where: { status: "COMPLETED" },
          include: { items: { select: { baseQuantity: true } } },
        },
        remittances: { where: { status: { not: "REJECTED" } } },
      },
    });
    if (!fieldDay) throw new ValidationError("Field day not found");

    const dayStart = fieldDay.checkInAt;
    const dayEnd = fieldDay.checkOutAt ?? new Date();

    const [issuedAgg, returnItems, currentVanAgg] = await Promise.all([
      db.stockIssueItem.aggregate({
        where: {
          issue: {
            salesUserId: ctx.user.id,
            status: { in: ["RECEIVED", "RESOLVED"] },
            createdAt: { gte: dayStart, lte: dayEnd },
          },
        },
        _sum: { receivedQty: true, quantity: true },
      }),
      db.stockReturnItem.findMany({
        where: {
          stockReturn: {
            salesUserId: ctx.user.id,
            createdAt: { gte: dayStart, lte: dayEnd },
          },
        },
        select: { goodQty: true, damagedQty: true, expiredQty: true, declaredQty: true },
      }),
      db.stockBatch.aggregate({
        where: {
          warehouse: { kind: "VAN", ownerUserId: ctx.user.id, isActive: true },
        },
        _sum: { quantityOnHand: true },
      }),
    ]);

    const soldUnits = fieldDay.sales.reduce(
      (sum, s) => sum + s.items.reduce((isum, i) => isum + i.baseQuantity, 0),
      0
    );
    const issuedUnits = issuedAgg._sum.receivedQty ?? issuedAgg._sum.quantity ?? 0;
    const returnedGoodUnits = returnItems.reduce((s, r) => s + (r.goodQty ?? 0), 0);
    const damagedUnits = returnItems.reduce(
      (s, r) => s + (r.damagedQty ?? 0) + (r.expiredQty ?? 0),
      0
    );
    const closingVanUnits = currentVanAgg._sum.quantityOnHand ?? 0;
    const stockSummary = {
      issuedUnits,
      soldUnits,
      returnedGoodUnits,
      damagedUnits,
      closingVanUnits,
    };

    const cashSales = fieldDay.sales
      .filter((s) => s.paymentMethod === "CASH")
      .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));
    const bankSales = fieldDay.sales
      .filter((s) => s.paymentMethod === "BANK_TRANSFER")
      .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));
    const creditSales = fieldDay.sales
      .filter((s) => s.paymentMethod === "CREDIT")
      .reduce((acc, s) => acc.add(s.total), new Prisma.Decimal(0));

    const collections = await db.customerPayment.aggregate({
      where: {
        receivedById: ctx.user.id,
        method: "CASH",
        receivedAt: {
          gte: fieldDay.checkInAt,
          lte: fieldDay.checkOutAt ?? new Date(),
        },
      },
      _sum: { amount: true },
    });
    const cashCollections = collections._sum.amount ?? new Prisma.Decimal(0);
    const expectedCash = cashSales.add(cashCollections);
    const remittedCash = fieldDay.remittances.reduce(
      (acc, r) => acc.add(r.amount),
      new Prisma.Decimal(0)
    );
    const cashVariance = remittedCash.sub(expectedCash);

    const dayClose = await db.dayClose.upsert({
      where: { fieldDayId: fieldDay.id },
      create: {
        fieldDayId: fieldDay.id,
        userId: ctx.user.id,
        date: fieldDay.date,
        cashSales,
        bankSales,
        creditSales,
        cashCollections,
        expectedCash,
        remittedCash,
        cashVariance,
        stockSummary,
        status: "SUBMITTED",
        submittedAt: new Date(),
        notes: parsedInput.notes || null,
      },
      update: {
        cashSales,
        bankSales,
        creditSales,
        cashCollections,
        expectedCash,
        remittedCash,
        cashVariance,
        status: "SUBMITTED",
        submittedAt: new Date(),
        notes: parsedInput.notes || null,
      },
      select: { id: true },
    });

    revalidatePath("/sales/day-closes");
    revalidatePath("/sales/day-close");
    return { success: true, id: dayClose.id };
  });

export const approveDayCloseAction = permissionAction("dayClose:approve")
  .schema(z.object({ dayCloseId: z.string().min(1) }))
  .action(async ({ parsedInput, ctx }) => {
    const dc = await db.dayClose.findUnique({
      where: { id: parsedInput.dayCloseId },
      select: { id: true, status: true },
    });
    if (!dc) throw new ValidationError("Day close not found");
    if (dc.status !== "SUBMITTED") {
      throw new ValidationError("Only submitted day closes can be approved");
    }

    await db.dayClose.update({
      where: { id: dc.id },
      data: {
        status: "APPROVED",
        approvedById: ctx.user.id,
        approvedAt: new Date(),
      },
    });

    revalidatePath("/sales/day-closes");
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
