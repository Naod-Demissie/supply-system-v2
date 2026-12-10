"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Save } from "lucide-react";
import { toast } from "sonner";
import { createSalesCashReconciliation } from "@/features/sales/reconciliation-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DatePicker } from "@/components/shared/DatePicker";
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

export interface ReconciliationRepOption {
  id: string;
  name: string;
  image: string | null;
}

interface ReconciliationDetailClientProps {
  mode?: "create" | "view";
  selectedDate: string;
  salesRepId: string;
  salesRepName: string;
  salesRepImage: string | null;
  salesReps?: ReconciliationRepOption[];
  canSwitchRep?: boolean;
  cashCollected: number;
  creditCollected: number;
  totalSales: number;
  cashRows: ReconciliationCashRow[];
  bankRows: ReconciliationBankRow[];
  bankSummary: ReconciliationBankAccountSummary[];
  creditRows: ReconciliationCreditRow[];
}

function StaffCircularAvatar({
  name,
  image,
}: {
  name: string;
  image: string | null;
}) {
  return (
    <Avatar className="size-7 rounded-full">
      <AvatarImage
        src={image ?? undefined}
        alt={name}
        className="rounded-full object-cover"
      />
      <AvatarFallback className="rounded-full text-xs">
        {name.trim().charAt(0).toUpperCase() || "S"}
      </AvatarFallback>
    </Avatar>
  );
}

