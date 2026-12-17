"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Landmark,
  Lock,
  Save,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  createSalesCashReconciliation,
  submitCashDeclaration,
  verifyAndCloseReconciliation,
} from "@/features/sales/reconciliation-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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

export interface ReconciliationStaffOption {
  id: string;
  name: string;
  image: string | null;
}

interface ReconciliationDetailClientProps {
  mode?: "create" | "view";
  reconciliationId?: string;
  status?: "OPEN" | "SUBMITTED" | "RECONCILED";
  declaredCash?: number | null;
  submittedAtIso?: string | null;
  countedCash?: number | null;
  docRefNo?: string;
  machineNo?: string;
  storeKeeperId?: string;
  notes?: string;
  reconciledByName?: string | null;
  reconciledAtIso?: string | null;
  canDeclareCash?: boolean;
  canVerify?: boolean;
  selectedDate: string;
  salesRepId: string;
  salesRepName: string;
  salesRepImage: string | null;
  salesReps?: ReconciliationStaffOption[];
  storeKeepers?: ReconciliationStaffOption[];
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
    <Avatar className="size-6 rounded-full">
      <AvatarImage
        src={image ?? undefined}
        alt={name}
        className="rounded-full object-cover"
      />
      <AvatarFallback className="rounded-full text-[11px]">
        {name.trim().charAt(0).toUpperCase() || "S"}
      </AvatarFallback>
    </Avatar>
  );
}

