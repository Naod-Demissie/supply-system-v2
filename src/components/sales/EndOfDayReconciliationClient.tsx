"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Banknote, Check, Landmark, Printer, Wallet } from "lucide-react";
import { toast } from "sonner";
import { createSalesCashReconciliation } from "@/features/sales/reconciliation-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  image: string | null;
  count: number;
  cash: number;
  bank: number;
  credit: number;
  total: number;
}

interface SalesRepOption {
  id: string;
  name: string;
  image: string | null;
}

interface BankAccountOption {
  id: string;
  name: string;
  bankName: string | null;
  accountNumber: string | null;
}

interface EndOfDayReconciliationClientProps {
  companyName: string;
  selectedDate: string;
  selectedRepId: string;
  selectedRepName: string;
  salesReps: SalesRepOption[];
  bankAccounts: BankAccountOption[];
  canSwitchRep: boolean;
  canCreateReconciliation: boolean;
  cashRows: ReconciliationCashRow[];
  bankRows: ReconciliationBankRow[];
  creditRows: ReconciliationCreditRow[];
  totalSalesValue: number;
  repSummaryRows?: RepReconciliationSummaryRow[];
}

function StaffAvatar({ name, image }: { name: string; image: string | null }) {
  return (
    <Avatar size="sm" className="size-7">
      <AvatarImage src={image ?? undefined} alt="" />
      <AvatarFallback>{name.trim().charAt(0).toUpperCase() || "S"}</AvatarFallback>
    </Avatar>
  );
}

