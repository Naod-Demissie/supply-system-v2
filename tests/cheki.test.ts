import { describe, it, expect, vi, beforeEach } from "vitest";
import { verifyChekiReceipt } from "@/lib/cheki";

describe("Cheki Receipt Verification Service", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should fail validation if reference is empty", async () => {
    const res = await verifyChekiReceipt({
      bank: "cbe",
      reference: "",
    });

    expect(res.success).toBe(false);
    expect(res.verified).toBe(false);
    expect(res.error).toContain("Reference is required");
  });

  it("should return verified data when cheki returns 200 with verified: true", async () => {
    const mockResponse = {
      success: true,
      verified: true,
      bank: "Commercial Bank of Ethiopia",
      bankCode: "cbe",
      reference: "FT26SAMPLE01",
      amount: 1250.5,
      currency: "ETB",
      senderName: "ABEBE KEBEDE",
      receiverName: "FOOD SUPPLY ACCOUNT",
      date: "2026-11-12",
      cached: false,
    };

    global.fetch = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => mockResponse,
    } as unknown as Response);

    const res = await verifyChekiReceipt({
      bank: "cbe",
      reference: "FT26SAMPLE01",
    });

    expect(res.success).toBe(true);
    expect(res.verified).toBe(true);
    expect(res.amount).toBe(1250.5);
    expect(res.senderName).toBe("ABEBE KEBEDE");
  });

  it("should handle 422 receipt not found properly", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      status: 422,
      json: async () => ({
        success: false,
        error: "Bank has no matching receipt for this reference number",
      }),
    } as unknown as Response);

    const res = await verifyChekiReceipt({
      bank: "dashen",
      reference: "INVALID_REF",
    });

    expect(res.success).toBe(false);
    expect(res.verified).toBe(false);
    expect(res.error).toContain("Bank has no matching receipt");
  });

  it("should handle 502 with fallbackUrl for geo-blocked services", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      status: 502,
      json: async () => ({
        success: false,
        error: "Our server can't reach this bank. Open receipt directly.",
        fallbackUrl: "https://transactioninfo.ethiotelecom.et/receipt/DET0SAMPLE",
      }),
    } as unknown as Response);

    const res = await verifyChekiReceipt({
      bank: "telebirr",
      reference: "DET0SAMPLE",
    });

    expect(res.success).toBe(false);
    expect(res.verified).toBe(false);
    expect(res.fallbackUrl).toBe("https://transactioninfo.ethiotelecom.et/receipt/DET0SAMPLE");
  });
});

