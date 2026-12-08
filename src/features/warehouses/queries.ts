import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, getWarehouseScope } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";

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

  return db.warehouse.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      ownerUser: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          userWarehouses: true,
        },
      },
    },
  });
}

export async function getSalesRepsForVanAssignment() {
  const user = await requireUser();
  requirePermission(user, "warehouse:read");

  return db.user.findMany({
    where: {
      role: Role.SALES,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
    },
    orderBy: { name: "asc" },
  });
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