export function EndOfDayReconciliationClient({
  companyName,
  selectedDate,
  selectedRepId,
  selectedRepName,
  salesReps,
  bankAccounts,
  canSwitchRep,
  canCreateReconciliation,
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const cashTotal = cashRows.reduce((sum, row) => sum + row.amount, 0);
  const creditTotal = creditRows.reduce((sum, row) => sum + row.amount, 0);
  const bankTotals = new Map<string, number>();
  for (const row of bankRows) {
    const key = row.bankAccountId ?? "unassigned";
    bankTotals.set(key, (bankTotals.get(key) ?? 0) + row.amount);
  }
  const configuredBankAccounts = bankAccounts.map((account) => ({
    id: account.id,
    name: account.name,
    bankName: account.bankName || account.name,
    accountNumber: account.accountNumber || "—",
    amount: bankTotals.get(account.id) ?? 0,
  }));
  const configuredAccountIds = new Set(bankAccounts.map((account) => account.id));
  const historicalBankAccounts = Array.from(
    bankRows.reduce((accounts, row) => {
      if (!row.bankAccountId || configuredAccountIds.has(row.bankAccountId)) return accounts;
      const current = accounts.get(row.bankAccountId);
      accounts.set(row.bankAccountId, {
        id: row.bankAccountId,
        name: row.bankName,
        bankName: row.bankName,
        accountNumber: row.accountNumber,
        amount: (current?.amount ?? 0) + row.amount,
      });
      return accounts;
    }, new Map<string, { id: string; name: string; bankName: string; accountNumber: string; amount: number }>())
  ).map(([, account]) => account);
  const bankCardAccounts = [...configuredBankAccounts, ...historicalBankAccounts];
  const unassignedBankTotal = bankTotals.get("unassigned") ?? 0;
  const selectedRep = salesReps.find((rep) => rep.id === selectedRepId);

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`));
  };

  const handleCreate = async () => {
    setIsSaving(true);
    try {
      const result = await createSalesCashReconciliation({
        salesRepId: selectedRepId,
        date: selectedDate,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Cash reconciliation record created.");
      setDialogOpen(false);
    } catch (error) {
      console.error("Failed to create cash reconciliation", error);
      toast.error("Could not create the cash reconciliation record.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="recon-date" className="text-xs">Reconciliation Date</Label>
            <Input
              id="recon-date"
              type="date"
              value={selectedDate}
              onChange={(event) => updateFilter("date", event.target.value)}
              className="h-9 w-44"
              disabled={isPending}
            />
          </div>
          {canSwitchRep && (
            <div className="space-y-1.5">
              <Label htmlFor="recon-rep" className="text-xs">Sales Representative</Label>
              <Select
                value={selectedRepId}
                onValueChange={(value) => {
                  if (value) updateFilter("soldById", value);
                }}
              >
                <SelectTrigger id="recon-rep" className="h-9 w-60">
                  <SelectValue placeholder="Select sales rep">
                    {selectedRep && (
                      <span className="flex min-w-0 items-center gap-2">
                        <StaffAvatar name={selectedRep.name} image={selectedRep.image} />
                        <span className="truncate">{selectedRep.name}</span>
                      </span>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      <span className="flex items-center gap-2">
                        <StaffAvatar name={rep.name} image={rep.image} />
                        <span>{rep.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {canCreateReconciliation && (
            <Button
              type="button"
              onClick={() => setDialogOpen(true)}
              disabled={!selectedRepId || isPending}
              className="gap-2"
            >
              <Check className="size-4" />
              Create Cash Reconciliation
            </Button>
          )}
        </div>
        <Button type="button" variant="outline" onClick={() => window.print()} className="gap-2">
          <Printer className="size-4" />
          Print Overview
        </Button>
      </div>

      {canSwitchRep ? (
        <section className="bg-card overflow-hidden rounded-lg border">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Sales Representatives Overview · {selectedDate}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold uppercase">
                <tr>
                  <th className="px-4 py-2.5">Sales Rep</th>
                  <th className="px-4 py-2.5 text-center">Invoices</th>
                  <th className="px-4 py-2.5 text-right">Cash Collection</th>
                  <th className="px-4 py-2.5 text-right">Bank / Telebirr</th>
                  <th className="px-4 py-2.5 text-right">Credit Sales</th>
                  <th className="px-4 py-2.5 text-right">Total Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {repSummaryRows.map((rep) => (
                  <tr
                    key={rep.id}
                    className={rep.id === selectedRepId ? "bg-primary/5" : "hover:bg-muted/30"}
                  >
                    <td className="px-4 py-2.5">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <StaffAvatar name={rep.name} image={rep.image} />
                        {rep.name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center font-mono">{rep.count}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatETB(rep.cash)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatETB(rep.bank)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatETB(rep.credit)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold">{formatETB(rep.total)}</td>
                  </tr>
                ))}
                {repSummaryRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-muted-foreground px-4 py-8 text-center">
                      No sales representatives are available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="bg-card rounded-lg border p-4">
          <div className="flex items-center gap-3">
            <StaffAvatar name={selectedRepName} image={selectedRep?.image ?? null} />
            <div>
              <p className="font-semibold">{selectedRepName}</p>
              <p className="text-muted-foreground text-xs">{companyName} · {selectedDate}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Invoices" value={String(cashRows.length + bankRows.length + creditRows.length)} />
            <Metric label="Cash Collection" value={formatETB(cashTotal)} />
            <Metric label="Bank / Telebirr" value={formatETB(bankRows.reduce((sum, row) => sum + row.amount, 0))} />
            <Metric label="Credit Sales" value={formatETB(creditTotal)} />
            <Metric label="Total Sales" value={formatETB(totalSalesValue)} />
          </div>
        </section>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Create Cash Reconciliation</DialogTitle>
            <DialogDescription>
              {selectedRepName} · {selectedDate}. Amounts are calculated from completed sales.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 md:grid-cols-3">
            <section className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Cash Collection</h3>
                <Banknote className="size-4 text-emerald-600" />
              </div>
              <p className="mt-4 font-mono text-xl font-bold">{formatETB(cashTotal)}</p>
              <p className="text-muted-foreground mt-1 text-xs">{cashRows.length} cash sales</p>
            </section>

            <section className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Bank / Telebirr Transfer</h3>
                <Landmark className="size-4 text-blue-600" />
              </div>
              <div className="mt-3 space-y-3">
                {bankCardAccounts.map((account) => (
                  <div key={account.id} className="flex items-start justify-between gap-3 border-t pt-3 first:border-0 first:pt-0">
                    <div className="flex min-w-0 items-start gap-2">
                      {account.bankName.toLowerCase().includes("telebirr") ? (
                        <Wallet className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Landmark className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{account.bankName}</p>
                        <p className="text-muted-foreground truncate font-mono text-[11px]">
                          {account.accountNumber} · {account.name}
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 font-mono text-xs font-semibold">{formatETB(account.amount)}</p>
                  </div>
                ))}
                {bankCardAccounts.length === 0 && (
                  <p className="text-muted-foreground border-t pt-3 text-xs">No active bank accounts are configured.</p>
                )}
                {unassignedBankTotal > 0 && (
                  <div className="flex justify-between border-t pt-3 text-xs">
                    <span>Unassigned transfer</span>
                    <span className="font-mono font-semibold">{formatETB(unassignedBankTotal)}</span>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Credit Sales</h3>
                <Wallet className="size-4 text-amber-600" />
              </div>
              <p className="mt-4 font-mono text-xl font-bold">{formatETB(creditTotal)}</p>
              <p className="text-muted-foreground mt-1 text-xs">{creditRows.length} credit sales</p>
            </section>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="button" onClick={handleCreate} disabled={isSaving || !selectedRepId}>
              {isSaving ? "Creating..." : "Create Reconciliation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 font-mono text-sm font-semibold">{value}</p>
    </div>
  );
}