"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Phone,
  Mail,
  Edit2,
  Power,
  Copy,
  Check,
  ArrowLeft,
  Wallet,
  CreditCard,
  FileText,
  Boxes,
  Receipt,
  User,
  Clock,
  MapPin,
  ExternalLink,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Can } from "@/components/shared/Can";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toggleSupplierActiveAction } from "@/features/purchasing/actions";
import {
  parseSupplierAddressAndAccounts,
  SUPPLIER_BANK_OPTIONS,
  SupplierBankAccount,
} from "@/lib/constants/supplier-accounts";
import { formatEatDateTime } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { toast } from "sonner";
import { formatETB } from "@/lib/money";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export interface SupplierDetailProps {
  supplier: {
    id: string;
    name: string;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    tin: string | null;
    address: string | null;
    paymentTermsDays: number | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    purchaseOrders: Array<{
      id: string;
      number: string;
      status: string;
      orderDate: Date;
      totalAmount: number;
      warehouse: { id: string; name: string; code: string };
      _count: { items: number };
    }>;
    goodsReceipts: Array<{
      id: string;
      number: string;
      receivedDate: Date;
      supplierInvoiceNo: string | null;
      warehouse: { id: string; name: string; code: string };
      _count: { items: number };
    }>;
    invoices: Array<{
      id: string;
      invoiceNo: string;
      status: string;
      invoiceDate: Date;
      dueDate: Date | null;
      amount: number;
      paidAmount: number;
      warehouse: { id: string; name: string; code: string };
    }>;
    _count?: {
      purchaseOrders: number;
      goodsReceipts: number;
      invoices: number;
    };
  };
}

