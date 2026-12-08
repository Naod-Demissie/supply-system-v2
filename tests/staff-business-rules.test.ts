import { describe, expect, it } from "vitest";
import { overlapsAnyDateRange } from "@/features/staff/date-utils";
import { isAttendanceDateLocked } from "@/lib/staff/attendance";
import { canDeleteExpenseType } from "@/lib/expenses/rules";
import { getAttendanceDaysNewestFirst } from "@/features/staff/date-utils";
import { expenseTypeSchema } from "@/features/staff/schemas";
import { createUserSchema } from "@/features/users/schemas";
import { CalendarPref, Role } from "@prisma/client";

describe("staff and expense rules", () => {
  it("requires employee details when creating a non-owner user", () => {
    const user = {
      name: "Abebe Kebede",
      email: "abebe@example.test",
      role: Role.SALES,
      warehouseIds: ["warehouse-1"],
      isActive: true,
      locale: "en" as const,
      calendarPref: CalendarPref.ETHIOPIAN,
      employeeNumber: "ST-001",
      jobTitle: "Cashier",
      staffWarehouseId: "warehouse-1",
      hireDate: "2026-01-01",
      basicSalary: "0.00",
      allowances: "0.00",
    };

    expect(createUserSchema.safeParse(user).success).toBe(true);
    expect(
      createUserSchema.safeParse({ ...user, hireDate: undefined }).success
    ).toBe(false);
  });

  it("shows attendance days newest first from the selected day", () => {
    expect(
      getAttendanceDaysNewestFirst("2026-03-03").map((date) =>
        date.toISOString().slice(0, 10)
      )
    ).toEqual(["2026-03-03", "2026-03-02", "2026-03-01"]);
  });

  it("detects overlapping approved leave intervals including shared endpoints", () => {
    const leaveRanges = [
      {
        startDate: new Date("2026-03-10T00:00:00.000Z"),
        endDate: new Date("2026-03-12T00:00:00.000Z"),
      },
    ];
    expect(
      overlapsAnyDateRange(
        new Date("2026-03-12T00:00:00.000Z"),
        new Date("2026-03-14T00:00:00.000Z"),
        leaveRanges
      )
    ).toBe(true);
    expect(
      overlapsAnyDateRange(
        new Date("2026-03-13T00:00:00.000Z"),
        new Date("2026-03-14T00:00:00.000Z"),
        leaveRanges
      )
    ).toBe(false);
  });

  it("locks only dates covered by submitted payroll periods", () => {
    const submittedPeriods = [
      {
        periodStart: "2026-03-01",
        periodEnd: "2026-03-31",
      },
    ];
    expect(isAttendanceDateLocked("2026-03-15", submittedPeriods)).toBe(true);
    expect(isAttendanceDateLocked("2026-04-01", submittedPeriods)).toBe(false);
  });

  it("prevents deleting expense types that are used by expenses", () => {
    expect(canDeleteExpenseType(0)).toBe(true);
    expect(canDeleteExpenseType(1)).toBe(false);
  });

  it("accepts a name-only expense type", () => {
    expect(expenseTypeSchema.safeParse({ name: "Rent" }).success).toBe(true);
    expect(expenseTypeSchema.safeParse({ name: " " }).success).toBe(false);
  });
});
