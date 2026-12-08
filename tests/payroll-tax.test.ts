import { describe, it, expect } from "vitest";
import {
  calculateEthiopianIncomeTax,
  calculateEthiopianPayrollWithTax,
} from "@/lib/staff/payroll";

describe("Ethiopian payroll tax and pension", () => {
  it("computes 0 income tax for income <= 600 ETB", () => {
    expect(calculateEthiopianIncomeTax(600)).toBe("0.00");
  });

  it("computes 35% bracket with 1500 deduction for 15,000 ETB", () => {
    // 15000 * 0.35 - 1500 = 3750.00
    expect(calculateEthiopianIncomeTax(15000)).toBe("3750.00");
  });

  it("computes net pay with 7% employee pension, 11% employer pension, and commission", () => {
    const res = calculateEthiopianPayrollWithTax({
      basicSalary: "10000.00",
      allowances: "1000.00",
      commission: "500.00",
      payrollDaysBasis: "30.0",
      unpaidLeaveDays: "0.0",
      absentDays: "0.0",
      absentDaysAffectPay: true,
    });
    expect(res.grossPay).toBe("11500.00");
    expect(res.pensionEmployee).toBe("700.00");
    expect(res.pensionEmployer).toBe("1100.00");
    // 11500 * 0.35 - 1500 = 2525.00
    expect(res.incomeTax).toBe("2525.00");
    // 11500 - 2525 - 700 = 8275.00
    expect(res.netPay).toBe("8275.00");
  });
});
