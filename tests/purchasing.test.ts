import { describe, it, expect } from "vitest";
import {
  supplierSchema,
  purchaseOrderSchema,
  goodsReceiptSchema,
  supplierInvoiceSchema,
  supplierPaymentSchema,
} from "../src/features/purchasing/schemas";
import { can } from "../src/lib/rbac/permissions";
import { Role, PurchaseOrderStatus, SupplierInvoiceStatus } from "@prisma/client";
import { Prisma } from "@prisma/client";

describe("Phase 6 — Purchasing & Suppliers Unit Tests", () => {
  describe("1. Supplier Validation Schema", () => {
    it("should accept valid supplier details with Ethiopian phone and TIN", () => {
      const valid = {
        name: "Ethiopian Grain & Food Trading Enterprise",
        contactPerson: "Dr. Aster",
        phone: "+251911223344",
        email: "epsa@ethionet.et",
        tin: "1234567890",
        address: "Addis Ababa, Arada",
        paymentTermsDays: 45,
        isActive: true,
      };

      const result = supplierSchema.safeParse(valid);
      expect(result.success).toBe(true);
    });

    it("should transform local 09... phone to +2519...", () => {
      const parsed = supplierSchema.parse({
        name: "Local Wholesaler",
        phone: "0912345678",
      });
      expect(parsed.phone).toBe("+251912345678");
    });

    it("should reject invalid TIN (must be exactly 10 digits)", () => {
      const invalid = {
        name: "Test Supplier",
        tin: "12345", // too short
      };

      const result = supplierSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it("should reject payment terms outside 0-365 range", () => {
      const invalid = {
        name: "Test Supplier",
        paymentTermsDays: 400,
      };
      const result = supplierSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe("2. Purchase Order Schema & Rules", () => {
    it("should accept a valid purchase order with items", () => {
      const today = new Date();
      const tomorrow = new Date(Date.now() + 86400000);

      const validOrder = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        orderDate: today,
        expectedDate: tomorrow,
        notes: "Deliver before noon",
        items: [
          {
            productId: "prod-1",
            productUnitId: "unit-box",
            quantityOrdered: 20,
            unitCost: 150.5,
          },
        ],
      };

      const result = purchaseOrderSchema.safeParse(validOrder);
      expect(result.success).toBe(true);
    });

    it("should reject expected delivery date earlier than order date", () => {
      const today = new Date();
      const yesterday = new Date(Date.now() - 86400000);

      const invalidOrder = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        orderDate: today,
        expectedDate: yesterday,
        items: [
          {
            productId: "prod-1",
            productUnitId: "unit-box",
            quantityOrdered: 10,
            unitCost: 100,
          },
        ],
      };

      const result = purchaseOrderSchema.safeParse(invalidOrder);
      expect(result.success).toBe(false);
    });

    it("should reject purchase order with empty items array", () => {
      const emptyOrder = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        items: [],
      };
      const result = purchaseOrderSchema.safeParse(emptyOrder);
      expect(result.success).toBe(false);
    });
  });

  describe("3. Goods Receipt Schema & Batch Requirements", () => {
    it("should require batch number and future expiry date for every received item", () => {
      const futureDate = new Date(Date.now() + 180 * 86400000);

      const validReceipt = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        purchaseOrderId: "po-1",
        receivedDate: new Date(),
        items: [
          {
            productId: "prod-1",
            productUnitId: "unit-box",
            quantityReceived: 10,
            batchNumber: "BN-2026-X1",
            expiryDate: futureDate,
            unitCost: 150,
          },
        ],
      };

      const result = goodsReceiptSchema.safeParse(validReceipt);
      expect(result.success).toBe(true);
    });

    it("should reject received items with past or expired dates", () => {
      const pastDate = new Date(Date.now() - 86400000);

      const expiredReceipt = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        items: [
          {
            productId: "prod-1",
            productUnitId: "unit-box",
            quantityReceived: 5,
            batchNumber: "EXPIRED-BATCH",
            expiryDate: pastDate,
            unitCost: 120,
          },
        ],
      };

      const result = goodsReceiptSchema.safeParse(expiredReceipt);
      expect(result.success).toBe(false);
    });
  });

  describe("4. Weighted-Average Cost Recalculation", () => {
    it("should accurately compute new weighted-average unit cost when batch already exists", () => {
      // Existing stock: 100 tablets @ 2.00 ETB = 200 ETB
      const existingQty = 100;
      const existingCost = new Prisma.Decimal(2.0);

      // Incoming stock: 50 tablets @ 3.50 ETB = 175 ETB
      const incomingQty = 50;
      const incomingCost = new Prisma.Decimal(3.5);

      const existingTotalValuation = existingCost.mul(existingQty);
      const incomingTotalValuation = incomingCost.mul(incomingQty);
      const newTotalQuantity = existingQty + incomingQty;

      const newWeightedUnitCost = existingTotalValuation
        .plus(incomingTotalValuation)
        .dividedBy(newTotalQuantity);

      // (200 + 175) / 150 = 375 / 150 = 2.50 ETB
      expect(newWeightedUnitCost.toNumber()).toBe(2.5);
    });
  });

  describe("5. Purchase Order Status Flow", () => {
    function computePoStatus(
      items: Array<{ ordered: number; received: number }>
    ): PurchaseOrderStatus {
      const allReceived = items.every((i) => i.received >= i.ordered);
      const someReceived = items.some((i) => i.received > 0);

      if (allReceived) return PurchaseOrderStatus.RECEIVED;
      if (someReceived) return PurchaseOrderStatus.PARTIALLY_RECEIVED;
      return PurchaseOrderStatus.SENT;
    }

    it("should return SENT when 0 items have been received", () => {
      const items = [
        { ordered: 10, received: 0 },
        { ordered: 20, received: 0 },
      ];
      expect(computePoStatus(items)).toBe(PurchaseOrderStatus.SENT);
    });

    it("should return PARTIALLY_RECEIVED when some items have been received", () => {
      const items = [
        { ordered: 10, received: 5 },
        { ordered: 20, received: 0 },
      ];
      expect(computePoStatus(items)).toBe(PurchaseOrderStatus.PARTIALLY_RECEIVED);
    });

    it("should return RECEIVED when all ordered items are fully received", () => {
      const items = [
        { ordered: 10, received: 10 },
        { ordered: 20, received: 25 }, // including over-receipt
      ];
      expect(computePoStatus(items)).toBe(PurchaseOrderStatus.RECEIVED);
    });
  });

  describe("6. Supplier Invoice & Payment Calculations", () => {
    it("should validate invoice creation and compute balance accurately", () => {
      const invoiceData = {
        warehouseId: "warehouse-1",
        supplierId: "supp-1",
        invoiceNo: "INV-9901",
        amount: 5000,
      };

      const parsed = supplierInvoiceSchema.parse(invoiceData);
      expect(parsed.amount).toBe(5000);

      const invoiceAmount = new Prisma.Decimal(5000);
      let paidAmount = new Prisma.Decimal(0);

      // Partial payment 1: 2000 ETB
      const payment1 = new Prisma.Decimal(2000);
      paidAmount = paidAmount.plus(payment1);
      let balance = invoiceAmount.minus(paidAmount);
      let status = paidAmount.greaterThanOrEqualTo(invoiceAmount)
        ? SupplierInvoiceStatus.PAID
        : SupplierInvoiceStatus.PARTIALLY_PAID;

      expect(balance.toNumber()).toBe(3000);
      expect(status).toBe(SupplierInvoiceStatus.PARTIALLY_PAID);

      // Final payment 2: 3000 ETB
      const payment2 = new Prisma.Decimal(3000);
      paidAmount = paidAmount.plus(payment2);
      balance = invoiceAmount.minus(paidAmount);
      status = paidAmount.greaterThanOrEqualTo(invoiceAmount)
        ? SupplierInvoiceStatus.PAID
        : SupplierInvoiceStatus.PARTIALLY_PAID;

      expect(balance.toNumber()).toBe(0);
      expect(status).toBe(SupplierInvoiceStatus.PAID);
    });

    it("should reject negative or zero payment amount", () => {
      const invalid = {
        supplierInvoiceId: "inv-1",
        amount: 0,
        method: "CASH" as const,
      };
      const result = supplierPaymentSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });
  });

  describe("7. RBAC Authorization Boundaries", () => {
    it("should allow Store Keeper to receive goods and view POs/suppliers", () => {
      expect(can(Role.STORE_KEEPER, "purchase:receive")).toBe(true);
      expect(can(Role.STORE_KEEPER, "purchase:read")).toBe(true);
      expect(can(Role.STORE_KEEPER, "supplier:read")).toBe(true);
    });

    it("should strictly forbid Store Keeper from managing suppliers, creating orders, or accessing invoices", () => {
      expect(can(Role.STORE_KEEPER, "supplier:manage")).toBe(false);
      expect(can(Role.STORE_KEEPER, "purchase:create")).toBe(false);
      expect(can(Role.STORE_KEEPER, "purchase:update")).toBe(false);
      expect(can(Role.STORE_KEEPER, "supplierInvoice:read")).toBe(false);
      expect(can(Role.STORE_KEEPER, "supplierInvoice:manage")).toBe(false);
    });

    it("should allow Admin full purchasing and Accountant invoice management", () => {
      expect(can(Role.ADMIN, "supplier:read")).toBe(true);
      expect(can(Role.ADMIN, "supplier:manage")).toBe(true);
      expect(can(Role.ADMIN, "purchase:create")).toBe(true);
      expect(can(Role.ADMIN, "purchase:receive")).toBe(true);
      expect(can(Role.ADMIN, "supplierInvoice:read")).toBe(true);
      expect(can(Role.ADMIN, "supplierInvoice:manage")).toBe(true);
      expect(can(Role.ACCOUNTANT, "supplierInvoice:manage")).toBe(true);
    });

    it("should forbid Cashier from all purchasing operations", () => {
      expect(can(Role.SALES, "purchase:read")).toBe(false);
      expect(can(Role.SALES, "purchase:create")).toBe(false);
      expect(can(Role.SALES, "purchase:receive")).toBe(false);
      expect(can(Role.SALES, "supplier:read")).toBe(false);
      expect(can(Role.SALES, "supplierInvoice:read")).toBe(false);
    });
  });

  describe("5. Owner and Supplier Bank Accounts", () => {
    it("should parse and serialize owner bank accounts correctly", async () => {
      const { parseOwnerBankAccounts, serializeOwnerBankAccounts } = await import("../src/lib/constants/supplier-accounts");
      const sample = [
        {
          id: "acc-1",
          bankId: "CBE",
          bankName: "Commercial Bank of Ethiopia (CBE)",
          accountNumber: "100012345678",
          accountHolder: "Dr. Dawit Haile",
          isPrimary: true,
        },
        {
          id: "acc-2",
          bankId: "TELEBIRR",
          bankName: "Telebirr",
          accountNumber: "0911223344",
          accountHolder: "Dr. Dawit Haile",
          isPrimary: false,
        },
      ];

      const serialized = serializeOwnerBankAccounts(sample);
      expect(typeof serialized).toBe("string");

      const parsed = parseOwnerBankAccounts(serialized);
      expect(parsed).toHaveLength(2);
      expect(parsed[0].accountNumber).toBe("100012345678");
      expect(parsed[0].bankId).toBe("CBE");
      expect(parsed[0].isPrimary).toBe(true);
      expect(parsed[1].accountNumber).toBe("0911223344");
      expect(parsed[1].bankId).toBe("TELEBIRR");

      expect(parseOwnerBankAccounts(null)).toEqual([]);
      expect(parseOwnerBankAccounts("")).toEqual([]);
      expect(parseOwnerBankAccounts("invalid json")).toEqual([]);
    });
  });
});
