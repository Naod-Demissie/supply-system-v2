"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { recordSupplierPaymentAction } from "@/features/purchasing/actions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/DatePicker";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { Copy } from "lucide-react";
import {
  SupplierBankAccount,
  SUPPLIER_BANK_OPTIONS,
} from "@/lib/constants/supplier-accounts";
import { formatETB } from "@/lib/money";

export interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: {
    id: string;
    invoiceNo: string;
    supplierName: string;
    amount: string | number;
    paidAmount: string | number;
    balanceDue: string | number;
  } | null;
  supplierAccounts?: SupplierBankAccount[];
  onSuccess?: () => void;
}

function RecordPaymentInner({
  invoice,
  supplierAccounts,
  onClose,
  onSuccess,
}: {
  invoice: NonNullable<RecordPaymentDialogProps["invoice"]>;
  supplierAccounts?: SupplierBankAccount[];
  onClose: () => void;
  onSuccess?: () => void;
}) {

  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState<string>(
    Number(invoice.balanceDue) > 0 ? Number(invoice.balanceDue).toFixed(2) : ""
  );
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER">(
    "BANK_TRANSFER"
  );
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(getAddisAbabaTodayDateOnly());
  const [notes, setNotes] = useState("");

  const relevantAccounts =
    supplierAccounts && supplierAccounts.length > 0
      ? supplierAccounts.filter((acc) => {
          if (method === "BANK_TRANSFER") return acc.bankId !== "TELEBIRR";
          return false;
        })
      : [];

  const displayAccounts =
    relevantAccounts.length > 0
      ? relevantAccounts
      : method !== "CASH"
        ? (supplierAccounts ?? [])
        : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error("Payment amount must be greater than 0");
      return;
    }

    if (numAmount > Number(invoice.balanceDue)) {
      toast.error(`Payment cannot exceed balance of ${invoice.balanceDue} ETB`);
      return;
    }

    setLoading(true);

    try {
      const res = await recordSupplierPaymentAction({
        supplierInvoiceId: invoice.id,
        amount: numAmount,
        method,
        reference: reference.trim() || undefined,
        paidAt: new Date(paidAt),
        notes: notes.trim() || undefined,
      });

      if (res?.validationErrors) {
        toast.error("Please correct the form errors");
        setLoading(false);
        return;
      }

      toast.success("Payment recorded successfully");
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record payment"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="border-border bg-muted/30 space-y-1 rounded-md border p-3 text-xs">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Supplier:</span>
          <span className="text-foreground font-semibold">
            {invoice.supplierName}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Invoice #:</span>
          <span className="text-foreground font-semibold">
            {invoice.invoiceNo}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Remaining Balance:</span>
          <span className="text-primary font-bold">
            {formatETB(invoice.balanceDue)}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="payment-amount" className="block text-xs" required>
              {"Payment Amount (ETB)"}
            </Label>
            <Input
              id="payment-amount"
              type="number"
              step="0.01"
              min="0.01"
              max={Number(invoice.balanceDue)}
              placeholder="0.00"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 text-sm"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="payment-method" className="block text-xs" required>
              {"Payment Method"}
            </Label>
            <Select
              value={method}
              onValueChange={(val) => {
                if (val) setMethod(val as "CASH" | "BANK_TRANSFER");
              }}
            >
              <SelectTrigger id="payment-method" className="h-10 w-full text-sm">
                <SelectValue>
                  {method === "BANK_TRANSFER"
                    ? "Bank Transfer"
                    : "Cash"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BANK_TRANSFER">
                  {"Bank Transfer"}
                </SelectItem>
                <SelectItem value="CASH">{"Cash"}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {displayAccounts.length > 0 && (
          <div className="space-y-1.5 rounded-md border border-primary/20 bg-primary/5 p-2.5 text-xs">
            <span className="font-semibold text-primary">
              Supplier Bank Account(s):
            </span>
            <div className="space-y-1 pt-0.5">
              {displayAccounts.map((acc) => {
                const bank = SUPPLIER_BANK_OPTIONS.find((b) => b.id === acc.bankId);
                return (
                  <div key={acc.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted-foreground">
                      <strong className="text-foreground">{bank?.shortName || bank?.name || acc.bankName || acc.bankId}:</strong>{" "}
                      <span className="font-mono font-medium text-foreground">{acc.accountNumber}</span>
                      {acc.accountHolder ? ` (${acc.accountHolder})` : ""}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px] text-primary hover:text-primary"
                      onClick={() => {
                        navigator.clipboard.writeText(acc.accountNumber);
                        toast.success(`Copied ${acc.accountNumber} to clipboard`);
                      }}
                    >
                      <Copy className="mr-1 h-3 w-3" />
                      Copy
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="payment-ref">{"Payment Reference"}</Label>
            <Input
              id="payment-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Check / TX / Ref #"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="paid-at" required>{"Payment Date"}</Label>
            <DatePicker
              id="paid-at"
              required
              value={paidAt}
              onChange={setPaidAt}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="payment-notes">Notes</Label>
          <Input
            id="payment-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Bank warehouse, memo, etc."
          />
        </div>

        <DialogFooter className="mt-4 flex justify-end gap-2">
          <Button type="submit" disabled={loading}>
            {loading ? "Loading..." : "Save"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            {"Cancel"}
          </Button>
        </DialogFooter>
      </form>
    </div>
  );
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoice,
  supplierAccounts,
  onSuccess,
}: RecordPaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Supplier Payment</DialogTitle>
        </DialogHeader>

        {open && invoice && (
          <RecordPaymentInner
            key={invoice.id}
            invoice={invoice}
            supplierAccounts={supplierAccounts}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
