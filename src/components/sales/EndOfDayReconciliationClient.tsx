"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Printer, CheckCircle2, AlertTriangle } from "lucide-react";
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
import { formatETB } from "@/lib/money";

export interface ReconciliationCashRow {
  id: string;
  number: string;
  customerName: string;
  amount: number;
}

export interface ReconciliationBankRow {
  id: string;
  number: string;
  bankName: string;
  accountNumber: string;
  reference: string;
  customerName: string;
  amount: number;
}

export interface ReconciliationCreditRow {
  id: string;
  number: string;
  customerName: string;
  customerPhone: string;
  amount: number;
}

export interface RepReconciliationSummaryRow {
  id: string;
  name: string;
  count: number;
  cash: number;
  bank: number;
  credit: number;
  total: number;
}

interface EndOfDayReconciliationClientProps {
  companyName: string;
  selectedDate: string;
  selectedRepId: string;
  selectedRepName: string;
  salesReps: Array<{ id: string; name: string }>;
  canSwitchRep: boolean;
  cashRows: ReconciliationCashRow[];
  bankRows: ReconciliationBankRow[];
  creditRows: ReconciliationCreditRow[];
  totalSalesValue: number;
  repSummaryRows?: RepReconciliationSummaryRow[];
}

export function EndOfDayReconciliationClient({
  companyName,
  selectedDate,
  selectedRepId,
  selectedRepName,
  salesReps,
  canSwitchRep,
  cashRows,
  bankRows,
  creditRows,
  totalSalesValue,
  repSummaryRows = [],
}: EndOfDayReconciliationClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const totalCashA = cashRows.reduce((sum, r) => sum + r.amount, 0);
  const totalBankB = bankRows.reduce((sum, r) => sum + r.amount, 0);
  const totalCreditD = creditRows.reduce((sum, r) => sum + r.amount, 0);

  const [actualCashInput, setActualCashInput] = useState<string>(
    totalCashA.toFixed(2)
  );
  const [docRefNo, setDocRefNo] = useState<string>("");
  const [machineNo, setMachineNo] = useState<string>("");
  const [explanation, setExplanation] = useState<string>("");
  const [takeoverName, setTakeoverName] = useState<string>("");
  const [preparedByName, setPreparedByName] = useState<string>("");

  const actualCash = Number.isFinite(Number(actualCashInput))
    ? Number(actualCashInput)
    : 0;
  const totalCollectionC = actualCash + totalBankB;
  const totalCashAndCreditE = totalCollectionC + totalCreditD;
  const varianceG = totalCashAndCreditE - totalSalesValue;

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <div className="space-y-6">
      {/* Filter Controls (hidden when printing) */}
      <div className="bg-card flex flex-wrap items-end justify-between gap-4 rounded-xl border p-4 print:hidden">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="recon-date" className="text-xs">
              Reconciliation Date
            </Label>
            <Input
              id="recon-date"
              type="date"
              value={selectedDate}
              onChange={(e) => updateFilter("date", e.target.value)}
              className="h-9 w-44"
              disabled={isPending}
            />
          </div>

          {canSwitchRep && (
            <div className="space-y-1.5">
              <Label htmlFor="recon-rep" className="text-xs">
                Sales Representative
              </Label>
              <Select
                value={selectedRepId}
                onValueChange={(v) => {
                  if (v) updateFilter("soldById", v);
                }}
              >
                <SelectTrigger id="recon-rep" className="h-9 w-56">
                  <SelectValue placeholder="Select sales rep">
                    <span>{selectedRepName || "Select sales rep"}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      {rep.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => window.print()}
          className="gap-2"
        >
          <Printer className="h-4 w-4" />
          Print Reconciliation Form
        </Button>
      </div>

      {/* Per-Sales-Rep Summary Table (hidden when printing) */}
      {canSwitchRep && repSummaryRows.length > 0 && (
        <section className="bg-card overflow-hidden rounded-xl border print:hidden">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">
              Sales Representatives Overview ({selectedDate})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-2.5">Sales Rep</th>
                  <th className="px-4 py-2.5 text-center">Invoices</th>
                  <th className="px-4 py-2.5 text-right">Cash (A)</th>
                  <th className="px-4 py-2.5 text-right">Bank (B)</th>
                  <th className="px-4 py-2.5 text-right">Collection (C)</th>
                  <th className="px-4 py-2.5 text-right">Credit (D)</th>
                  <th className="px-4 py-2.5 text-right">Total Sales (F)</th>
                  <th className="px-4 py-2.5 text-right">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {repSummaryRows.map((rep) => {
                  const isSelected = rep.id === selectedRepId;
                  return (
                    <tr
                      key={rep.id}
                      className={
                        isSelected
                          ? "bg-primary/5 font-medium"
                          : "hover:bg-muted/30"
                      }
                    >
                      <td className="px-4 py-2.5">{rep.name}</td>
                      <td className="px-4 py-2.5 text-center font-mono">
                        {rep.count}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {formatETB(rep.cash)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">
                        {formatETB(rep.bank)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {formatETB(rep.cash + rep.bank)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-amber-600 dark:text-amber-400">
                        {formatETB(rep.credit)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {formatETB(rep.total)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? "default" : "outline"}
                          onClick={() => updateFilter("soldById", rep.id)}
                          disabled={isPending || isSelected}
                        >
                          {isSelected ? "Viewing" : "Open Form"}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Printable Reconciliation Sheet */}
      <div className="bg-card space-y-6 rounded-xl border p-6 print:border-0 print:p-0 print:shadow-none">
        {/* Form Header */}
        <div className="border-b pb-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                {companyName}
              </p>
              <h2 className="text-lg font-bold tracking-tight">
                Daily Sales &amp; Cash Reconciliation Form
              </h2>
            </div>
            <div className="text-left text-sm sm:text-right">
              <div>
                <span className="text-muted-foreground">Date: </span>
                <span className="font-mono font-semibold">{selectedDate}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Salesperson: </span>
                <span className="font-semibold">{selectedRepName}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="recon-doc-ref" className="text-xs">
                Sales Summary Document Ref. No.
              </Label>
              <Input
                id="recon-doc-ref"
                value={docRefNo}
                onChange={(e) => setDocRefNo(e.target.value)}
                placeholder="e.g. Z-0042 / Summary Ref"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="recon-machine-no" className="text-xs">
                Machine No. / Cash Register ID
              </Label>
              <Input
                id="recon-machine-no"
                value={machineNo}
                onChange={(e) => setMachineNo(e.target.value)}
                placeholder="e.g. REG-001"
                className="h-8 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Section A: Cash Collection Details */}
        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            A. Cash Collection Details
          </h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="w-12 px-3 py-2">#</th>
                  <th className="px-3 py-2">Description / Invoice</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Amount (ETB)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {cashRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="text-muted-foreground px-3 py-4 text-center text-xs"
                    >
                      No cash sales recorded for this date.
                    </td>
                  </tr>
                ) : (
                  cashRows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-mono text-xs">{idx + 1}</td>
                      <td className="px-3 py-2 font-mono text-xs font-medium">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </td>
                      <td className="px-3 py-2 text-xs">{row.customerName}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs">
                        {formatETB(row.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-muted/30 border-t font-semibold">
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-xs">
                    Expected Cash Collected (System)
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {formatETB(totalCashA)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-3 py-2 text-xs">
                    Actual Cash Handed Over (A)
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={actualCashInput}
                      onChange={(e) => setActualCashInput(e.target.value)}
                      className="ml-auto h-8 w-40 text-right font-mono text-sm font-bold"
                    />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Section B: Bank / Telebirr Transfer Details */}
        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            B. Bank / Telebirr Transfer Details
          </h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="w-12 px-3 py-2">NO</th>
                  <th className="px-3 py-2">Bank Name</th>
                  <th className="px-3 py-2">Account Number</th>
                  <th className="px-3 py-2">Invoice / Ref</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2 text-right">Amount (ETB)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bankRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="text-muted-foreground px-3 py-4 text-center text-xs"
                    >
                      No bank or Telebirr transfers recorded for this date.
                    </td>
                  </tr>
                ) : (
                  bankRows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-mono text-xs">{idx + 1}</td>
                      <td className="px-3 py-2 text-xs font-medium">
                        {row.bankName}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.accountNumber}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                        {row.reference ? ` (${row.reference})` : ""}
                      </td>
                      <td className="px-3 py-2 text-xs">{row.customerName}</td>
                      <td className="px-3 py-2 text-right font-mono text-xs">
                        {formatETB(row.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-muted/30 border-t font-semibold">
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-xs">
                    Total Bank Transfer (B)
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {formatETB(totalBankB)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="px-3 py-2 text-xs">
                    Total Collection (Cash + Bank Transfer) [C = A + B]
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {formatETB(totalCollectionC)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Section D: Credit Sales */}
        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide">
            D. Credit Sales
          </h3>
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="w-12 px-3 py-2">NO</th>
                  <th className="px-3 py-2">Customer Name</th>
                  <th className="px-3 py-2">Invoice No.</th>
                  <th className="px-3 py-2">Customer Phone #</th>
                  <th className="px-3 py-2 text-right">Amount (ETB)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {creditRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="text-muted-foreground px-3 py-4 text-center text-xs"
                    >
                      No credit sales recorded for this date.
                    </td>
                  </tr>
                ) : (
                  creditRows.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-mono text-xs">{idx + 1}</td>
                      <td className="px-3 py-2 text-xs font-medium">
                        {row.customerName}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.customerPhone || "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-xs">
                        {formatETB(row.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-muted/30 border-t font-semibold">
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-xs">
                    Total Credit Sales (D)
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-sm">
                    {formatETB(totalCreditD)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Summary & Shortage / Overage */}
        <section className="rounded-lg border p-4 space-y-3 bg-muted/20">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">
              Total Cash Collection + Credit Sales [E = C + D]
            </span>
            <span className="font-mono font-bold">
              {formatETB(totalCashAndCreditE)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">
              Total Sales Value (from Sales Summary) (F)
            </span>
            <span className="font-mono font-bold">
              {formatETB(totalSalesValue)}
            </span>
          </div>
          <div className="flex items-center justify-between border-t pt-3 text-base">
            <span className="font-bold">Shortage / Overage [G = E - F]</span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono font-bold ${
                Math.abs(varianceG) < 0.01
                  ? "text-emerald-600 dark:text-emerald-400"
                  : varianceG < 0
                    ? "text-destructive"
                    : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {Math.abs(varianceG) < 0.01 ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <AlertTriangle className="h-4 w-4" />
              )}
              {formatETB(varianceG)}
              {Math.abs(varianceG) < 0.01
                ? " (Balanced)"
                : varianceG < 0
                  ? " (Shortage)"
                  : " (Overage)"}
            </span>
          </div>

          <div className="space-y-1.5 pt-2">
            <Label htmlFor="recon-explanation" className="text-xs font-semibold">
              Explanations for Shortage / Overage
            </Label>
            <textarea
              id="recon-explanation"
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explain any cash variance, bank delay, or adjustment..."
              className="border-input bg-background w-full rounded-md border px-3 py-2 text-xs"
            />
          </div>
        </section>

        {/* Signatures & Verification */}
        <section className="border-t pt-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Signatures &amp; Verification
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-xs font-medium">
                Cash Handover Person (Salesperson)
              </p>
              <p className="text-muted-foreground text-xs">{selectedRepName}</p>
              <div className="border-b pt-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium">Cash Takeover Person</p>
              <Input
                value={takeoverName}
                onChange={(e) => setTakeoverName(e.target.value)}
                placeholder="Name"
                className="h-7 text-xs print:border-0 print:px-0"
              />
              <div className="border-b pt-4" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium">Prepared By</p>
              <Input
                value={preparedByName}
                onChange={(e) => setPreparedByName(e.target.value)}
                placeholder="Name"
                className="h-7 text-xs print:border-0 print:px-0"
              />
              <div className="border-b pt-4" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium">Supervisor</p>
              <p className="text-muted-foreground text-xs">Signature</p>
              <div className="border-b pt-6" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