export function SupplierDetailView({ supplier }: SupplierDetailProps) {
  const router = useRouter();
  const calendarPreference = useCalendarPreference();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsedAddress = parseSupplierAddressAndAccounts(supplier.address);
  const accounts: SupplierBankAccount[] = parsedAddress.accounts;
  const physicalAddress = parsedAddress.address;

  const handleCopy = (text: string, key: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`${label} copied to clipboard`);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2000);
  };

  const handleToggleActive = async () => {
    try {
      setIsPending(true);
      await toggleSupplierActiveAction({ id: supplier.id });
      toast.success(
        supplier.isActive ? "Supplier deactivated" : "Supplier activated"
      );
      router.refresh();
      setConfirmOpen(false);
    } catch {
      toast.error("Failed to update supplier status");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Navigation & Action Bar */}
      <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/purchasing/suppliers"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="size-4" />
          <span>{"Back to Suppliers"}</span>
        </Link>

        <Can permission="supplier:manage">
          <div className="flex items-center gap-2">
            <Link href={`/purchasing/suppliers/${supplier.id}/edit`}>
              <Button size="sm" className="gap-1.5">
                <Edit2 className="size-3.5" />
                <span>{"Edit Supplier"}</span>
              </Button>
            </Link>
            <Button
              type="button"
              variant={supplier.isActive ? "outline" : "default"}
              size="sm"
              onClick={() => setConfirmOpen(true)}
              className="gap-1.5"
            >
              <Power className="size-3.5" />
              <span>
                {supplier.isActive ? "Deactivate" : "Activate"}
              </span>
            </Button>
          </div>
        </Can>
      </div>

      {/* Supplier Header Overview Card */}
      <Card className="rounded-2xl border bg-card shadow-xs">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 className="size-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                      {supplier.name}
                    </h1>
                    <Badge
                      variant={supplier.isActive ? "default" : "secondary"}
                      className="text-xs"
                    >
                      {supplier.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  {supplier.tin && (
                    <p className="text-xs font-mono text-muted-foreground">
                      TIN: {supplier.tin}
                    </p>
                  )}
                </div>
              </div>

              {physicalAddress && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground pt-1">
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>{physicalAddress}</span>
                </div>
              )}
            </div>

            {/* Quick Metrics / Terms */}
            <div className="flex flex-wrap items-center gap-3 md:justify-end">
              <div className="rounded-xl border bg-muted/30 px-3.5 py-2">
                <div className="text-[11px] font-medium text-muted-foreground">
                  {"Payment Terms (Days)"}
                </div>
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Clock className="size-3.5 text-primary" />
                  <span>{supplier.paymentTermsDays ?? 30} days</span>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/30 px-3.5 py-2">
                <div className="text-[11px] font-medium text-muted-foreground">
                  Payment Accounts
                </div>
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground">
                  <Wallet className="size-3.5 text-primary" />
                  <span>{accounts.length} linked</span>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Details Grid */}
          <div className="mt-6 grid grid-cols-1 gap-3 border-t border-border/60 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center gap-2.5 text-xs">
              <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                <User className="size-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-muted-foreground text-[11px]">
                  {"Contact Person"}
                </div>
                <div className="font-medium text-foreground truncate">
                  {supplier.contactPerson || "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                <Phone className="size-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-muted-foreground text-[11px]">
                  {"Phone Number"}
                </div>
                <div className="font-medium text-foreground truncate">
                  {supplier.phone ? (
                    <a
                      href={`tel:${supplier.phone}`}
                      className="hover:underline hover:text-primary"
                    >
                      {supplier.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                <Mail className="size-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-muted-foreground text-[11px]">
                  {"Email Address"}
                </div>
                <div className="font-medium text-foreground truncate">
                  {supplier.email ? (
                    <a
                      href={`mailto:${supplier.email}`}
                      className="hover:underline hover:text-primary"
                    >
                      {supplier.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs with circular background numbers */}
      <Tabs defaultValue="accounts" className="w-full space-y-4">
        <div className="max-w-full overflow-x-auto overflow-y-hidden">
          <TabsList className="!h-10 w-max bg-stone-100/90 p-1 rounded-xl border-0 dark:border-0 dark:bg-zinc-800/80">
            <TabsTrigger
              value="accounts"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Wallet className="size-4" />
              <span>{"Bank Accounts & Digital Wallets"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {accounts.length}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="orders"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <FileText className="size-4" />
              <span>{"Purchase Orders"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {supplier.purchaseOrders.length}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="invoices"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Receipt className="size-4" />
              <span>{"Supplier Invoices"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {supplier.invoices.length}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="receipts"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Boxes className="size-4" />
              <span>{"Goods Receipts"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {supplier.goodsReceipts.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Bank & Wallet Accounts with Copy Buttons */}
        <TabsContent value="accounts" className="mt-0 outline-none">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-semibold">
                  Payment Accounts
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Verified Ethiopian bank accounts and digital wallets for supplier payments.
                </p>
              </div>

              <Can permission="supplier:manage">
                <Link href={`/purchasing/suppliers/${supplier.id}/edit`}>
                  <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                    <Edit2 className="size-3.5" />
                    <span>Manage Accounts</span>
                  </Button>
                </Link>
              </Can>
            </CardHeader>
            <CardContent>
              {accounts.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center">
                  <Wallet className="size-8 text-muted-foreground/60 mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground">
                    {"No payment accounts added yet. Select a bank or wallet above and click Add to append account details."}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Edit this supplier to configure bank accounts and digital wallets.
                  </p>
                  <Can permission="supplier:manage">
                    <Link
                      href={`/purchasing/suppliers/${supplier.id}/edit`}
                      className="inline-block mt-4"
                    >
                      <Button size="sm" variant="outline" className="gap-1.5">
                        <Edit2 className="size-3.5" />
                        <span>Add Payment Account</span>
                      </Button>
                    </Link>
                  </Can>
                </div>
              ) : (
                <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                  <Table className="min-w-[650px]">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="w-[240px] whitespace-nowrap">Bank / Provider</TableHead>
                        <TableHead className="whitespace-nowrap">Account / Phone Number</TableHead>
                        <TableHead className="whitespace-nowrap">Account Holder</TableHead>
                        <TableHead className="w-[120px] whitespace-nowrap">Type</TableHead>
                        <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accounts.map((acc, index) => {
                        const bankOpt = SUPPLIER_BANK_OPTIONS.find(
                          (b) => b.id === acc.bankId
                        );
                        const isAccCopied = copiedKey === `acc-${acc.id}`;
                        const isHolderCopied = copiedKey === `holder-${acc.id}`;

                        return (
                          <TableRow key={acc.id || index} className="hover:bg-muted/30">
                            {/* Bank Name & Logo */}
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-3">
                                {bankOpt?.svg ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={bankOpt.svg}
                                    alt=""
                                    className="size-6 shrink-0 object-contain"
                                  />
                                ) : (
                                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/30 p-1">
                                    {bankOpt?.isWallet ? (
                                      <Wallet className="size-5 text-emerald-600" />
                                    ) : (
                                      <CreditCard className="size-5 text-stone-600 dark:text-zinc-300" />
                                    )}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-foreground truncate">
                                    {acc.bankName}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground">
                                    {bankOpt?.shortName || acc.bankId}
                                  </div>
                                </div>
                              </div>
                            </TableCell>

                            {/* Account Number with Copy Button */}
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-semibold text-foreground tracking-wide select-all">
                                  {acc.accountNumber}
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() =>
                                    handleCopy(
                                      acc.accountNumber,
                                      `acc-${acc.id}`,
                                      `${acc.bankName} Account`
                                    )
                                  }
                                  title="Copy account number"
                                  className="size-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                                >
                                  {isAccCopied ? (
                                    <Check className="size-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="size-3.5" />
                                  )}
                                  <span className="sr-only">Copy Account Number</span>
                                </Button>
                              </div>
                            </TableCell>

                            {/* Account Holder */}
                            <TableCell>
                              {acc.accountHolder || acc.accountHolderName ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-foreground font-medium truncate max-w-[200px]">
                                    {acc.accountHolder || acc.accountHolderName}
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() =>
                                      handleCopy(
                                        acc.accountHolder ||
                                          acc.accountHolderName ||
                                          "",
                                        `holder-${acc.id}`,
                                        "Account Holder Name"
                                      )
                                    }
                                    title="Copy account holder name"
                                    className="size-7 text-muted-foreground hover:text-foreground hover:bg-muted"
                                  >
                                    {isHolderCopied ? (
                                      <Check className="size-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="size-3.5" />
                                    )}
                                    <span className="sr-only">
                                      Copy Account Holder Name
                                    </span>
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            {/* Type */}
                            <TableCell>
                              <Badge variant="outline" className="text-[11px] font-normal">
                                {bankOpt?.isWallet ? "Mobile Wallet" : "Bank Account"}
                              </Badge>
                            </TableCell>

                            {/* Quick Action: Copy full info */}
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  const details = [
                                    `Bank: ${acc.bankName}`,
                                    `Account: ${acc.accountNumber}`,
                                    acc.accountHolder || acc.accountHolderName
                                      ? `Holder: ${acc.accountHolder || acc.accountHolderName}`
                                      : "",
                                  ]
                                    .filter(Boolean)
                                    .join("\n");
                                  handleCopy(
                                    details,
                                    `all-${acc.id}`,
                                    `${acc.bankName} full details`
                                  );
                                }}
                                className="h-7 text-xs gap-1.5"
                              >
                                {copiedKey === `all-${acc.id}` ? (
                                  <>
                                    <Check className="size-3 text-emerald-600" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3" />
                                    <span>Copy All</span>
                                  </>
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Purchase Orders */}
        <TabsContent value="orders" className="mt-0 outline-none">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 gap-3">
              <div>
                <CardTitle className="text-base font-semibold">
                  Purchase Orders
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Recent purchase orders placed with {supplier.name}.
                </p>
              </div>
              <Can permission="purchase:create">
                <Link href="/purchasing/orders/new" className="w-full sm:w-auto">
                  <Button size="sm" className="w-full sm:w-auto text-xs">
                    New Purchase Order
                  </Button>
                </Link>
              </Can>
            </CardHeader>
            <CardContent>
              {supplier.purchaseOrders.length === 0 ? (
                <TableEmptyState title="No purchase orders found for this supplier yet." />
              ) : (
                <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                  <Table className="min-w-[650px]">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="whitespace-nowrap">{"PO Number"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Destination Warehouse"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Order Date"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Ordered Items"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Status"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Total Amount"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Actions"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {supplier.purchaseOrders.map((po) => (
                        <TableRow key={po.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-xs font-semibold text-foreground">
                            <Link
                              href={`/purchasing/orders/${po.id}`}
                              className="hover:underline flex items-center gap-1.5"
                            >
                              <span>{po.number}</span>
                              <ExternalLink className="size-3 text-muted-foreground" />
                            </Link>
                          </TableCell>
                          <TableCell className="text-xs">
                            {po.warehouse.name}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatEatDateTime(new Date(po.orderDate), false, {
                              calendar: calendarPreference,
                            })}
                          </TableCell>
                          <TableCell className="text-xs">
                            {po._count.items} {po._count.items === 1 ? "item" : "items"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[11px]">
                              {po.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-xs font-semibold">
                            {formatETB(po.totalAmount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/purchasing/orders/${po.id}`}>
                              <Button variant="ghost" size="sm" className="h-7 text-xs">
                                {"View"}
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Supplier Invoices */}
        <TabsContent value="invoices" className="mt-0 outline-none">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-semibold">
                  Supplier Invoices
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Billing, payments, and outstanding payables for {supplier.name}.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              {supplier.invoices.length === 0 ? (
                <TableEmptyState title="No invoices recorded for this supplier yet." />
              ) : (
                <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                  <Table className="min-w-[700px]">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="whitespace-nowrap">{"Invoice Number"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Destination Warehouse"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Invoice Date"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Status"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Invoice Amount"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Balance Due"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Actions"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {supplier.invoices.map((inv) => {
                        const balanceDue = inv.amount - inv.paidAmount;
                        return (
                          <TableRow key={inv.id} className="hover:bg-muted/30">
                            <TableCell className="font-mono text-xs font-semibold text-foreground">
                              <Link
                                href={`/purchasing/invoices/${inv.id}`}
                                className="hover:underline flex items-center gap-1.5"
                              >
                                <span>{inv.invoiceNo}</span>
                                <ExternalLink className="size-3 text-muted-foreground" />
                              </Link>
                            </TableCell>
                            <TableCell className="text-xs">
                              {inv.warehouse.name}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {formatEatDateTime(new Date(inv.invoiceDate), false, {
                                calendar: calendarPreference,
                              })}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  inv.status === "PAID"
                                    ? "default"
                                    : inv.status === "PARTIALLY_PAID"
                                      ? "secondary"
                                      : "outline"
                                }
                                className="text-[11px]"
                              >
                                {inv.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-xs font-semibold">
                              {formatETB(inv.amount)}
                            </TableCell>
                            <TableCell className="text-right text-xs font-semibold text-rose-600 dark:text-rose-400">
                              {balanceDue > 0 ? formatETB(balanceDue) : "—"}
                            </TableCell>
                            <TableCell className="text-right">
                              <Link href={`/purchasing/invoices/${inv.id}`}>
                                <Button variant="ghost" size="sm" className="h-7 text-xs">
                                  {"View"}
                                </Button>
                              </Link>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Goods Receipts */}
        <TabsContent value="receipts" className="mt-0 outline-none">
          <Card className="rounded-xl border shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-semibold">
                  Goods Receipts
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Shipments and batches received from {supplier.name}.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              {supplier.goodsReceipts.length === 0 ? (
                <TableEmptyState title="No goods receipts recorded for this supplier yet." />
              ) : (
                <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                  <Table className="min-w-[650px]">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="whitespace-nowrap">{"GRN Number"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Destination Warehouse"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Received Date"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Supplier Invoice #"}</TableHead>
                        <TableHead className="whitespace-nowrap">{"Received Batches"}</TableHead>
                        <TableHead className="text-right whitespace-nowrap">{"Actions"}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {supplier.goodsReceipts.map((gr) => (
                        <TableRow key={gr.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-xs font-semibold text-foreground">
                            <Link
                              href={`/purchasing/receipts/${gr.id}`}
                              className="hover:underline flex items-center gap-1.5"
                            >
                              <span>{gr.number}</span>
                              <ExternalLink className="size-3 text-muted-foreground" />
                            </Link>
                          </TableCell>
                          <TableCell className="text-xs">
                            {gr.warehouse.name}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatEatDateTime(new Date(gr.receivedDate), false, {
                              calendar: calendarPreference,
                            })}
                          </TableCell>
                          <TableCell className="text-xs font-mono">
                            {gr.supplierInvoiceNo || "—"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {gr._count.items} {gr._count.items === 1 ? "item" : "items"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={`/purchasing/receipts/${gr.id}`}>
                              <Button variant="ghost" size="sm" className="h-7 text-xs">
                                {"View"}
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Deactivate / Activate Confirmation Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={
          supplier.isActive
            ? `Deactivate ${supplier.name}?`
            : `Activate ${supplier.name}?`
        }
        description={
          supplier.isActive
            ? "Deactivating this supplier prevents creating new purchase orders or receipts with them. Existing orders and payables remain preserved."
            : "Activating this supplier will allow creating new purchase orders and receiving stock."
        }
        confirmText={
          supplier.isActive ? "Deactivate" : "Activate"
        }
        variant={supplier.isActive ? "destructive" : "default"}
        onConfirm={handleToggleActive}
        isLoading={isPending}
      />
    </div>
  );
}
