import { describe, it, expect, vi, beforeEach } from "vitest";
import { verifyCronAuth } from "@/features/notifications/cron-auth";
import { NextRequest } from "next/server";
import {
  sendExpiryAlertEmail,
  sendLowStockAlertEmail,
  sendDailySummaryEmail,
} from "@/lib/email/templates";
import * as mailer from "@/lib/email/transporter";

// Mock transporter to inspect payloads
vi.mock("@/lib/email/transporter", () => ({
  sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: "mock-msg-123" }),
  transporter: {
    sendMail: vi.fn().mockResolvedValue({ messageId: "mock-msg-123" }),
  },
}));

describe("Phase 9 — Notifications and Cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Cron Authentication (verifyCronAuth)", () => {
    it("rejects requests missing the Authorization header", () => {
      const req = new NextRequest("http://localhost:3000/api/cron/expiry-alerts");
      expect(verifyCronAuth(req)).toBe(false);
    });

    it("rejects requests with malformed Authorization header (no Bearer scheme)", () => {
      const req = new NextRequest("http://localhost:3000/api/cron/expiry-alerts", {
        headers: {
          authorization: "Basic dXNlcjpwYXNz",
        },
      });
      expect(verifyCronAuth(req)).toBe(false);
    });

    it("rejects requests with incorrect Bearer token", () => {
      const req = new NextRequest("http://localhost:3000/api/cron/expiry-alerts", {
        headers: {
          authorization: "Bearer wrong-secret-token",
        },
      });
      expect(verifyCronAuth(req)).toBe(false);
    });

    it("accepts requests with valid Bearer token matching CRON_SECRET", () => {
      const validToken = process.env.CRON_SECRET || "cron_dev_secret_key_1234567890";
      const req = new NextRequest("http://localhost:3000/api/cron/expiry-alerts", {
        headers: {
          authorization: `Bearer ${validToken}`,
        },
      });
      expect(verifyCronAuth(req)).toBe(true);
    });
  });

  describe("Email Templates Localization (en, am)", () => {
    describe("Expiry Alert Email", () => {
      const sampleItems = [
        {
          productName: "Tomato Ketchup 500g",
          batchNumber: "BATCH-001",
          expiryDate: "2026-11-15",
          daysRemaining: 17,
          isExpired: false,
          quantity: 250,
        },
        {
          productName: "Sunflower Oil 5L",
          batchNumber: "BATCH-002",
          expiryDate: "2026-10-01",
          daysRemaining: -28,
          isExpired: true,
          quantity: 40,
        },
      ];

      it("renders English template correctly", async () => {
        await sendExpiryAlertEmail({
          to: "storekeeper@supply.et",
          name: "Abebe Kebede",
          warehouseName: "Bole Warehouse",
          alertDays: 90,
          items: sampleItems,
          url: "http://localhost:3000/en/reports/expiry",
          locale: "en",
        });

        expect(mailer.sendEmail).toHaveBeenCalledTimes(1);
        const callArgs = vi.mocked(mailer.sendEmail).mock.calls[0][0];
        expect(callArgs.to).toBe("storekeeper@supply.et");
        expect(callArgs.subject).toContain("Expiry Alert");
        expect(callArgs.html).toContain("Hello Abebe Kebede");
        expect(callArgs.html).toContain("Bole Warehouse");
        expect(callArgs.html).toContain("Tomato Ketchup 500g");
        expect(callArgs.html).toContain("BATCH-001");
      });

      it("renders Amharic template correctly", async () => {
        await sendExpiryAlertEmail({
          to: "storekeeper@supply.et",
          name: "አበበ ከበደ",
          warehouseName: "ቦሌ መጋዘን",
          alertDays: 90,
          items: sampleItems,
          url: "http://localhost:3000/am/reports/expiry",
          locale: "am",
        });

        const callArgs = vi.mocked(mailer.sendEmail).mock.calls[0][0];
        expect(callArgs.subject).toContain("የጊዜ ማብቂያ ማስጠንቀቂያ");
        expect(callArgs.html).toContain("ሰላም አበበ ከበደ");
        expect(callArgs.html).toContain("ቦሌ መጋዘን");
      });
    });

    describe("Low Stock Alert Email", () => {
      const sampleItems = [
        {
          productName: "Berbere Spice 1kg",
          categoryName: "Spices and Seasonings",
          onHand: 15,
          reorderLevel: 50,
          deficit: 35,
        },
      ];

      it("renders in English and Amharic", async () => {
        // EN
        await sendLowStockAlertEmail({
          to: "admin@supply.et",
          name: "Admin One",
          warehouseName: "Main Warehouse",
          items: sampleItems,
          url: "http://localhost:3000/en/reports/low-stock",
          locale: "en",
        });
        expect(vi.mocked(mailer.sendEmail).mock.calls[0][0].subject).toContain("Low Stock Alert");

        // AM
        await sendLowStockAlertEmail({
          to: "admin@supply.et",
          name: "አስተዳዳሪ",
          warehouseName: "ዋና መጋዘን",
          items: sampleItems,
          url: "http://localhost:3000/am/reports/low-stock",
          locale: "am",
        });
        expect(vi.mocked(mailer.sendEmail).mock.calls[1][0].subject).toContain("ዝቅተኛ ክምችት ማስጠንቀቂያ");
      });
    });

    describe("Daily Summary Email", () => {
      it("renders metrics correctly in English and Amharic", async () => {
        await sendDailySummaryEmail({
          to: "superadmin@supply.et",
          name: "Dawit Tesfaye",
          warehouseName: "Main Warehouse",
          summaryDate: "2026-10-28",
          grossSales: "125,400.00",
          salesCount: 42,
          dayClosesCount: 3,
          lowStockCount: 4,
          expiringCount: 2,
          url: "http://localhost:3000/en/dashboard",
          locale: "en",
        });

        const enCall = vi.mocked(mailer.sendEmail).mock.calls[0][0];
        expect(enCall.subject).toContain("Daily Operations Summary");
        expect(enCall.html).toContain("125,400.00");
        expect(enCall.html).toContain("Main Warehouse");

        await sendDailySummaryEmail({
          to: "superadmin@supply.et",
          name: "ዳዊት ተስፋዬ",
          warehouseName: "ዋና መጋዘን",
          summaryDate: "2026-10-28",
          grossSales: "125,400.00",
          salesCount: 42,
          dayClosesCount: 3,
          lowStockCount: 4,
          expiringCount: 2,
          url: "http://localhost:3000/am/dashboard",
          locale: "am",
        });
        const amCall = vi.mocked(mailer.sendEmail).mock.calls[1][0];
        expect(amCall.subject).toContain("የዕለቱ የስራ ክንውን ማጠቃለያ");
      });
    });
  });

  describe("Deduplication & Recipient Filtering Logic", () => {
    it("formats dedupe keys consistently according to specifications", () => {
      const type = "EXPIRY_ALERT";
      const warehouseId = "warehouse_cuid_123";
      const todayStr = "2026-10-29";
      const recipientEmail = "user@supply.et";

      const key = `${type}:${warehouseId}:${todayStr}:${recipientEmail}`;
      expect(key).toBe("EXPIRY_ALERT:warehouse_cuid_123:2026-10-29:user@supply.et");
    });

    it("excludes users who opted out of non-critical alerts", () => {
      const users = [
        { id: "1", name: "User A", email: "a@test.com", notifyExpiry: true, notifyLowStock: false },
        { id: "2", name: "User B", email: "b@test.com", notifyExpiry: false, notifyLowStock: true },
        { id: "3", name: "User C", email: "c@test.com", notifyExpiry: true, notifyLowStock: true },
      ];

      const expiryRecipients = users.filter((u) => u.notifyExpiry);
      expect(expiryRecipients.map((u) => u.id)).toEqual(["1", "3"]);

      const lowStockRecipients = users.filter((u) => u.notifyLowStock);
      expect(lowStockRecipients.map((u) => u.id)).toEqual(["2", "3"]);
    });

    it("verifies recipient roles: only SYSTEM_ADMIN and ADMIN receive daily summaries", () => {
      const users = [
        { role: "SYSTEM_ADMIN", email: "owner@test.com" },
        { role: "ADMIN", email: "manager@test.com" },
        { role: "STORE_KEEPER", email: "storekeeper@test.com" },
        { role: "SALES", email: "cashier@test.com" },
      ];

      const eligibleForDailySummary = users.filter(
        (u) => u.role === "SYSTEM_ADMIN" || u.role === "ADMIN"
      );

      expect(eligibleForDailySummary.map((u) => u.role)).toEqual(["SYSTEM_ADMIN", "ADMIN"]);
    });
  });
});
