/**
 * Cheki.et Receipt Verification Service
 * Open-source verification for Ethiopian bank and mobile money receipts.
 * Reference: https://cheki.et/docs & https://cheki.et/llms.txt
 */

export interface ChekiVerifyInput {
  bank: string;
  reference: string;
  accountNumber?: string;
  phoneNumber?: string;
}

export interface ChekiVerifyResult {
  success: boolean;
  verified: boolean;
  bank?: string;
  bankCode?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  senderName?: string;
  senderAccount?: string;
  receiverName?: string;
  receiverAccount?: string;
  date?: string;
  reason?: string;
  sourceUrl?: string;
  checkedUrl?: string;
  fallbackUrl?: string;
  error?: string;
  cached?: boolean;
}

const CHEKI_API_URL = process.env.CHEKI_API_URL || "https://cheki.et/api/verify";

/**
 * Verify a receipt reference with the issuing Ethiopian bank via cheki.et
 */
export async function verifyChekiReceipt(
  input: ChekiVerifyInput
): Promise<ChekiVerifyResult> {
  const bank = input.bank.trim().toLowerCase();
  const reference = input.reference.trim();
  const accountNumber = input.accountNumber?.trim() || undefined;
  const phoneNumber = input.phoneNumber?.trim() || undefined;

  if (!reference) {
    return {
      success: false,
      verified: false,
      error: "Reference is required for payment verification",
    };
  }

  const payload: Record<string, string> = {
    bank,
    reference,
  };

  if (accountNumber) {
    payload.accountNumber = accountNumber;
  }
  if (phoneNumber) {
    payload.phoneNumber = phoneNumber;
  }

  try {
    const res = await fetch(CHEKI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000), // 15-second timeout
    });

    const data = await res.json().catch(() => null);

    if (res.status === 200) {
      if (data && data.verified === true) {
        return {
          success: true,
          verified: true,
          bank: data.bank || bank,
          bankCode: data.bankCode || bank,
          reference: data.reference || reference,
          amount: typeof data.amount === "number" ? data.amount : undefined,
          currency: data.currency || "ETB",
          senderName: data.senderName,
          senderAccount: data.senderAccount,
          receiverName: data.receiverName,
          receiverAccount: data.receiverAccount,
          date: data.date,
          reason: data.reason,
          sourceUrl: data.sourceUrl,
          cached: Boolean(data.cached),
        };
      }

      return {
        success: Boolean(data?.success),
        verified: false,
        error:
          data?.error ||
          "Receipt details could not be verified against official bank records.",
        fallbackUrl: data?.fallbackUrl,
      };
    }

    if (res.status === 422) {
      return {
        success: false,
        verified: false,
        error:
          data?.error ||
          "Bank has no matching receipt for this reference number. Please check for typos.",
        checkedUrl: data?.checkedUrl,
      };
    }

    if (res.status === 502) {
      return {
        success: false,
        verified: false,
        error:
          data?.error ||
          "The bank's verification endpoint is currently unreachable or geo-restricted.",
        fallbackUrl: data?.fallbackUrl,
      };
    }

    if (res.status === 429) {
      return {
        success: false,
        verified: false,
        error:
          "Verification rate limit exceeded. Please wait a few seconds and try again.",
      };
    }

    return {
      success: false,
      verified: false,
      error:
        data?.error ||
        `Verification failed with status ${res.status}. Please check details and try again.`,
      fallbackUrl: data?.fallbackUrl,
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return {
        success: false,
        verified: false,
        error: "Verification timed out connecting to the bank service.",
      };
    }

    return {
      success: false,
      verified: false,
      error:
        error instanceof Error
          ? error.message
          : "Network error connecting to verification service.",
    };
  }
}

