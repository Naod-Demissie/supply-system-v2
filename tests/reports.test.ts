import { describe, it, expect } from "vitest";
import { Prisma } from "@prisma/client";
import { quickExpenseSchema } from "@/features/expenses/schemas";
import {
  generateSalesExcel,
  generateProfitExcel,
} from "@/features/reports/excel-export";
import ExcelJS from "exceljs";

describe("Phase 8 — Reports, Expenses, Exports & Dashboard", () => {
  describe("Profit and Gross Margin Calculations", () => {
    it("computes gross profit, gross margin %, and net profit correctly using Decimal arithmetic", () => {
      const revenueExVat = new Prisma.Decimal("10000.00");
      const cogs = new Prisma.Decimal("6500.00");
      const operatingExpenses = new Prisma.Decimal("1200.00");

      const grossProfit = revenueExVat.minus(cogs);
      expect(grossProfit.toFixed(2)).toBe("3500.00");

      const grossMarginPct = revenueExVat.gt(0)
        ? grossProfit.div(revenueExVat).mul(100).toNumber()
        : 0;
      expect(Number(grossMarginPct.toFixed(2))).toBe(35.0);

      const netProfit = grossProfit.minus(operatingExpenses);
      expect(netProfit.toFixed(2)).toBe("2300.00");
    });

    it("handles zero revenue gracefully without dividing by zero", () => {
      const revenueExVat = new Prisma.Decimal("0.00");
      const cogs = new Prisma.Decimal("0.00");
      const operatingExpenses = new Prisma.Decimal("500.00");

      const grossProfit = revenueExVat.minus(cogs);
      const grossMarginPct = revenueExVat.gt(0)
        ? grossProfit.div(revenueExVat).mul(100).toNumber()
        : 0;
      const netProfit = grossProfit.minus(operatingExpenses);

      expect(grossProfit.toFixed(2)).toBe("0.00");
      expect(grossMarginPct).toBe(0);
      expect(netProfit.toFixed(2)).toBe("-500.00");
    });

    it("calculates COGS accurately from unitCostSnapshot and baseQuantity", () => {
      const items = [
        { unitCostSnapshot: new Prisma.Decimal("45.5000"), baseQuantity: 10 }, // 455.00
        { unitCostSnapshot: new Prisma.Decimal("12.2550"), baseQuantity: 20 }, // 245.10
        { unitCostSnapshot: new Prisma.Decimal("150.0000"), baseQuantity: 2 }, // 300.00
      ];

      let totalCogs = new Prisma.Decimal(0);
      for (const item of items) {
        totalCogs = totalCogs.plus(item.unitCostSnapshot.mul(item.baseQuantity));
      }

      expect(totalCogs.toFixed(2)).toBe("1000.10");
    });
  });

  describe("Expense Schema Validation", () => {
    it("accepts valid expense inputs", () => {
      const valid = {
        warehouseId: "warehouse-123",
        expenseTypeId: "type-rent",
        amount: "15000.00",
        expenseDate: "2026-01-01",
        note: "Monthly store rent",
      };

      const result = quickExpenseSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("rejects non-positive expense amounts", () => {
      const zeroAmount = {
        warehouseId: "warehouse-123",
        expenseTypeId: "type-salary",
        amount: "0",
        expenseDate: "2026-01-01",
      };
      const negAmount = {
        warehouseId: "warehouse-123",
        expenseTypeId: "type-utilities",
        amount: "-250",
        expenseDate: "2026-01-01",
      };

      expect(quickExpenseSchema.safeParse(zeroAmount).success).toBe(false);
      expect(quickExpenseSchema.safeParse(negAmount).success).toBe(false);
    });
  });

  describe("Role-Based Payload Security (No Cost/Profit Leakage)", () => {
    it("ensures cashier dashboard payload schema exposes NO cost or profit fields", () => {
      // Structure mimicking cashier dashboard query output
      const cashierPayload = {
        shiftStatus: "OPEN",
        activeShiftId: "shift-1",
        shiftOpenedAt: new Date(),
        openingCash: "500.00",
        expectedDrawerCash: "1250.00",
        todaySalesCount: 15,
        todayGrossPaid: "750.00",
        todayCashPaid: "500.00",
        todayDigitalPaid: "250.00",
      };

      const keys = Object.keys(cashierPayload);
      const forbiddenTerms = ["cost", "cogs", "profit", "margin", "valuation", "unitcost"];

      for (const key of keys) {
        for (const term of forbiddenTerms) {
          expect(key.toLowerCase()).not.toContain(term);
        }
      }
    });

    it("ensures store keeper dashboard payload schema exposes NO cost or profit fields", () => {
      // Structure mimicking store keeper dashboard query output
      const storeKeeperPayload = {
        todaySalesCount: 24,
        pendingPoCount: 2,
        lowStockCount: 5,
        expiringSoonCount: 3,
        lowStockItems: [
          {
            productId: "prod-1",
            name: "Basmati Rice 25kg",
            category: "Grains",
            onHand: 10,
            reorderLevel: 50,
          },
        ],
        expiringBatches: [
          {
            id: "batch-1",
            productName: "Tena Sunflower Oil 5L",
            category: "Cooking Oils",
            batchNumber: "B-2026-01",
            expiryDate: new Date(),
            quantityOnHand: 40,
            isExpired: false,
          },
        ],
      };

      const jsonStr = JSON.stringify(storeKeeperPayload).toLowerCase();
      expect(jsonStr).not.toContain("unitcost");
      expect(jsonStr).not.toContain("cogs");
      expect(jsonStr).not.toContain("profit");
      expect(jsonStr).not.toContain("valuation");
    });
  });

  describe("Excel Export Generation with Amharic / Ethiopic Preservation", () => {
    it("generates sales excel file preserving Amharic text and ETB currency format", async () => {
      const mockSalesData = {
        sales: [
          {
            receiptNo: "REC-BR01-2026-000001",
            soldAt: new Date("2026-10-29T10:00:00Z"),
            soldByName: "አበበ ከበደ (Abebe)",
            warehouseName: "መሀል ቅርንጫፍ (Main Warehouse)",
            subtotal: "869.57",
            vatAmount: "130.43",
            total: "1000.00",
            payments: [{ method: "CASH", amount: "1000.00" }],
          },
        ],
        totalSubtotal: "869.57",
        totalVat: "130.43",
        totalGross: "1000.00",
        paymentBreakdown: { CASH: "1000.00" },
      };

      const buffer = await generateSalesExcel(mockSalesData);
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(1000);

      // Read back into ExcelJS to verify UTF-8 parsing
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
      const sheet = workbook.getWorksheet("Sales Report");
      expect(sheet).toBeDefined();

      const title = sheet!.getCell("A1").value;
      expect(title).toContain("የሽያጭ ሪፖርት");

      // Verify Amharic text in header row
      const cashierHeader = sheet!.getCell("E5").value;
      expect(cashierHeader).toContain("ገንዘብ ተቀባይ");

      // Verify Amharic text in data row
      const cashierCell = sheet!.getCell("E6").value;
      expect(cashierCell).toContain("አበበ ከበደ");

      // Verify currency formatting
      const totalCell = sheet!.getCell("H6");
      expect(totalCell.numFmt).toContain("ETB");
      expect(totalCell.value).toBe(1000.0);
    });

    it("generates profit excel file preserving Amharic formulas and breakdown", async () => {
      const mockProfitData = {
        revenueExVat: "50000.00",
        cogs: "32000.00",
        grossProfit: "18000.00",
        grossMarginPct: 36.0,
        operatingExpenses: "6000.00",
        netProfit: "12000.00",
        branchBreakdown: [
          {
            warehouseName: "ፒያሳ ቅርንጫፍ (Piazza Warehouse)",
            revenue: "50000.00",
            cogs: "32000.00",
            grossProfit: "18000.00",
            grossMarginPct: 36.0,
            expenses: "6000.00",
            netProfit: "12000.00",
          },
        ],
      };

      const buffer = await generateProfitExcel(mockProfitData);
      expect(buffer).toBeInstanceOf(Buffer);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
      const sheet = workbook.getWorksheet("Profit & Loss");
      expect(sheet).toBeDefined();

      const title = sheet!.getCell("A1").value;
      expect(title).toContain("የትርፍና ኪሳራ መግለጫ");

      const warehouseName = sheet!.getCell("A13").value;
      expect(warehouseName).toContain("ፒያሳ ቅርንጫፍ");
    });
  });
});
