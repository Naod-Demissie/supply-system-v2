import { describe, expect, it } from "vitest";
import {
  canAccessWarehouseScope,
  getEffectiveWarehouseIds,
} from "@/lib/rbac/warehouse-scope";

describe("getEffectiveWarehouseIds", () => {
  it("uses the employee warehouse when legacy user assignments are missing", () => {
    expect(getEffectiveWarehouseIds([], "warehouse-1")).toEqual(["warehouse-1"]);
  });

  it("combines and deduplicates explicit and employee warehouse assignments", () => {
    expect(
      getEffectiveWarehouseIds(["warehouse-1", "warehouse-2"], "warehouse-2")
    ).toEqual(["warehouse-1", "warehouse-2"]);
  });

  it("allows administrators with all-warehouse scope to manage assigned staff", () => {
    expect(
      canAccessWarehouseScope({ all: true }, ["warehouse-1"])
    ).toBe(true);
  });

  it("requires a warehouse overlap for limited users", () => {
    expect(
      canAccessWarehouseScope(
        { all: false, warehouseIds: ["warehouse-1"] },
        ["warehouse-2"]
      )
    ).toBe(false);
    expect(
      canAccessWarehouseScope(
        { all: false, warehouseIds: ["warehouse-1"] },
        ["warehouse-1"]
      )
    ).toBe(true);
  });
});
