"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { BankLogo } from "@/components/sales/BankAccountSelect";
import { resolveChekiBankForAccount } from "@/lib/constants/supplier-accounts";
import { verifyChekiPaymentAction } from "@/features/payments/actions";
import type { ChekiVerifyResult } from "@/lib/cheki";
import { cn } from "@/lib/utils";

export interface ChekiBankAccountInfo {
  id: string;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
}

export interface ChekiVerifyCardProps {
  bankAccount: ChekiBankAccountInfo | null | undefined;
  reference: string;
  onReferenceChange: (value: string) => void;
  expectedAmount?: number;
  defaultPhone?: string;
  result: ChekiVerifyResult | null;
  onResultChange: (result: ChekiVerifyResult | null) => void;
  title?: string;
  referenceLabel?: string;
  className?: string;
  compact?: boolean;
}

export function ChekiVerifyCard({
  bankAccount,
  reference,
  onReferenceChange,
  expectedAmount,
  defaultPhone = "",
  result,
  onResultChange,
  title = "Cheki.et Bank Verification",
  referenceLabel = "Transaction Reference / Receipt ID",
  className,
  compact = false,
}: ChekiVerifyCardProps) {
  const config = useMemo(
    () =>
      resolveChekiBankForAccount(
        bankAccount?.bankName || bankAccount?.name,
        bankAccount?.accountNumber
      ),
    [bankAccount?.bankName, bankAccount?.name, bankAccount?.accountNumber]
  );

  const [accountNumberOverride, setAccountNumberOverride] = useState<{
    bankId: string | undefined;
    value: string;
  } | null>(null);
  const [phoneNumberOverride, setPhoneNumberOverride] = useState<string | null>(
    null
  );
  const [isVerifying, setIsVerifying] = useState(false);

  const accountNumber =
    accountNumberOverride && accountNumberOverride.bankId === bankAccount?.id
      ? accountNumberOverride.value
      : config.defaultAccountDigits || "";
  const phoneNumber = phoneNumberOverride ?? defaultPhone;

  const handleVerify = async () => {
    if (!bankAccount) {
      toast.error("Please select a linked bank account first");
      return;
    }
    if (!reference.trim()) {
      toast.error("Please enter the transaction reference or receipt ID");
      return;
    }
    if (config.requiresAccount && !accountNumber.trim()) {
      toast.error(config.accountLabel || "Receiving account digits are required");
      return;
    }
    if (config.requiresPhone && !phoneNumber.trim()) {
      toast.error(config.phoneLabel || "Payer phone number is required");
      return;
    }
    if (!config.chekiBank) {
      toast.error("Instant Cheki.et verification is not supported for this bank");
      return;
    }

    setIsVerifying(true);
    onResultChange(null);

    try {
      const res = await verifyChekiPaymentAction({
        bankAccountId: bankAccount.id,
        bank: config.chekiBank,
        reference: reference.trim(),
        accountNumber: accountNumber.trim() || undefined,
        phoneNumber: phoneNumber.trim() || undefined,
      });

      if (res?.data) {
        onResultChange(res.data);
        if (res.data.verified) {
          toast.success("Receipt verified with issuing bank!");
          if (
            typeof expectedAmount === "number" &&
            typeof res.data.amount === "number" &&
            Math.abs(res.data.amount - expectedAmount) > 0.05
          ) {
            toast.warning(
              `Bank receipt shows ETB ${res.data.amount.toFixed(
                2
              )}, expected ETB ${expectedAmount.toFixed(2)}.`
            );
          }
        } else {
          toast.error(
            res.data.error || "Receipt could not be verified by the bank"
          );
        }
      } else if (res?.serverError) {
        const errResult: ChekiVerifyResult = {
          success: false,
          verified: false,
          error: res.serverError,
        };
        onResultChange(errResult);
        toast.error(res.serverError);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error verifying receipt";
      onResultChange({
        success: false,
        verified: false,
        error: msg,
      });
      toast.error(msg);
    } finally {
      setIsVerifying(false);
    }
  };

  const amountMatches =
    typeof expectedAmount === "number" &&
    typeof result?.amount === "number" &&
    Math.abs(result.amount - expectedAmount) <= 0.05;

  return (
    <div
      className={cn(
        "rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-background to-background p-3.5 shadow-xs dark:border-indigo-900/50 dark:from-indigo-950/25",
        compact ? "space-y-2.5 p-3" : "space-y-3",
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950 dark:text-indigo-200">
          <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>{title}</span>
        </div>
        {bankAccount ? (
          config.isSupported ? (
            <Badge
              variant="info"
              className="gap-1 px-2 py-0.5 text-[10px] font-semibold"
            >
              <Sparkles className="h-2.5 w-2.5" />
              Instant Verify
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="px-2 py-0.5 text-[10px] font-medium"
            >
              Manual Verify
            </Badge>
          )
        ) : null}
      </div>

      {/* Linked Bank Summary Pill */}
      {bankAccount && (
        <div className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-background/80 px-2.5 py-2">
          <BankLogo
            bankName={bankAccount.bankName || bankAccount.name}
            size="sm"
          />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-xs font-semibold text-foreground">
              {bankAccount.bankName || bankAccount.name}
            </p>
            <p className="truncate font-mono text-[11px] text-muted-foreground">
              {bankAccount.accountNumber || "No account #"} · {bankAccount.name}
            </p>
          </div>
          {result?.verified && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              Verified
            </span>
          )}
        </div>
      )}

      {/* Reference Input */}
      <div className="space-y-1">
        <Label className="text-[11px] font-medium text-muted-foreground">
          {referenceLabel}
        </Label>
        <Input
          value={reference}
          onChange={(e) => {
            onReferenceChange(e.target.value);
            if (result) onResultChange(null);
          }}
          placeholder={config.refPlaceholder}
          className="h-9 bg-background font-mono text-xs"
        />
      </div>

      {/* Conditional Account Digits (BOA required, CBE legacy optional) */}
      {(config.requiresAccount || config.chekiBank === "cbe") && (
        <div className="space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground">
            {config.accountLabel || "Account Digits"}
            {config.requiresAccount && (
              <span className="ml-1 text-destructive">*</span>
            )}
          </Label>
          <Input
            value={accountNumber}
            onChange={(e) => {
              setAccountNumberOverride({
                bankId: bankAccount?.id,
                value: e.target.value,
              });
              if (result) onResultChange(null);
            }}
            placeholder={config.accountPlaceholder || "e.g. 61711"}
            className="h-8 bg-background font-mono text-xs"
          />
        </div>
      )}

      {/* Conditional Payer Phone (CBE Birr) */}
      {config.requiresPhone && (
        <div className="space-y-1">
          <Label className="text-[11px] font-medium text-muted-foreground">
            {config.phoneLabel || "Payer Phone Number"}
            <span className="ml-1 text-destructive">*</span>
          </Label>
          <Input
            value={phoneNumber}
            onChange={(e) => {
              setPhoneNumberOverride(e.target.value);
              if (result) onResultChange(null);
            }}
            placeholder="e.g. 0911234567"
            className="h-8 bg-background font-mono text-xs"
          />
        </div>
      )}

      {/* Verify Button */}
      {config.isSupported ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleVerify}
          disabled={isVerifying || !reference.trim() || !bankAccount}
          className="h-9 w-full gap-1.5 border-indigo-300 bg-background text-xs font-semibold text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
        >
          {isVerifying ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Verifying with {config.bankOption?.shortName || "bank"}...
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Verify with Cheki.et
            </>
          )}
        </Button>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          {bankAccount
            ? `Instant Cheki.et verification is not available for ${
                bankAccount.bankName || bankAccount.name
              }. Please verify the transfer screenshot manually.`
            : "Select a linked bank account above to verify with Cheki.et."}
        </p>
      )}

      {/* Verification Result */}
      {result && (
        <div className="pt-0.5">
          {result.verified ? (
            <div className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50/80 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Verified with Issuing Bank
                </span>
                {result.cached && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                    Cached
                  </span>
                )}
              </div>

              {typeof result.amount === "number" && (
                <div className="flex items-center justify-between border-t border-emerald-200/80 pt-2 font-mono text-xs dark:border-emerald-900/60">
                  <span className="text-muted-foreground">Bank Confirmed:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    {result.currency || "ETB"} {result.amount.toFixed(2)}
                  </span>
                </div>
              )}

              {typeof expectedAmount === "number" &&
                typeof result.amount === "number" &&
                (amountMatches ? (
                  <div className="rounded border border-emerald-200 bg-emerald-100/60 px-2 py-1 text-[11px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-300">
                    Amount matches expected ETB {expectedAmount.toFixed(2)}
                  </div>
                ) : (
                  <div className="rounded border border-amber-300 bg-amber-50 px-2 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    Amount mismatch: bank shows ETB {result.amount.toFixed(2)},
                    expected ETB {expectedAmount.toFixed(2)}.
                  </div>
                ))}

              <div className="grid grid-cols-1 gap-1.5 pt-1 text-[11px] text-muted-foreground sm:grid-cols-2">
                {result.senderName && (
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-foreground">Sender: </span>
                    {result.senderName}
                  </div>
                )}
                {result.receiverName && (
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-foreground">Receiver: </span>
                    {result.receiverName}
                  </div>
                )}
                {result.receiverAccount && (
                  <div className="min-w-0 truncate font-mono">
                    <span className="font-sans font-medium text-foreground">
                      To Acct:{" "}
                    </span>
                    {result.receiverAccount}
                  </div>
                )}
                {result.date && (
                  <div className="min-w-0 truncate">
                    <span className="font-medium text-foreground">Date: </span>
                    {result.date}
                  </div>
                )}
                {result.reason && (
                  <div className="min-w-0 truncate sm:col-span-2">
                    <span className="font-medium text-foreground">Reason: </span>
                    {result.reason}
                  </div>
                )}
              </div>

              {result.sourceUrl && (
                <div className="pt-0.5 text-right">
                  <a
                    href={result.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Open Official Receipt
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1.5 rounded-lg border border-rose-300 bg-rose-50/80 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                Not Verified
              </div>
              <p className="text-[11px] text-rose-700 dark:text-rose-300">
                {result.error || "The bank could not confirm this receipt."}
              </p>
              {result.fallbackUrl && (
                <div className="pt-1">
                  <a
                    href={result.fallbackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Open Official Receipt
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