export function ReconciliationDetailClient({
  mode = "view",
  selectedDate,
  salesRepId,
  salesRepName,
  salesRepImage,
  salesReps = [],
  canSwitchRep = false,
  cashCollected,
  creditCollected,
  totalSales,
  cashRows,
  bankRows,
  bankSummary,
  creditRows,
}: ReconciliationDetailClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isSaving, setIsSaving] = useState(false);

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
  const totalCollection = actualCash + bankTotal;
  const totalCashAndCredit = totalCollection + creditCollected;
  const variance = totalCashAndCredit - totalSales;

  const updateQuery = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`);
    });
  };

  const handleSaveReconciliation = async () => {
    if (!salesRepId || !selectedDate) return;
    setIsSaving(true);
    try {
      const res = await createSalesCashReconciliation({
        salesRepId,
        date: selectedDate,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Cash reconciliation saved");
      if (res && "id" in res && res.id) {
        router.push(`/sales/reconciliation/${res.id}`);
        router.refresh();
      } else {
        router.push("/sales/reconciliation");
        router.refresh();
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save reconciliation"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Card 1: Date, Sales Representative & Document Details */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">
            Reconciliation &amp; Salesperson Details
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="recon-date" className="text-xs">
              Date
            </Label>
            {mode === "create" ? (
              <DatePicker
                id="recon-date"
                value={selectedDate}
                onChange={(nextDate) => updateQuery("date", nextDate)}
                disabled={isPending || isSaving}
              />
            ) : (
              <div className="bg-muted/30 flex h-9 items-center rounded-md border px-3 font-mono text-sm">
                {selectedDate}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recon-rep" className="text-xs">
              Sales Representative
            </Label>
            {mode === "create" && canSwitchRep ? (
              <Select
                value={salesRepId}
                onValueChange={(v) => {
                  if (v) updateQuery("soldById", v);
                }}
              >
                <SelectTrigger id="recon-rep" className="h-9 w-full">
                  <SelectValue placeholder="Select sales rep">
                    <div className="flex items-center gap-2">
                      <StaffCircularAvatar
                        name={salesRepName}
                        image={salesRepImage}
                      />
                      <span>{salesRepName}</span>
                    </div>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      <div className="flex items-center gap-2">
                        <StaffCircularAvatar
                          name={rep.name}
                          image={rep.image}
                        />
                        <span>{rep.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="bg-muted/30 flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium">
                <StaffCircularAvatar
                  name={salesRepName}
                  image={salesRepImage}
                />
                <span>{salesRepName}</span>
              </div>
            )}
          </div>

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
          <CardTitle className="text-base">Cash Collection Details</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {cashRows.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No cash sales recorded for this date." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="w-12 px-4 py-2.5 text-xs font-semibold uppercase">
                      #
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                      Invoice No.
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                      Customer
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                      Amount (ETB)
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cashRows.map((row, idx) => (
                    <TableRow key={row.id}>
                      <TableCell className="px-4 py-2.5 font-mono text-xs">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </TableCell>
                      <TableCell className="px-4 py-2.5 text-xs">
                        {row.customerName}
                      </TableCell>
                      <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                        {formatETB(row.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Totals below the table (matching New Sale / Purchase style) */}
          <div className="flex justify-end border-t p-4">
            <div className="text-right">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Total Cash Collected
              </span>
              <div className="text-primary font-mono text-lg font-bold">
                {formatETB(cashCollected)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Bank / Telebirr Transfer Details */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">
            Bank / Telebirr Transfer Details
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="w-12 px-4 py-2.5 text-xs font-semibold uppercase">
                    No
                  </TableHead>
                  <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                    Bank Name
                  </TableHead>
                  <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                    Account Number
                  </TableHead>
                  <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                    Amount (ETB)
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bankSummary.map((b, idx) => (
                  <TableRow key={b.bankAccountId}>
                    <TableCell className="px-4 py-2.5 font-mono text-xs">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5 font-medium">
                        <BankLogo bankName={b.bankName} />
                        <span>{b.bankName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-2.5 font-mono text-xs">
                      {b.accountNumber}
                    </TableCell>
                    <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                      {formatETB(b.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {bankRows.length > 0 && (
            <div className="border-t">
              <div className="bg-muted/20 text-muted-foreground px-4 py-2 text-xs font-semibold uppercase">
                Transfer Invoices ({bankRows.length})
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                        Invoice
                      </TableHead>
                      <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                        Customer
                      </TableHead>
                      <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                        Bank Account
                      </TableHead>
                      <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                        Reference
                      </TableHead>
                      <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                        Amount
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bankRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                          <Link
                            href={`/sales/${row.id}`}
                            className="text-primary hover:underline"
                          >
                            {row.number}
                          </Link>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-xs">
                          {row.customerName}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <BankLogo bankName={row.bankName} />
                            <div>
                              <div className="font-medium">{row.bankName}</div>
                              <div className="text-muted-foreground font-mono text-[11px]">
                                {row.accountNumber} ({row.accountHolder})
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 font-mono text-xs">
                          {row.reference || "—"}
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                          {formatETB(row.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {/* Totals below the table */}
          <div className="flex flex-wrap justify-end gap-8 border-t p-4">
            <div className="text-right">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Total Bank Transfer
              </span>
              <div className="font-mono text-lg font-bold">
                {formatETB(bankTotal)}
              </div>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Total Collection (Cash + Bank Transfer)
              </span>
              <div className="text-primary font-mono text-lg font-bold">
                {formatETB(totalCollection)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 4: Credit Sales */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">Credit Sales</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {creditRows.length === 0 ? (
            <div className="p-6">
              <TableEmptyState title="No credit sales recorded for this date." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead className="w-12 px-4 py-2.5 text-xs font-semibold uppercase">
                      No
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                      Customer Name
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                      Invoice No.
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-xs font-semibold uppercase">
                      Customer Phone #
                    </TableHead>
                    <TableHead className="px-4 py-2.5 text-right text-xs font-semibold uppercase">
                      Amount (ETB)
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {creditRows.map((row, idx) => (
                    <TableRow key={row.id}>
                      <TableCell className="px-4 py-2.5 font-mono text-xs">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="px-4 py-2.5 text-xs font-medium">
                        <Link
                          href={`/customers/${row.customerId}`}
                          className="hover:underline"
                        >
                          {row.customerName}
                        </Link>
                      </TableCell>
                      <TableCell className="px-4 py-2.5 font-mono text-xs font-semibold">
                        <Link
                          href={`/sales/${row.id}`}
                          className="text-primary hover:underline"
                        >
                          {row.number}
                        </Link>
                      </TableCell>
                      <TableCell className="px-4 py-2.5 font-mono text-xs">
                        {row.customerPhone || "—"}
                      </TableCell>
                      <TableCell className="px-4 py-2.5 text-right font-mono text-xs font-semibold">
                        {formatETB(row.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Totals below the table */}
          <div className="flex justify-end border-t p-4">
            <div className="text-right">
              <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                Total Credit Sales
              </span>
              <div className="text-primary font-mono text-lg font-bold">
                {formatETB(creditCollected)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 5: Reconciliation Totals, Cash Verification & Signatures */}
      <Card>
        <CardHeader className="border-b pb-3">
          <CardTitle className="text-base">
            Reconciliation Summary &amp; Verification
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

            <div className="space-y-1.5">
              <Label htmlFor="recon-explanation" className="text-xs">
                Explanations for Shortage / Overage
              </Label>
              <Input
                id="recon-explanation"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Explain any cash variance, bank delay, or adjustment..."
              />
            </div>
          </div>

          {/* Summary Totals with Dividers (New Sale / Purchase style) */}
          <div className="flex justify-end border-t pt-4">
            <div className="w-full max-w-md space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Total Collection (Cash + Bank Transfer)
                </span>
                <span className="font-mono font-semibold">
                  {formatETB(totalCollection)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Credit Sales</span>
                <span className="font-mono font-semibold">
                  {formatETB(creditCollected)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t pt-2">
                <span className="font-medium">
                  Total Cash Collection + Credit Sales
                </span>
                <span className="font-mono font-bold">
                  {formatETB(totalCashAndCredit)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-medium">
                  Total Sales Value (from Sales Summary)
                </span>
                <span className="font-mono font-bold">
                  {formatETB(totalSales)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t pt-2">
                <span className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Shortage / Overage
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-mono text-lg font-bold ${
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
                </span>
              </div>
            </div>
          </div>

          {/* Signatures & Verification */}
          <div className="grid gap-4 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium">
                Cash Handover Person (Salesperson)
              </p>
              <div className="flex items-center gap-2">
                <StaffCircularAvatar
                  name={salesRepName}
                  image={salesRepImage}
                />
                <span className="text-muted-foreground text-xs">
                  {salesRepName}
                </span>
              </div>
              <div className="border-b pt-4" />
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

          {mode === "create" && (
            <div className="flex justify-end border-t pt-4">
              <Button
                type="button"
                onClick={handleSaveReconciliation}
                disabled={isSaving || isPending}
                className="gap-2"
              >
                <Save className="size-4" />
                {isSaving ? "Saving..." : "Save Reconciliation"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
