import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, getWarehouseScope } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";

export interface BranchFilterOptions {
  search?: string;
  region?: string;
  isActive?: boolean;
}

export async function getWarehouses(options: BranchFilterOptions = {}) {
  const user = await requireUser();
  requirePermission(user, "warehouse:read");

  const branchScope = await getWarehouseScope(user);

  const where: Record<string, unknown> = {};

  if (!branchScope.all) {
    where.id = { in: branchScope.warehouseIds };
  }

  if (options.isActive !== undefined) {
    where.isActive = options.isActive;
  }

  if (options.region) {
    where.region = options.region;
  }

  if (options.search) {
    where.OR = [
      { name: { contains: options.search, mode: "insensitive" } },
      { code: { contains: options.search, mode: "insensitive" } },
      { phone: { contains: options.search, mode: "insensitive" } },
    ];
  }

  const warehouses = await db.warehouse.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      ownerUser: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
      _count: {
        select: {
          userWarehouses: true,
        },
      },
    },
  });

  return warehouses.map((wh) => ({
    ...wh,
    ownerUser: wh.ownerUser
      ? {
          id: wh.ownerUser.id,
          name: wh.ownerUser.name,
          email: wh.ownerUser.email,
          photoUrl: getProfilePhotoRouteUrl(wh.ownerUser.id, wh.ownerUser.image),
        }
      : null,
  }));
}

export async function getSalesRepsForVanAssignment() {
  const user = await requireUser();
  requirePermission(user, "warehouse:read");

  const reps = await db.user.findMany({
    where: {
      role: Role.SALES,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
    },
    orderBy: { name: "asc" },
  });

  return reps.map((rep) => ({
    id: rep.id,
    name: rep.name,
    email: rep.email,
    photoUrl: getProfilePhotoRouteUrl(rep.id, rep.image),
  }));
}

export async function getBranchById(id: string) {
  const user = await requireUser();
  requirePermission(user, "warehouse:read");

  const warehouse = await db.warehouse.findUnique({
    where: { id },
    include: {
      userWarehouses: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
        },
      },
    },
  });

  if (!warehouse) {
    return null;
  }

  if (user.role !== Role.SYSTEM_ADMIN && user.role !== Role.ADMIN && user.role !== Role.ACCOUNTANT) {
    const userWarehouse = await db.userWarehouse.findUnique({
      where: {
        userId_warehouseId: {
          userId: user.id,
          warehouseId: id,
        },
      },
    });
    if (!userWarehouse) {
      return null;
    }
  }

  return warehouse;
}
