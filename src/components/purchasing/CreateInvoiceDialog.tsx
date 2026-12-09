"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { createSupplierInvoiceAction } from "@/features/purchasing/actions";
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
import { DatePicker } from "@/components/shared/DatePicker";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";
import {
  getAddisAbabaToday,
  getAddisAbabaTodayDateOnly,
} from "@/lib/calendar/date-utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormSupplier } from "./PurchaseOrderForm";

export interface CreateInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;
  supplierId?: string;
  suppliers?: FormSupplier[];
  supplierInvoiceNo?: string;
  goodsReceiptId?: string | null;
  prefilledAmount?: number;
  paymentTermsDays?: number;
  onSuccess?: () => void;
}

function CreateInvoiceInner({
  warehouseId,
  supplierId: initialSupplierId = "",
  suppliers = [],
  supplierInvoiceNo = "",
  goodsReceiptId = null,
  prefilledAmount = 0,
  paymentTermsDays = 30,
  onClose,
  onSuccess,
}: Omit<CreateInvoiceDialogProps, "open" | "onOpenChange"> & {
  onClose: () => void;
}) {

  const [loading, setLoading] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] =
    useState(initialSupplierId);
  const [invoiceNo, setInvoiceNo] = useState(supplierInvoiceNo);
  const [invoiceDate, setInvoiceDate] = useState(
    getAddisAbabaTodayDateOnly
  );

  const [dueDate, setDueDate] = useState(() => {
    const d = getAddisAbabaToday();
    d.setUTCDate(d.getUTCDate() + (paymentTermsDays || 30));
    return d.toISOString().split("T")[0];
  });

  const [amount, setAmount] = useState<string>(
    prefilledAmount > 0 ? String(prefilledAmount) : ""
  );
  const [notes, setNotes] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierId) {
      toast.error("Please select a supplier");
      return;
    }
    if (!invoiceNo.trim()) {
      toast.error("Invoice number is required");
      return;
    }
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error("Invoice amount must be greater than 0");
      return;
    }

    setLoading(true);

    try {
      const res = await createSupplierInvoiceAction({
        warehouseId,
        supplierId: selectedSupplierId,
        invoiceNo: invoiceNo.trim(),
        invoiceDate: new Date(invoiceDate),
        dueDate: dueDate ? new Date(dueDate) : null,
        amount: numAmount,
        goodsReceiptId: goodsReceiptId || undefined,
        notes: notes.trim() || undefined,
      });

      if (res?.validationErrors) {
        toast.error("Please correct the form errors");
        setLoading(false);
        return;
      }

      toast.success("Supplier invoice created successfully");
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to create invoice"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!goodsReceiptId && suppliers.length > 0 && (
        <div className="space-y-1">
          <Label htmlFor="supplier-select" required>Supplier</Label>
          <Select
            value={selectedSupplierId}
            onValueChange={(val) => {
              const strVal = val ?? "";
              setSelectedSupplierId(strVal);
              const found = suppliers.find((s) => s.id === strVal);
              if (found && found.paymentTermsDays) {
                const d = new Date(`${invoiceDate}T00:00:00.000Z`);
                d.setUTCDate(d.getUTCDate() + found.paymentTermsDays);
                setDueDate(d.toISOString().split("T")[0]);
              }
            }}
          >
            <SelectTrigger id="supplier-select" className="w-full">
              <SelectValue placeholder="Select supplier...">
                {suppliers.find((supplier) => supplier.id === selectedSupplierId)?.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {suppliers.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="inv-no" required>{"Invoice Number"}</Label>
        <div className="flex items-center gap-1.5">
          <Input
            id="inv-no"
            required
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            placeholder="e.g. INV-2026-0042"
            className="min-w-0 flex-1"
          />
          <GenerateIdentifierButton
            kind="supplierInvoice"
            onGenerate={setInvoiceNo}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor="inv-date" required>{"Invoice Date"}</Label>
          <DatePicker
            id="inv-date"
            required
            value={invoiceDate}
            onChange={setInvoiceDate}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="due-date">{"Due Date"}</Label>
          <DatePicker
            id="due-date"
            minDate={invoiceDate}
            value={dueDate}
            onChange={setDueDate}
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="inv-amount" required>{"Invoice Amount"} (ETB)</Label>
        <Input
          id="inv-amount"
          type="number"
          step="0.01"
          min="0.01"
          required
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="inv-notes">Notes / Memo</Label>
        <Input
          id="inv-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Payment terms, PO reference, etc."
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
  );
}

export function CreateInvoiceDialog({
  open,
  onOpenChange,
  warehouseId,
  supplierId,
  suppliers = [],
  supplierInvoiceNo = "",
  goodsReceiptId = null,
  prefilledAmount = 0,
  paymentTermsDays = 30,
  onSuccess,
}: CreateInvoiceDialogProps) {

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{"New Invoice"}</DialogTitle>
        </DialogHeader>

        {open && (
          <CreateInvoiceInner
            key={`${goodsReceiptId || "direct"}-${supplierInvoiceNo || "new"}`}
            warehouseId={warehouseId}
            supplierId={supplierId}
            suppliers={suppliers}
            supplierInvoiceNo={supplierInvoiceNo}
            goodsReceiptId={goodsReceiptId}
            prefilledAmount={prefilledAmount}
            paymentTermsDays={paymentTermsDays}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
