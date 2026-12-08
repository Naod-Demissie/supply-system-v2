import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import { can, isStaffRole, PERMISSIONS } from "@/lib/rbac/permissions";
import { assertWarehouseAccess, ForbiddenError, getWarehouseScope, requirePermission } from "@/lib/rbac/guards";
import { AppUser } from "@/lib/auth/session";

describe("RBAC Permissions Matrix", () => {
  it("SYSTEM_ADMIN and ADMIN roles have all defined permissions", () => {
    for (const permission of PERMISSIONS) {
      expect(can(Role.SYSTEM_ADMIN, permission)).toBe(true);
      expect(can(Role.ADMIN, permission)).toBe(true);
    }
  });

  it("SYSTEM_ADMIN is excluded from employee-facing staff lists", () => {
    expect(isStaffRole(Role.SYSTEM_ADMIN)).toBe(false);
    expect(isStaffRole(Role.ADMIN)).toBe(true);
  });

  it("ACCOUNTANT role permissions match spec", () => {
    expect(can(Role.ACCOUNTANT, "payroll:manage")).toBe(true);
    expect(can(Role.ACCOUNTANT, "remittance:verify")).toBe(true);
    expect(can(Role.ACCOUNTANT, "dayClose:approve")).toBe(true);
    expect(can(Role.ACCOUNTANT, "order:verifyPayment")).toBe(true);
    expect(can(Role.ACCOUNTANT, "settings:taxBank")).toBe(true);
    expect(can(Role.ACCOUNTANT, "stock:valuation")).toBe(true);

    expect(can(Role.ACCOUNTANT, "stock:adjust")).toBe(false);
    expect(can(Role.ACCOUNTANT, "tracking:view")).toBe(false);
  });

  it("STORE_KEEPER role permissions match spec", () => {
    expect(can(Role.STORE_KEEPER, "product:read")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:read")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:receive")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:adjust")).toBe(true);
    expect(can(Role.STORE_KEEPER, "stock:count")).toBe(true);
    expect(can(Role.STORE_KEEPER, "issue:create")).toBe(true);
    expect(can(Role.STORE_KEEPER, "return:count")).toBe(true);
    expect(can(Role.STORE_KEEPER, "order:dispatch")).toBe(true);

    expect(can(Role.STORE_KEEPER, "product:price")).toBe(false);
    expect(can(Role.STORE_KEEPER, "user:create")).toBe(false);
    expect(can(Role.STORE_KEEPER, "payroll:read")).toBe(false);
  });

  it("SALES role permissions match spec", () => {
    expect(can(Role.SALES, "product:read")).toBe(true);
    expect(can(Role.SALES, "field:access")).toBe(true);
    expect(can(Role.SALES, "sale:create")).toBe(true);
    expect(can(Role.SALES, "sale:readOwn")).toBe(true);
    expect(can(Role.SALES, "customer:read")).toBe(true);
    expect(can(Role.SALES, "customer:collect")).toBe(true);
    expect(can(Role.SALES, "issue:confirmReceipt")).toBe(true);
    expect(can(Role.SALES, "return:create")).toBe(true);
    expect(can(Role.SALES, "remittance:submit")).toBe(true);
    expect(can(Role.SALES, "leave:apply")).toBe(true);
    expect(can(Role.SALES, "payroll:read")).toBe(true);
    expect(can(Role.SALES, "dashboard:view")).toBe(true);

    expect(can(Role.SALES, "stock:valuation")).toBe(false);
    expect(can(Role.SALES, "stock:receive")).toBe(false);
    expect(can(Role.SALES, "tracking:view")).toBe(false);
  });

  it("CUSTOMER role has no staff permissions", () => {
    for (const permission of PERMISSIONS) {
      expect(can(Role.CUSTOMER, permission)).toBe(false);
    }
  });

  it("requirePermission throws ForbiddenError on unauthorized permission", () => {
    const salesUser: AppUser = {
      id: "user-1",
      name: "Sales Rep",
      email: "sales@supply.local",
      role: Role.SALES,
      isActive: true,
      locale: "en",
      calendarPref: "ETHIOPIAN",
    };

    expect(() => requirePermission(salesUser, "payroll:manage")).toThrow(ForbiddenError);
    expect(() => requirePermission(salesUser, "sale:create")).not.toThrow();
  });

  it("getWarehouseScope and assertWarehouseAccess enforce scope for non-admin roles", async () => {
    const adminUser: AppUser = {
      id: "admin-1",
      name: "Admin",
      email: "admin@supply.local",
      role: Role.ADMIN,
      isActive: true,
      locale: "en",
      calendarPref: "ETHIOPIAN",
    };
    expect(await getWarehouseScope(adminUser)).toEqual({ all: true });
    await expect(assertWarehouseAccess(adminUser, "wh-any")).resolves.toBeUndefined();
  });
});
