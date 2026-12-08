"use server";

import { db } from "@/lib/db";
import { permissionAction } from "@/lib/safe-action";
import { createBranchSchema, updateBranchSchema, createVanSchema, updateVanSchema } from "./schemas";
import { ConflictError, NotFoundError, ValidationError } from "@/lib/rbac/guards";
import { Prisma, Role, WarehouseKind } from "@prisma/client";
import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache";

export const createWarehouseAction = permissionAction("warehouse:create")
  .schema(createBranchSchema)
  .action(async ({ parsedInput }) => {
    // Check if code is already in use
    const existing = await db.warehouse.findUnique({
      where: { code: parsedInput.code },
    });

    if (existing) {
      throw new ConflictError(`Warehouse code '${parsedInput.code}' is already in use.`);
    }

    const warehouse = await db.warehouse.create({
      data: {
        name: parsedInput.name,
        code: parsedInput.code,
        phone: parsedInput.phone,
        email: parsedInput.email,
        licenseNo: parsedInput.licenseNo,
        region: parsedInput.region,
        zone: parsedInput.zone,
        woreda: parsedInput.woreda,
        kebele: parsedInput.kebele,
        streetAddress: parsedInput.streetAddress,
        isActive: parsedInput.isActive,
      },
    });

    revalidateTag(CACHE_TAGS.WAREHOUSES, "max");
    revalidatePath("/warehouses");
    revalidatePath("/dashboard");
    return { success: true, warehouse };
  });

export const updateWarehouseAction = permissionAction("warehouse:update")
  .schema(updateBranchSchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.warehouse.findUnique({
      where: { id: parsedInput.id },
    });

    if (!existing) {
      throw new NotFoundError("Warehouse not found.");
    }

    // Check if code is taken by another warehouse
    if (parsedInput.code !== existing.code) {
      const codeConflict = await db.warehouse.findUnique({
        where: { code: parsedInput.code },
      });
      if (codeConflict) {
        throw new ConflictError(`Warehouse code '${parsedInput.code}' is already in use.`);
      }
    }

    const warehouse = await db.warehouse.update({
      where: { id: parsedInput.id },
      data: {
        name: parsedInput.name,
        code: parsedInput.code,
        phone: parsedInput.phone,
        email: parsedInput.email,
        licenseNo: parsedInput.licenseNo,
        region: parsedInput.region,
        zone: parsedInput.zone,
        woreda: parsedInput.woreda,
        kebele: parsedInput.kebele,
        streetAddress: parsedInput.streetAddress,
        isActive: parsedInput.isActive,
      },
    });

    revalidateTag(CACHE_TAGS.WAREHOUSES, "max");
    revalidatePath("/warehouses");
    revalidatePath(`/warehouses/${warehouse.id}`);
    revalidatePath("/dashboard");
    return { success: true, warehouse };
  });

export const toggleWarehouseActiveAction = permissionAction("warehouse:update")
  .schema(
    z.object({
      id: z.string(),
      isActive: z.boolean(),
    })
  )
  .action(async ({ parsedInput }) => {
    const warehouse = await db.warehouse.findUnique({
      where: { id: parsedInput.id },
    });

    if (!warehouse) {
      throw new NotFoundError("Warehouse not found.");
    }

    const updated = await db.warehouse.update({
      where: { id: parsedInput.id },
      data: { isActive: parsedInput.isActive },
    });

    revalidateTag(CACHE_TAGS.WAREHOUSES, "max");
    revalidatePath("/warehouses");
    revalidatePath("/dashboard");
    return { success: true, warehouse: updated };
  });

async function resolveVanOwnerId(
  tx: Prisma.TransactionClient,
  ownerUserId: string | undefined,
  excludeVanId?: string
): Promise<string | null> {
  const normalized = ownerUserId?.trim() || null;
  if (!normalized) return null;

  const rep = await tx.user.findUnique({
    where: { id: normalized },
    select: { id: true, role: true, isActive: true },
  });
  if (!rep || rep.role !== Role.SALES || !rep.isActive) {
    throw new ValidationError("Select an active Sales Rep.");
  }

  // Since Warehouse.ownerUserId is @unique, unassign any previous van held by this rep
  await tx.warehouse.updateMany({
    where: {
      ownerUserId: rep.id,
      ...(excludeVanId ? { id: { not: excludeVanId } } : {}),
    },
    data: { ownerUserId: null },
  });

  return rep.id;
}

export const createVanAction = permissionAction("warehouse:create")
  .schema(createVanSchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.warehouse.findUnique({
      where: { code: parsedInput.code },
    });
    if (existing) {
      throw new ConflictError(`Van plate '${parsedInput.code}' is already in use.`);
    }

    const van = await db.$transaction(async (tx) => {
      const ownerId = await resolveVanOwnerId(tx, parsedInput.ownerUserId);
      return tx.warehouse.create({
        data: {
          name: parsedInput.name,
          code: parsedInput.code,
          kind: WarehouseKind.VAN,
          region: "Addis Ababa",
          ownerUserId: ownerId,
          isActive: parsedInput.isActive,
        },
      });
    });

    revalidateTag(CACHE_TAGS.WAREHOUSES, "max");
    revalidatePath("/settings");
    revalidatePath("/warehouses");
    revalidatePath("/staff");
    return { success: true, warehouse: van };
  });

export const updateVanAction = permissionAction("warehouse:update")
  .schema(updateVanSchema)
  .action(async ({ parsedInput }) => {
    const existing = await db.warehouse.findUnique({
      where: { id: parsedInput.id },
    });
    if (!existing || existing.kind !== WarehouseKind.VAN) {
      throw new NotFoundError("Van not found.");
    }

    if (parsedInput.code !== existing.code) {
      const codeConflict = await db.warehouse.findUnique({
        where: { code: parsedInput.code },
      });
      if (codeConflict) {
        throw new ConflictError(`Van plate '${parsedInput.code}' is already in use.`);
      }
    }

    const van = await db.$transaction(async (tx) => {
      const ownerId = await resolveVanOwnerId(tx, parsedInput.ownerUserId, existing.id);
      return tx.warehouse.update({
        where: { id: existing.id },
        data: {
          name: parsedInput.name,
          code: parsedInput.code,
          ownerUserId: ownerId,
          isActive: parsedInput.isActive,
        },
      });
    });

    revalidateTag(CACHE_TAGS.WAREHOUSES, "max");
    revalidatePath("/settings");
    revalidatePath("/warehouses");
    revalidatePath("/staff");
    return { success: true, warehouse: van };
  });
