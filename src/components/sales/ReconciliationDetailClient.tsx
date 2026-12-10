"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileText,
  Landmark,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { BankLogo } from "@/components/sales/BankAccountSelect";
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
  bankAccountId: string | null;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  reference: string;
  customerName: string;
  amount: number;
}

export interface ReconciliationBankAccountSummary {
  bankAccountId: string;
  bankName: string;
  accountNumber: string;
  amount: number;
}

export interface ReconciliationCreditRow {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  amount: number;
}

interface ReconciliationDetailClientProps {
  salesRepName: string;
  cashCollected: number;
  creditCollected: number;
  totalSales: number;
  cashRows: ReconciliationCashRow[];
  bankRows: ReconciliationBankRow[];
  bankSummary: ReconciliationBankAccountSummary[];
  creditRows: ReconciliationCreditRow[];
}

export function ReconciliationDetailClient({
  salesRepName,
  cashCollected,
  creditCollected,
  totalSales,
  cashRows,
  bankRows,
  bankSummary,
  creditRows,
}: ReconciliationDetailClientProps) {
  const bankTotal = bankSummary.reduce((sum, b) => sum + b.amount, 0);

  const [actualCashInput, setActualCashInput] = useState<string>(
    cashCollected.toFixed(2)
  );
  const [docRefNo, setDocRefNo] = useState<string>("");
  const [machineNo, setMachineNo] = useState<string>("");
  const [explanation, setExplanation] = useState<string>("");
  const [takeoverName, setTakeoverName] = useState<string>("");
  const [preparedByName, setPreparedByName] = useState<string>("");

  const actualCash = Number.isFinite(Number(actualCashInput))
    ? Number(actualCashInput)
    : 0;
  const totalCollectedAndCredit = actualCash + bankTotal + creditCollected;
  const variance = totalCollectedAndCredit - totalSales;

  return (
    <div className="space-y-6">
      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Cash Collected</span>
            <Banknote className="size-4 text-emerald-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatETB(cashCollected)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Bank Transfers</span>
            <Landmark className="size-4 text-blue-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
            {formatETB(bankTotal)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Credit Sales</span>
            <CreditCard className="size-4 text-amber-600" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
            {formatETB(creditCollected)}
          </p>
        </div>

        <div className="bg-card rounded-xl border p-4">
          <div className="text-muted-foreground flex items-center justify-between text-xs font-medium uppercase">
            <span>Total Sales</span>
            <FileText className="size-4" />
          </div>
          <p className="mt-1 font-mono text-2xl font-bold">
            {formatETB(totalSales)}
          </p>
        </div>
      </div>

      {/* Card 1: Reference & Register Metadata */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">Document &amp; Register Details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recon-doc-ref" className="text-xs">
              Sales Summary Document Ref. No.
            </Label>
            <Input
              id="recon-doc-ref"
              value={docRefNo}
              onChange={(e) => setDocRefNo(e.target.value)}
              placeholder="e.g. Z-0042 / Summary Ref"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="recon-machine-no" className="text-xs">
              Machine No. / Cash Register ID
            </Label>
            <Input
              id="recon-machine-no"
              value={machineNo}
              onChange={(e) => setMachineNo(e.target.value)}
              placeholder="e.g. REG-001"
            />
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Cash Collection Details */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span>Cash Collection Details</span>
            <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {formatETB(cashCollected)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {cashRows.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No cash sales recorded for this date." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                  <tr>
                    <th className="w-12 px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Invoice No.</th>
                    <th className="px-4 py-2.5">Customer</th>
                    <th className="px-4 py-2.5 text-right">Amount (ETB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {cashRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono text-xs">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs">{row.customerName}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                        {formatETB(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 3: Bank / Telebirr Transfer Details (with Bank Logos) */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span>Bank / Telebirr Transfer Details</span>
            <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
              {formatETB(bankTotal)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="w-12 px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Bank Name</th>
                  <th className="px-4 py-2.5">Account Number</th>
                  <th className="px-4 py-2.5 text-right">Amount (ETB)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {bankSummary.map((b, idx) => (
                  <tr key={b.bankAccountId}>
                    <td className="px-4 py-2.5 font-mono text-xs">{idx + 1}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5 font-medium">
                        <BankLogo bankName={b.bankName} />
                        <span>{b.bankName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      {b.accountNumber}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                      {formatETB(b.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {bankRows.length > 0 && (
            <div className="border-t">
              <div className="bg-muted/20 px-4 py-2 text-xs font-semibold uppercase text-muted-foreground">
                Transfer Invoices ({bankRows.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Invoice</th>
                      <th className="px-4 py-2.5">Customer</th>
                      <th className="px-4 py-2.5">Bank Account</th>
                      <th className="px-4 py-2.5">Reference</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {bankRows.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                          <Link
                            href={`/sales/${row.id}`}
                            className="text-primary hover:underline"
                          >
                            {row.number}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-xs">{row.customerName}</td>
                        <td className="px-4 py-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <BankLogo bankName={row.bankName} />
                            <div>
                              <div className="font-medium">{row.bankName}</div>
                              <div className="text-muted-foreground font-mono text-[11px]">
                                {row.accountNumber} ({row.accountHolder})
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.reference || "—"}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                          {formatETB(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 4: Credit Sales */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span>Credit Sales</span>
            <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-400">
              {formatETB(creditCollected)}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {creditRows.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No credit sales recorded for this date." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                  <tr>
                    <th className="w-12 px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Customer Name</th>
                    <th className="px-4 py-2.5">Invoice No.</th>
                    <th className="px-4 py-2.5">Customer Phone #</th>
                    <th className="px-4 py-2.5 text-right">Amount (ETB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {creditRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-mono text-xs">{idx + 1}</td>
                      <td className="px-4 py-2.5 text-xs font-medium">
                        <Link
                          href={`/customers/${row.customerId}`}
                          className="hover:underline"
                        >
                          {row.customerName}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {row.customerPhone || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                        {formatETB(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card 5: Cash Verification & Signatures */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">
            Cash Verification &amp; Signatures
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="recon-actual-cash" className="text-xs">
                Actual Physical Cash Handed Over (ETB)
              </Label>
              <Input
                id="recon-actual-cash"
                type="number"
                step="0.01"
                min="0"
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
                className="font-mono font-bold"
              />
            </div>

            <div className="flex flex-col justify-end rounded-lg border bg-muted/20 p-3">
              <span className="text-muted-foreground text-xs font-medium">
                Shortage / Overage
              </span>
              <span
                className={`mt-1 inline-flex items-center gap-1.5 font-mono text-base font-bold ${
                  Math.abs(variance) < 0.01
                    ? "text-emerald-600 dark:text-emerald-400"
                    : variance < 0
                      ? "text-destructive"
                      : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {Math.abs(variance) < 0.01 ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                {formatETB(variance)}
                {Math.abs(variance) < 0.01
                  ? " (Balanced)"
                  : variance < 0
                    ? " (Shortage)"
                    : " (Overage)"}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recon-explanation" className="text-xs">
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

          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <p className="text-xs font-medium">
                Cash Handover Person (Salesperson)
              </p>
              <p className="text-muted-foreground text-xs">{salesRepName}</p>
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
        </CardContent>
      </Card>
    </div>
  );
}
