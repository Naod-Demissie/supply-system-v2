import { describe, expect, it } from "vitest";
import { isSalesRegisterPath } from "@/lib/sales-navigation";

describe("Sales navigation active tab", () => {
  it("keeps the sales tab active on the register and sale details", () => {
    expect(isSalesRegisterPath("/sales")).toBe(true);
    expect(isSalesRegisterPath("/sales/new")).toBe(true);
    expect(isSalesRegisterPath("/sales/sale-123")).toBe(true);
  });

  it("does not mark Sales active on collections and other sales sections", () => {
    expect(isSalesRegisterPath("/sales/collections")).toBe(false);
    expect(isSalesRegisterPath("/sales/collections/new")).toBe(false);
    expect(isSalesRegisterPath("/sales/remittances")).toBe(false);
    expect(isSalesRegisterPath("/sales/day-closes")).toBe(false);
  });
});
