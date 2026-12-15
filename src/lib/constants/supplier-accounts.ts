export interface SupplierBankOption {
  id: string;
  name: string;
  shortName: string;
  svg?: string;
  isWallet?: boolean;
  chekiBank?: string;
  refPlaceholder?: string;
  requiresAccount?: boolean;
  accountLabel?: string;
  accountPlaceholder?: string;
  accountSuffixLength?: number;
  requiresPhone?: boolean;
  phoneLabel?: string;
}

export interface SupplierBankAccount {
  id: string;
  bankId: string;
  bankName: string;
  accountNumber: string;
  accountHolder?: string;
  accountHolderName?: string;
  isPrimary?: boolean;
}

export const SUPPLIER_BANK_OPTIONS: SupplierBankOption[] = [
  {
    id: "CBE",
    name: "Commercial Bank of Ethiopia (CBE)",
    shortName: "CBE",
    svg: "/assets/cbe-BY5svjxI.svg",
    chekiBank: "cbe",
    refPlaceholder: "Receipt ID, mbreciept link, or FT reference",
    requiresAccount: false,
    accountLabel: "Last 8 Digits of Account (Legacy FT only)",
    accountPlaceholder: "e.g. 10000000",
    accountSuffixLength: 8,
  },
  {
    id: "TELEBIRR",
    name: "Telebirr",
    shortName: "Telebirr",
    svg: "/assets/telebirr.svg",
    isWallet: true,
    chekiBank: "telebirr",
    refPlaceholder: "e.g. DET0SAMPLE or Transaction number",
  },
  {
    id: "CBE_BIRR",
    name: "CBE Birr",
    shortName: "CBE Birr",
    svg: "/assets/cbebirr-D7MJQ01Z.svg",
    isWallet: true,
    chekiBank: "cbebirr",
    refPlaceholder: "TID / Receipt Number (e.g. CHK0000001)",
    requiresPhone: true,
    phoneLabel: "Payer Phone Number",
  },
  {
    id: "MPESA",
    name: "M-Pesa Ethiopia",
    shortName: "M-Pesa",
    svg: "/assets/mpesa.svg",
    isWallet: true,
    chekiBank: "mpesa",
    refPlaceholder: "Transaction Number (e.g. SE12345678)",
  },
  {
    id: "BOA",
    name: "Bank of Abyssinia (BOA)",
    shortName: "BOA",
    svg: "/assets/boa-Bw4aZFEa.svg",
    chekiBank: "boa",
    refPlaceholder: "Slip Reference or slip link",
    requiresAccount: true,
    accountLabel: "Last 5 Digits of Receiving Account",
    accountPlaceholder: "e.g. 61711",
    accountSuffixLength: 5,
  },
  {
    id: "AWASH",
    name: "Awash Bank",
    shortName: "Awash",
    svg: "/assets/awash.svg",
    chekiBank: "awash",
    refPlaceholder: "Share link from SMS or Ref #",
  },
  {
    id: "DASHEN",
    name: "Dashen Bank",
    shortName: "Dashen",
    svg: "/assets/dashen-Wr_EtxQS.svg",
    chekiBank: "dashen",
    refPlaceholder: "16-char FT Ref (e.g. B22WDTI00SAMPLE1)",
  },
  {
    id: "SIINQEE",
    name: "Siinqee Bank",
    shortName: "Siinqee",
    svg: "/assets/siinqee-BFlg8baw.svg",
    chekiBank: "siinqee",
    refPlaceholder: "eBirr receipt link or token",
  },
  {
    id: "COOP",
    name: "Cooperative Bank of Oromia",
    shortName: "Coop Bank",
    svg: "/assets/coopayebirr-hIpZW18b.svg",
    chekiBank: "ebirr",
    refPlaceholder: "Receipt link or token",
  },
  {
    id: "KAAFI",
    name: "Kaafi / Somali MFI",
    shortName: "Kaafi",
    svg: "/assets/kaafiebirr-DzC0ZMLN.svg",
    isWallet: true,
    chekiBank: "ebirr",
    refPlaceholder: "Receipt link or token",
  },
  {
    id: "HIBRET",
    name: "Hibret Bank",
    shortName: "Hibret",
    svg: "/assets/hibret_bank.svg",
  },
  {
    id: "NIB",
    name: "Nib International Bank",
    shortName: "Nib",
    svg: "/assets/nib_bank.png",
  },
  {
    id: "WEGAGEN",
    name: "Wegagen Bank",
    shortName: "Wegagen",
    svg: "/assets/wegagen_bank.png",
  },
  {
    id: "ZEMEN",
    name: "Zemen Bank",
    shortName: "Zemen",
    svg: "/assets/zemen_bank.svg",
  },
  {
    id: "ENAT",
    name: "Enat Bank",
    shortName: "Enat",
    svg: "/assets/enat_bank.png",
  },
  {
    id: "BERHAN",
    name: "Berhan Bank",
    shortName: "Berhan",
    svg: "/assets/berhan_bank.png",
  },
  {
    id: "GLOBAL",
    name: "Global Bank Ethiopia",
    shortName: "Global",
    svg: "/assets/global_bank.png",
  },
  {
    id: "OROMIA",
    name: "Oromia Bank",
    shortName: "Oromia",
    svg: "/assets/oromia_bank.svg",
  },
  {
    id: "AMHARA",
    name: "Amhara Bank",
    shortName: "Amhara",
    svg: "/assets/amhara_bank.svg",
  },
  {
    id: "TSEDEY",
    name: "Tsedey Bank",
    shortName: "Tsedey",
    svg: "/assets/tsedey_bank.png",
  },
  {
    id: "KACHA",
    name: "Kacha Digital Financial Service",
    shortName: "Kacha",
    svg: "/assets/kacha.svg",
    isWallet: true,
  },
  {
    id: "OTHER",
    name: "Other Bank / Wallet",
    shortName: "Other",
  },
];

