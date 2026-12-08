import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requirePermission, getWarehouseScope } from "@/lib/rbac/guards";
import { Prisma, Role } from "@prisma/client";
import { parseSortDirection, parseSortField } from "@/lib/table-sorting";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";
import { getEffectiveWarehouseIds } from "@/lib/rbac/warehouse-scope";

export interface UserFilterOptions {
  search?: string;
  role?: Role;
  warehouseId?: string;
  isActive?: boolean;
  take?: number;
  skip?: number;
  sortBy?: string;
  sortDirection?: string;
  excludeSystemAdmin?: boolean;
}

export async function getUsers(options: UserFilterOptions = {}) {
  const currentUser = await requireUser();
  requirePermission(currentUser, "user:read");

  const branchScope = await getWarehouseScope(currentUser);

  const where: Prisma.UserWhereInput = {};
  const scopeConditions: Prisma.UserWhereInput[] = [];

  if (currentUser.role !== Role.SYSTEM_ADMIN) {
    scopeConditions.push({ role: { not: Role.SYSTEM_ADMIN } });
  }

  if (!branchScope.all) {
    // Include legacy staff records whose warehouse is stored only on Employee.
    scopeConditions.push({
      OR: [
        {
          userWarehouses: {
            some: {
              warehouseId: { in: branchScope.warehouseIds },
            },
          },
        },
        {
          employeeProfile: {
            is: { warehouseId: { in: branchScope.warehouseIds } },
          },
        },
      ],
    });
  }

  if (options.excludeSystemAdmin) {
    scopeConditions.push({ role: { not: Role.SYSTEM_ADMIN } });
  }

  if (options.role) {
    scopeConditions.push({ role: options.role });
  }

  if (options.warehouseId) {
    scopeConditions.push({
      OR: [
        { userWarehouses: { some: { warehouseId: options.warehouseId } } },
        {
          employeeProfile: {
            is: { warehouseId: options.warehouseId },
          },
        },
      ],
    });
  }

  if (options.search?.trim()) {
    const term = options.search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { phone: { contains: term, mode: "insensitive" } },
    ];
  }

  if (options.isActive !== undefined) {
    where.isActive = options.isActive;
  }
  if (scopeConditions.length) {
    where.AND = scopeConditions;
  }

  const sortBy = parseSortField(
    options.sortBy,
    ["name", "role", "status", "createdAt"] as const,
    "createdAt"
  );
  const direction = parseSortDirection(options.sortDirection);
  const orderBy: Prisma.UserOrderByWithRelationInput =
    sortBy === "name"
      ? { name: direction }
      : sortBy === "role"
        ? { role: direction }
        : sortBy === "status"
          ? { isActive: direction }
          : { createdAt: direction };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy,
      take: options.take,
      skip: options.skip,
      include: {
        employeeProfile: {
          select: {
            id: true,
            warehouseId: true,
            employeeNumber: true,
            jobTitle: true,
            isActive: true,
          },
        },
        userWarehouses: {
          include: {
            warehouse: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      },
    }),
    db.user.count({ where }),
  ]);

  return {
    users: users.map((user) => {
      const { image, ...safeUser } = user;
      return {
        ...safeUser,
        photoUrl: getProfilePhotoRouteUrl(user.id, image),
        employeeProfile:
          branchScope.all ||
          (user.employeeProfile?.warehouseId &&
            branchScope.warehouseIds.includes(user.employeeProfile.warehouseId))
            ? user.employeeProfile
            : null,
      };
    }),
    total,
  };
}

export async function getUserById(id: string) {
  const currentUser = await requireUser();
  requirePermission(currentUser, "user:read");

  const user = await db.user.findUnique({
    where: { id },
    include: {
      userWarehouses: {
        include: {
          warehouse: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
      },
      employeeProfile: {
        select: {
          id: true,
          warehouseId: true,
          employeeNumber: true,
          jobTitle: true,
          hireDate: true,
          basicSalary: true,
          allowances: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  if (currentUser.role !== Role.SYSTEM_ADMIN) {
    // Staff outside System Admin cannot access the System Admin account.
    if (user.role === Role.SYSTEM_ADMIN) {
      return null;
    }

    const branchScope = await getWarehouseScope(currentUser);
    if (!branchScope.all) {
      const userBranchIds = getEffectiveWarehouseIds(
        user.userWarehouses.map((ub) => ub.warehouseId),
        user.employeeProfile?.warehouseId
      );
      const hasOverlap = userBranchIds.some((bId) =>
        branchScope.warehouseIds.includes(bId)
      );
      if (!hasOverlap) {
        return null;
      }
    }
  }

  const { image, ...safeUser } = user;
  return {
    ...safeUser,
    photoUrl: getProfilePhotoRouteUrl(user.id, image),
  };
}
