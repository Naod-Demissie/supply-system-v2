import { db } from "@/lib/db";
import { AppUser } from "@/lib/auth/session";
import { can, Permission } from "./permissions";
import { Role } from "@prisma/client";
import { getEffectiveWarehouseIds } from "./warehouse-scope";

export class AppError extends Error {
  constructor(
    message: string,
    public code: string = "INTERNAL_ERROR",
    public statusCode: number = 500
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Forbidden: Insufficient permissions") {
    super(message, "FORBIDDEN", 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "Resource not found") {
    super(message, "NOT_FOUND", 404);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "Resource conflict") {
    super(message, "CONFLICT", 409);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "Validation failed") {
    super(message, "VALIDATION_ERROR", 400);
  }
}

export function requirePermission(user: AppUser, permission: Permission): void {
  if (!can(user.role, permission)) {
    throw new ForbiddenError(`Role ${user.role} is not permitted to perform ${permission}`);
  }
}

export function requireStaff(user: AppUser): void {
  if (user.role === Role.CUSTOMER) {
    throw new ForbiddenError("Customers cannot access staff resources");
  }
}

export type WarehouseScope = { all: true } | { all: false; warehouseIds: string[] };

export async function getWarehouseScope(user: AppUser): Promise<WarehouseScope> {
  if (user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN || user.role === Role.ACCOUNTANT) {
    return { all: true };
  }

  const [assigned, employee, ownedVans] = await Promise.all([
    db.userWarehouse.findMany({
      where: { userId: user.id },
      select: { warehouseId: true },
    }),
    db.employee.findUnique({
      where: { userId: user.id },
      select: { warehouseId: true },
    }),
    db.warehouse.findMany({
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      select: { id: true },
    }),
  ]);

  const effective = getEffectiveWarehouseIds(
    assigned.map((uw) => uw.warehouseId),
    employee?.warehouseId
  );

  return {
    all: false,
    warehouseIds: Array.from(
      new Set([...effective, ...ownedVans.map((v) => v.id)])
    ),
  };
}

export async function assertWarehouseAccess(user: AppUser, warehouseId: string): Promise<void> {
  if (user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN || user.role === Role.ACCOUNTANT) {
    return;
  }

  const scope = await getWarehouseScope(user);
  if (!scope.all && !scope.warehouseIds.includes(warehouseId)) {
    throw new ForbiddenError(`User does not have access to warehouse ${warehouseId}`);
  }
}
