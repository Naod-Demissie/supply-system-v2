"use client";

import { Building, Landmark, Wallet } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SUPPLIER_BANK_OPTIONS } from "@/lib/constants/supplier-accounts";

export interface BankAccountSelectItem {
  id: string;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
}

interface BankAccountSelectProps {
  id?: string;
  accounts: BankAccountSelectItem[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
}

export function matchBankOption(bankName: string | null) {
  if (!bankName) return undefined;
  const q = bankName.trim().toLowerCase();
  return SUPPLIER_BANK_OPTIONS.find(
    (opt) =>
      opt.name.toLowerCase() === q ||
      opt.shortName.toLowerCase() === q ||
      opt.id.toLowerCase() === q ||
      q.includes(opt.shortName.toLowerCase())
  );
}

export function BankLogo({
  bankName,
  size = "sm",
}: {
  bankName: string | null;
  size?: "sm" | "md";
}) {
  const bankOpt = matchBankOption(bankName);
  const displayBank = bankName || bankOpt?.name || "Bank";
  const imgSize = size === "md" ? "size-6" : "size-5";

  if (bankOpt?.svg) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={bankOpt.svg}
        alt={displayBank}
        className={`${imgSize} shrink-0 object-contain`}
      />
    );
  }
  if (bankOpt?.isWallet) {
    return <Wallet className={`${imgSize} shrink-0 text-emerald-600`} />;
  }
  if (bankName) {
    return <Landmark className={`${imgSize} text-muted-foreground shrink-0`} />;
  }
  return <Building className={`${imgSize} text-muted-foreground shrink-0`} />;
}

function BankAccountOptionRow({ account }: { account: BankAccountSelectItem }) {
  const bankOpt = matchBankOption(account.bankName);
  const displayBank = account.bankName || bankOpt?.name || "Bank";

  return (
    <div className="flex items-center gap-2.5 text-left">
      <BankLogo bankName={account.bankName} size="md" />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-xs font-semibold text-foreground">
          {displayBank}
        </div>
        <div className="text-muted-foreground truncate text-[11px]">
          <span className="font-mono">
            {account.accountNumber || "No account #"}
          </span>{" "}
          <span>({account.name})</span>
        </div>
      </div>
    </div>
  );
}

export function BankAccountSelect({
  id,
  accounts,
  value,
  onValueChange,
  placeholder = "Choose a bank account",
}: BankAccountSelectProps) {
  const selectedAccount = accounts.find((a) => a.id === value);

  return (
    <Select value={value} onValueChange={(v) => onValueChange(v ?? "")}>
      <SelectTrigger id={id} className="h-auto min-h-12 w-full py-1.5">
        <SelectValue placeholder={placeholder}>
          {selectedAccount ? (
            <BankAccountOptionRow account={selectedAccount} />
          ) : (
            <span className="text-muted-foreground text-sm">{placeholder}</span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {accounts.map((account) => (
          <SelectItem key={account.id} value={account.id} className="py-2">
            <BankAccountOptionRow account={account} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