export function ReconciliationDetailClient({
  mode = "view",
  reconciliationId,
  status = "OPEN",
  declaredCash = null,
  submittedAtIso = null,
  countedCash = null,
  docRefNo: initialDocRefNo = "",
  machineNo: initialMachineNo = "",
  storeKeeperId: initialStoreKeeperId = "",
  notes: initialNotes = "",
  reconciledByName = null,
  reconciledAtIso = null,
  canDeclareCash = false,
  canVerify = false,
  selectedDate,
  salesRepId,
  salesRepName,
  salesRepImage,
  salesReps = [],
  storeKeepers = [],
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

  const isLocked = mode === "view" && status === "RECONCILED";
  const canEditFields =
    mode === "create" || (!isLocked && (canDeclareCash || canVerify));
  const bankTotal = bankSummary.reduce((sum, b) => sum + b.amount, 0);

  const [actualCashInput, setActualCashInput] = useState<string>(
    (countedCash ?? declaredCash ?? cashCollected).toFixed(2)
  );
  const [docRefNo, setDocRefNo] = useState<string>(initialDocRefNo);
  const [machineNo, setMachineNo] = useState<string>(initialMachineNo);
  const [explanation, setExplanation] = useState<string>(initialNotes);
  const [storeKeeperId, setStoreKeeperId] = useState<string>(
    initialStoreKeeperId || storeKeepers[0]?.id || ""
  );

  const selectedStoreKeeper =
    storeKeepers.find((k) => k.id === storeKeeperId) ?? storeKeepers[0] ?? null;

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

  const handleDeclareCash = async () => {
    if (!reconciliationId) return;
    setIsSaving(true);
    try {
      const res = await submitCashDeclaration({
        reconciliationId,
        declaredCash: actualCash,
        docRefNo: docRefNo.trim() || undefined,
        machineNo: machineNo.trim() || undefined,
        notes: explanation.trim() || undefined,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Cash declaration submitted for Store Keeper verification");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to submit cash declaration"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyAndClose = async () => {
    if (!reconciliationId) return;
    setIsSaving(true);
    try {
      const res = await verifyAndCloseReconciliation({
        reconciliationId,
        countedCash: actualCash,
        docRefNo: docRefNo.trim() || undefined,
        machineNo: machineNo.trim() || undefined,
        notes: explanation.trim() || undefined,
      });
      if (res && "error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Cash reconciliation verified and closed");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to verify reconciliation"
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {mode === "view" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge
              variant={
                isLocked
                  ? "default"
                  : status === "SUBMITTED"
                    ? "warning"
                    : "secondary"
              }
              className="gap-1"
            >
              {isLocked ? (
                <>
                  <Lock className="size-3" />
                  Verified &amp; Closed
                </>
              ) : status === "SUBMITTED" ? (
                "Pending Store Keeper Verification"
              ) : (
                "Open"
              )}
            </Badge>
            {status === "SUBMITTED" && declaredCash != null && (
              <span className="text-muted-foreground text-xs">
                Rep declared{" "}
                <strong className="font-mono text-foreground">
                  {formatETB(declaredCash)}
                </strong>
                {submittedAtIso
                  ? ` on ${new Date(submittedAtIso).toLocaleString()}`
                  : ""}
              </span>
            )}
            {isLocked && reconciledByName && (
              <span className="text-muted-foreground text-xs">
                Verified by {reconciledByName}
                {reconciledAtIso
                  ? ` on ${new Date(reconciledAtIso).toLocaleString()}`
                  : ""}
              </span>
            )}
          </div>
        </div>
      )}
      {/* Card 1: Reconciliation & Salesperson Details (2 fields per row) */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="text-primary size-4" />
            <span>Reconciliation &amp; Salesperson Details</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
          {/* Row 1: Date | Sales Representative */}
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
                triggerClassName="h-11 rounded-full border border-input bg-transparent px-4 shadow-2xs"
              />
            ) : (
              <div className="border-input flex h-11 items-center rounded-full border bg-transparent px-4 font-mono text-sm shadow-2xs">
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
                <SelectTrigger id="recon-rep" className="border-input !h-11 w-full rounded-full bg-transparent px-4 shadow-2xs">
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
              <div className="border-input flex h-11 items-center gap-2 rounded-full border bg-transparent px-4 text-sm font-medium shadow-2xs">
                <StaffCircularAvatar
                  name={salesRepName}
                  image={salesRepImage}
                />
                <span>{salesRepName}</span>
              </div>
            )}
          </div>

          {/* Row 2: Sales Summary Document Ref. No. | Machine No. / Cash Register ID */}
          <div className="space-y-1.5">
            <Label htmlFor="recon-doc-ref" className="text-xs">
              Sales Summary Document Ref. No.
            </Label>
            <Input
              id="recon-doc-ref"
              value={docRefNo}
              onChange={(e) => setDocRefNo(e.target.value)}
              placeholder="e.g. Z-0042 / Summary Ref"
              disabled={!canEditFields || isSaving}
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
              disabled={!canEditFields || isSaving}
            />
          </div>

          {/* Row 3: Cash Handover Person | Cash Takeover Person */}
          <div className="space-y-1.5">
            <Label className="text-xs">Cash Handover Person</Label>
            <div className="border-input flex h-11 items-center gap-2 rounded-full border bg-transparent px-4 text-sm font-medium shadow-2xs">
              <StaffCircularAvatar name={salesRepName} image={salesRepImage} />
              <span>{salesRepName}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="recon-storekeeper" className="text-xs">
              Cash Takeover Person
            </Label>
            {storeKeepers.length > 0 ? (
              <Select
                value={selectedStoreKeeper?.id ?? ""}
                onValueChange={(v) => setStoreKeeperId(v ?? "")}
                disabled={!canVerify || isSaving}
              >
                <SelectTrigger id="recon-storekeeper" className="border-input !h-11 w-full rounded-full bg-transparent px-4 shadow-2xs">
                  <SelectValue placeholder="Select store keeper">
                    {selectedStoreKeeper ? (
                      <div className="flex items-center gap-2">
                        <StaffCircularAvatar
                          name={selectedStoreKeeper.name}
                          image={selectedStoreKeeper.image}
                        />
                        <span>{selectedStoreKeeper.name}</span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">
                        Select store keeper
                      </span>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {storeKeepers.map((sk) => (
                    <SelectItem key={sk.id} value={sk.id}>
                      <div className="flex items-center gap-2">
                        <StaffCircularAvatar name={sk.name} image={sk.image} />
                        <span>{sk.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <div className="border-input text-muted-foreground flex h-11 items-center rounded-full border bg-transparent px-4 text-sm shadow-2xs">
                Warehouse Storekeeper
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Card 2: Cash Collection Details */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Banknote className="size-4 text-emerald-600" />
            <span>Cash Collection Details</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {cashRows.length === 0 ? (
            <div className="bg-card p-6">
              <TableEmptyState title="No cash sales recorded for this date." />
            </div>
          ) : (
            <div className="bg-card overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40 text-muted-foreground">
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
                <TableBody className="bg-card">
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

          {/* Totals below the divider (label left, ETB amount right) */}
          <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
            <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Total Cash Collected
            </span>
            <span className="text-primary font-mono text-base font-bold">
              {formatETB(cashCollected)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Card 3: Bank / Telebirr Transfer Details */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="size-4 text-blue-600" />
            <span>Bank / Telebirr Transfer Details</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="bg-card overflow-x-auto">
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
              <TableBody className="bg-card">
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
              <div className="bg-muted/40 text-muted-foreground border-b px-4 py-2 text-xs font-semibold uppercase">
                Transfer Invoices ({bankRows.length})
              </div>
              <div className="bg-card overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40 text-muted-foreground">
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
                  <TableBody className="bg-card">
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

          {/* Totals below the divider (label left, ETB amount right) */}
          <div className="bg-muted/40 space-y-2 border-t px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Total Bank Transfer
              </span>
              <span className="font-mono text-base font-bold">
                {formatETB(bankTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t pt-2">
              <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Total Collection (Cash + Bank Transfer)
              </span>
              <span className="text-primary font-mono text-base font-bold">
                {formatETB(totalCollection)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Card 4: Credit Sales */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCard className="size-4 text-amber-600" />
            <span>Credit Sales</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {creditRows.length === 0 ? (
            <div className="bg-card p-6">
              <TableEmptyState title="No credit sales recorded for this date." />
            </div>
          ) : (
            <div className="bg-card overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40 text-muted-foreground">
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
                <TableBody className="bg-card">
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

          {/* Totals below the divider (label left, ETB amount right) */}
          <div className="bg-muted/40 flex items-center justify-between border-t px-4 py-3">
            <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
              Total Credit Sales
            </span>
            <span className="text-primary font-mono text-base font-bold">
              {formatETB(creditCollected)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Card 5: Reconciliation Summary & Verification (No Signatures) */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck className="text-primary size-4" />
            <span>Reconciliation Summary &amp; Verification</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 p-6 pb-0">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="recon-actual-cash" className="text-xs">
                {canDeclareCash
                  ? "Cash You Are Handing Over (ETB)"
                  : "Actual Physical Cash Counted (ETB)"}
              </Label>
              <Input
                id="recon-actual-cash"
                type="number"
                step="0.01"
                min="0"
                value={actualCashInput}
                onChange={(e) => setActualCashInput(e.target.value)}
                disabled={!canEditFields || isSaving}
                className="font-mono font-bold"
              />
              {declaredCash != null && canVerify && (
                <p className="text-muted-foreground text-[11px]">
                  Sales rep declared:{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {formatETB(declaredCash)}
                  </span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="recon-explanation" className="text-xs">
                Explanations for Shortage / Overage
              </Label>
              <Input
                id="recon-explanation"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                disabled={!canEditFields || isSaving}
                placeholder="Explain any cash variance, bank delay, or adjustment..."
              />
            </div>
          </div>

          <div className="bg-muted/40 -mx-6 space-y-2 border-t px-6 py-4 text-sm">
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

            {mode === "view" && !isLocked && canDeclareCash && (
              <div className="flex justify-end border-t pt-4">
                <Button
                  type="button"
                  onClick={handleDeclareCash}
                  disabled={isSaving || isPending}
                  className="gap-2"
                >
                  <Save className="size-4" />
                  {isSaving
                    ? "Submitting..."
                    : status === "SUBMITTED"
                      ? "Update Cash Declaration"
                      : "Submit Cash Declaration"}
                </Button>
              </div>
            )}

            {mode === "view" && !isLocked && canVerify && (
              <div className="flex justify-end border-t pt-4">
                <Button
                  type="button"
                  onClick={handleVerifyAndClose}
                  disabled={isSaving || isPending}
                  className="gap-2"
                >
                  <ShieldCheck className="size-4" />
                  {isSaving ? "Verifying..." : "Verify & Close Reconciliation"}
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