export const ETHIOPIAN_BANKS: SupplierBankOption[] = SUPPLIER_BANK_OPTIONS;

export function parseSupplierAddressAndAccounts(raw: string | null | undefined): {
  address: string;
  accounts: SupplierBankAccount[];
} {
  if (!raw || !raw.trim()) {
    return { address: "", accounts: [] };
  }

  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      const address = typeof parsed.street === "string" ? parsed.street : "";
      const accounts: SupplierBankAccount[] = [];
      if (Array.isArray(parsed.accounts)) {
        for (const item of parsed.accounts) {
          if (
            item &&
            typeof item === "object" &&
            typeof item.accountNumber === "string" &&
            item.accountNumber.trim()
          ) {
            accounts.push({
              id: item.id || `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              bankId: item.bankId || "OTHER",
              bankName: item.bankName || "Bank Account",
              accountNumber: item.accountNumber.trim(),
              accountHolder: item.accountHolder ? String(item.accountHolder).trim() : undefined,
              accountHolderName: item.accountHolderName
                ? String(item.accountHolderName).trim()
                : item.accountHolder
                  ? String(item.accountHolder).trim()
                  : undefined,
              isPrimary: Boolean(item.isPrimary),
            });
          }
        }
      }
      return { address, accounts };
    } catch {
      // Fallback to raw string
    }
  }

  return { address: trimmed, accounts: [] };
}

export function serializeSupplierAddressAndAccounts(
  address: string,
  accounts: SupplierBankAccount[]
): string {
  const cleanAddress = address.trim();
  if (accounts.length === 0) {
    return cleanAddress;
  }

  return JSON.stringify({
    street: cleanAddress,
    accounts,
  });
}

export type OwnerBankAccount = SupplierBankAccount;

export function parseOwnerBankAccounts(
  raw: string | null | undefined
): OwnerBankAccount[] {
  if (!raw || !raw.trim()) {
    return [];
  }

  const trimmed = raw.trim();
  try {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.accounts)
      ? parsed.accounts
      : [];

    const accounts: OwnerBankAccount[] = [];
    for (const item of list) {
      if (
        item &&
        typeof item === "object" &&
        typeof item.accountNumber === "string" &&
        item.accountNumber.trim()
      ) {
        accounts.push({
          id:
            item.id ||
            `acc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          bankId: item.bankId || "OTHER",
          bankName: item.bankName || "Bank Account",
          accountNumber: item.accountNumber.trim(),
          accountHolder: item.accountHolder
            ? String(item.accountHolder).trim()
            : undefined,
          accountHolderName: item.accountHolderName
            ? String(item.accountHolderName).trim()
            : item.accountHolder
            ? String(item.accountHolder).trim()
            : undefined,
          isPrimary: Boolean(item.isPrimary),
        });
      }
    }
    return accounts;
  } catch {
    return [];
  }
}

export function serializeOwnerBankAccounts(
  accounts: OwnerBankAccount[]
): string {
  return JSON.stringify(accounts);
}

export interface ResolvedChekiBankConfig {
  bankOption: SupplierBankOption | undefined;
  chekiBank: string | undefined;
  isSupported: boolean;
  refPlaceholder: string;
  requiresAccount: boolean;
  accountLabel?: string;
  accountPlaceholder?: string;
  defaultAccountDigits?: string;
  requiresPhone: boolean;
  phoneLabel?: string;
}

/**
 * Resolves Cheki.et verification configuration for a linked Settings BankAccount.
 * Automatically extracts trailing account digits (e.g. last 5 for BOA, last 8 for CBE)
 * from the linked accountNumber.
 */
export function resolveChekiBankForAccount(
  bankName: string | null | undefined,
  accountNumber?: string | null
): ResolvedChekiBankConfig {
  const q = (bankName || "").trim().toLowerCase();
  const bankOption = q
    ? SUPPLIER_BANK_OPTIONS.find(
        (opt) =>
          opt.name.toLowerCase() === q ||
          opt.shortName.toLowerCase() === q ||
          opt.id.toLowerCase() === q ||
          (opt.chekiBank && q === opt.chekiBank.toLowerCase())
      ) ??
      SUPPLIER_BANK_OPTIONS.find((opt) =>
        q.includes(opt.shortName.toLowerCase())
      )
    : undefined;

  const digitsOnly = (accountNumber || "").replace(/\D/g, "");
  const suffixLen = bankOption?.accountSuffixLength;
  const defaultAccountDigits =
    suffixLen && digitsOnly.length >= suffixLen
      ? digitsOnly.slice(-suffixLen)
      : accountNumber?.trim() || undefined;

  return {
    bankOption,
    chekiBank: bankOption?.chekiBank,
    isSupported: Boolean(bankOption?.chekiBank),
    refPlaceholder:
      bankOption?.refPlaceholder || "Enter transaction reference or receipt ID",
    requiresAccount: Boolean(bankOption?.requiresAccount),
    accountLabel: bankOption?.accountLabel,
    accountPlaceholder: bankOption?.accountPlaceholder,
    defaultAccountDigits,
    requiresPhone: Boolean(bankOption?.requiresPhone),
    phoneLabel: bankOption?.phoneLabel,
  };
}

