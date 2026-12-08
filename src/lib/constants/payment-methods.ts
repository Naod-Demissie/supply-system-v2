export interface PaymentMethodDefinition {
  id: string;
  name: string;
  svg: string;
  category: "cash" | "wallet" | "bank";
  dbMethod: "CASH" | "BANK_TRANSFER" | "CREDIT";
  chekiBank?: string;
  refPlaceholder?: string;
  requiresAccount?: boolean;
  accountLabel?: string;
  accountPlaceholder?: string;
  requiresPhone?: boolean;
  phoneLabel?: string;
}

export interface PaymentCategoryGroup {
  id: "cash" | "wallet" | "bank";
  label: string;
  options: PaymentMethodDefinition[];
}

export const PAYMENT_CATEGORIES: PaymentCategoryGroup[] = [
  {
    id: "cash",
    label: "Cash",
    options: [
      {
        id: "CASH",
        name: "Cash",
        svg: "/assets/cash.svg",
        category: "cash",
        dbMethod: "CASH",
      },
    ],
  },
  {
    id: "wallet",
    label: "Digital Wallets",
    options: [
      {
        id: "CBE_BIRR",
        name: "CBE Birr",
        svg: "/assets/cbebirr-D7MJQ01Z.svg",
        category: "wallet",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "cbebirr",
        refPlaceholder: "TID / Receipt Number (e.g. CHK0000001)",
        requiresPhone: true,
        phoneLabel: "Payer Phone Number",
      },
      {
        id: "MPESA",
        name: "M-Pesa Ethiopia",
        svg: "/assets/mpesa.svg",
        category: "wallet",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "mpesa",
        refPlaceholder: "Transaction Number (e.g. SE12345678)",
      },
      {
        id: "KAAFI_EBIRR",
        name: "Kaafi Ebirr",
        svg: "/assets/kaafiebirr-DzC0ZMLN.svg",
        category: "wallet",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "ebirr",
        refPlaceholder: "Receipt link or token",
      },
      {
        id: "COOPAY_EBIRR",
        name: "Coopay Ebirr",
        svg: "/assets/coopayebirr-hIpZW18b.svg",
        category: "wallet",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "ebirr",
        refPlaceholder: "Receipt link or token",
      },
    ],
  },
  {
    id: "bank",
    label: "Bank Transfers",
    options: [
      {
        id: "CBE",
        name: "Commercial Bank of Ethiopia (CBE)",
        svg: "/assets/cbe-BY5svjxI.svg",
        category: "bank",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "cbe",
        refPlaceholder: "Receipt ID, mbreciept link, or FT reference",
        requiresAccount: false,
        accountLabel: "Last 8 Digits of Account (Legacy FT only)",
        accountPlaceholder: "e.g. 10000000",
      },
      {
        id: "BOA",
        name: "Bank of Abyssinia (BOA)",
        svg: "/assets/boa-Bw4aZFEa.svg",
        category: "bank",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "boa",
        refPlaceholder: "Slip Reference or slip link",
        requiresAccount: true,
        accountLabel: "Last 5 Digits of Receiving Account",
        accountPlaceholder: "e.g. 61711",
      },
      {
        id: "AWASH",
        name: "Awash Bank",
        svg: "/assets/awash.svg",
        category: "bank",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "awash",
        refPlaceholder: "Share link from SMS or Ref #",
      },
      {
        id: "DASHEN",
        name: "Dashen Bank",
        svg: "/assets/dashen-Wr_EtxQS.svg",
        category: "bank",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "dashen",
        refPlaceholder: "16-char FT Ref (e.g. B22WDTI00SAMPLE1)",
      },
      {
        id: "SIINQEE",
        name: "Siinqee Bank",
        svg: "/assets/siinqee-BFlg8baw.svg",
        category: "bank",
        dbMethod: "BANK_TRANSFER",
        chekiBank: "siinqee",
        refPlaceholder: "eBirr receipt link or token",
      },
    ],
  },
];

export const ALL_PAYMENT_METHODS: PaymentMethodDefinition[] =
  PAYMENT_CATEGORIES.flatMap((c) => c.options);

/**
 * Resolves the specific payment method option (name and svg logo)
 * based on the database method enum and reference string.
 */
export function resolvePaymentMethodInfo(payment: {
  method: string;
  reference?: string | null;
}): PaymentMethodDefinition {
  if (payment.method === "CASH") {
    return (
      ALL_PAYMENT_METHODS.find((m) => m.id === "CASH") || {
        id: "CASH",
        name: "Cash",
        svg: "/assets/cash.svg",
        category: "cash",
        dbMethod: "CASH",
      }
    );
  }

  const ref = payment.reference || "";

  // Wallets
  if (ref.includes("CBE Birr") || ref.toLowerCase().includes("cbebirr")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "CBE_BIRR")!;
  }
  if (ref.includes("M-Pesa") || ref.toLowerCase().includes("mpesa")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "MPESA")!;
  }
  if (ref.includes("Kaafi") || ref.toLowerCase().includes("kaafi")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "KAAFI_EBIRR")!;
  }
  if (ref.includes("Coopay") || ref.toLowerCase().includes("coopay")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "COOPAY_EBIRR")!;
  }

  // Banks
  if (ref.includes("Awash") || ref.toLowerCase().includes("awash")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "AWASH")!;
  }
  if (
    ref.includes("Abyssinia") ||
    ref.includes("BOA") ||
    ref.toLowerCase().includes("boa")
  ) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "BOA")!;
  }
  if (ref.includes("Dashen") || ref.toLowerCase().includes("dashen")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "DASHEN")!;
  }
  if (ref.includes("Siinqee") || ref.toLowerCase().includes("siinqee")) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "SIINQEE")!;
  }
  if (
    ref.includes("Commercial Bank of Ethiopia") ||
    ref.includes("CBE") ||
    ref.toLowerCase().includes("cbe")
  ) {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "CBE")!;
  }

  // Fallbacks
  if (payment.method === "BANK_TRANSFER") {
    return ALL_PAYMENT_METHODS.find((m) => m.id === "CBE")!;
  }

  return ALL_PAYMENT_METHODS.find((m) => m.id === "CASH")!;
}
