import { describe, it, expect } from "vitest";
import { Role } from "@prisma/client";
import { can } from "@/lib/rbac/permissions";

describe("RBAC permissions for supply distribution roles", () => {
  it("gives CUSTOMER zero internal staff permissions", () => {
    expect(can(Role.CUSTOMER, "dashboard:view")).toBe(false);
    expect(can(Role.CUSTOMER, "order:read")).toBe(false);
    expect(can(Role.CUSTOMER, "field:access")).toBe(false);
  });

  it("grants SALES field access and own sales but not order confirmation", () => {
    expect(can(Role.SALES, "field:access")).toBe(true);
    expect(can(Role.SALES, "sale:create")).toBe(true);
    expect(can(Role.SALES, "order:confirm")).toBe(false);
  });

  it("grants ACCOUNTANT payment verification and payroll", () => {
    expect(can(Role.ACCOUNTANT, "order:verifyPayment")).toBe(true);
    expect(can(Role.ACCOUNTANT, "remittance:verify")).toBe(true);
    expect(can(Role.ACCOUNTANT, "payroll:manage")).toBe(true);
  });

  it("grants STORE_KEEPER warehouse issues, returns count, and order dispatch", () => {
    expect(can(Role.STORE_KEEPER, "issue:create")).toBe(true);
    expect(can(Role.STORE_KEEPER, "return:count")).toBe(true);
    expect(can(Role.STORE_KEEPER, "order:dispatch")).toBe(true);
  });
});
