import { describe, expect, it } from "vitest";
import {
  calculatePayroll,
  countScheduledLeaveDays,
  countScheduledWorkdays,
} from "@/lib/staff/payroll";

describe("staff payroll calculations", () => {
  it("deducts unpaid leave and absent days when absence pay is enabled", () => {
    expect(
      calculatePayroll({
        basicSalary: "20000.00",
        allowances: "1000.00",
        payrollDaysBasis: "22",
        unpaidLeaveDays: "1",
        absentDays: "2",
        absentDaysAffectPay: true,
      })
    ).toEqual({
      grossPay: "21000.00",
      payrollDaysBasis: "22.0",
      unpaidLeaveDays: "1.0",
      absentDays: "2.0",
      unpaidDayDeduction: "2727.27",
      netPay: "18272.73",
    });
  });

  it("excludes absent days when the Owner setting is disabled", () => {
    expect(
      calculatePayroll({
        basicSalary: "20000",
        allowances: "0",
        payrollDaysBasis: "22",
        unpaidLeaveDays: "1",
        absentDays: "2",
        absentDaysAffectPay: false,
      }).unpaidDayDeduction
    ).toBe("909.09");
  });

  it("rejects a zero payroll-day basis instead of dividing", () => {
    expect(() =>
      calculatePayroll({
        basicSalary: "10000",
        allowances: "0",
        payrollDaysBasis: "0",
        unpaidLeaveDays: "0",
        absentDays: "0",
        absentDaysAffectPay: true,
      })
    ).toThrow(/basis must be greater than zero/);
  });

  it("counts weekly offs and partial leave without floating point day counts", () => {
    const startDate = new Date("2026-03-02T00:00:00.000Z");
    const endDate = new Date("2026-03-08T00:00:00.000Z");
    expect(
      countScheduledWorkdays({
        startDate,
        endDate,
        hireDate: startDate,
        weeklyOffDays: ["SUNDAY"],
      })
    ).toBe(6);
    expect(
      countScheduledLeaveDays({
        startDate,
        endDate: startDate,
        startHalfDay: true,
        endHalfDay: false,
        weeklyOffDays: ["SUNDAY"],
      })
    ).toBe(0.5);
  });
});
