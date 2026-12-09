"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/shared/Can";
import { RecordPaymentDialog } from "./RecordPaymentDialog";
import { SupplierInvoiceStatus, PaymentMethod } from "@prisma/client";
import {
  Receipt,
  CreditCard,
  Building2,
  Calendar,
  PackageCheck,
} from "lucide-react";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import {
  parseSupplierAddressAndAccounts,
  SUPPLIER_BANK_OPTIONS,
} from "@/lib/constants/supplier-accounts";
import { formatETB } from "@/lib/money";

export interface SupplierInvoiceDetailProps {
  invoice: {
    id: string;
    invoiceNo: string;
    invoiceDate: Date;
    dueDate: Date | null;
    amount: string | number;
    paidAmount: string | number;
    status: SupplierInvoiceStatus;
    notes: string | null;
    supplier: {
      id: string;
      name: string;
      phone: string | null;
      tin: string | null;
      address?: string | null;
    };
    warehouse: {
      name: string;
      code: string;
    };
    goodsReceipt: {
      id: string;
      number: string;
      receivedDate: Date;
    } | null;
    createdBy: {
      name: string;
    };
    payments: Array<{
      id: string;
      amount: string | number;
      method: PaymentMethod;
      reference: string | null;
      paidAt: Date;
      notes: string | null;
      createdBy: {
        name: string;
      };
    }>;
  };
}

export function SupplierInvoiceDetailView({
  invoice,
}: SupplierInvoiceDetailProps) {
const tMessages: Record<string, string> = {"title":"Supplier Invoices","newInvoice":"New Invoice","invoiceNo":"Invoice Number","invoiceDate":"Invoice Date","dueDate":"Due Date","amount":"Invoice Amount","paidAmount":"Paid Amount","balanceDue":"Balance Due","recordPayment":"Record Payment","pay":"Record Payment","overdue":"Overdue","supplierAccounts":"Supplier Payment Accounts","noAccountsListed":"No bank or digital wallet accounts registered for this supplier.","bank":"Bank / Wallet","accountNumber":"Account / Phone #","accountHolder":"Account Holder","status.UNPAID":"Unpaid","status.PARTIALLY_PAID":"Partially Paid","status.PAID":"Paid","methods.BANK_TRANSFER":"Bank Transfer","methods.TELEBIRR":"Telebirr","methods.CASH":"Cash"};
const t = (key: string) => tMessages[key] ?? key;
const tPayablesMessages: Record<string, string> = {"title":"Payables & Supplier Balances","totalOutstanding":"Total Outstanding","totalOverdue":"Overdue Payables","unpaidCount":"Unpaid Invoices","invoicesCount":"{count, plural, one {# invoice} other {# invoices}}","supplierBalances":"Supplier Balances ({count})","balancesSearchPlaceholder":"Search suppliers...","unsettledInvoices":"Unsettled Invoices ({count})","invoicesSearchPlaceholder":"Search invoices or suppliers...","paymentMethod":"Payment Method","paymentReference":"Payment Reference","amount":"Payment Amount (ETB)","paidAt":"Payment Date","methods.CASH":"Cash","methods.BANK_TRANSFER":"Bank Transfer","methods.TELEBIRR":"Telebirr"};
const tPayables = (key: string) => tPayablesMessages[key] ?? key;
  const router = useRouter();
  const calendarPreference = useCalendarPreference();

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);

  const balanceDue = (
    Number(invoice.amount) - Number(invoice.paidAmount)
  ).toFixed(2);
  const isOverdue =
    invoice.status !== SupplierInvoiceStatus.PAID &&
    Boolean(invoice.dueDate && new Date(invoice.dueDate) < new Date());

  const supplierAccountInfo = parseSupplierAddressAndAccounts(
    invoice.supplier.address
  );

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/purchasing/invoices"
        backLabel={`${"Back"} to Invoices`}
        actions={
          invoice.status !== SupplierInvoiceStatus.PAID ? (
            <Can permission="supplierInvoice:manage">
              <Button
                size="sm"
                onClick={() => setPaymentDialogOpen(true)}
                className="bg-primary text-primary-foreground w-full gap-1.5 sm:w-auto"
              >
                <CreditCard className="h-4 w-4" />
                <span>{"Record Payment"}</span>
              </Button>
            </Can>
          ) : undefined
        }
      />

      {/* Main Details Banner */}
      <div className="border-border bg-card space-y-4 rounded-lg border p-4 shadow-xs sm:p-6">
        <div className="border-border flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Receipt className="text-primary h-6 w-6 shrink-0" />
              <h1 className="text-foreground text-xl font-bold">
                Invoice {invoice.invoiceNo}
              </h1>
              <Badge
                variant={
                  invoice.status === SupplierInvoiceStatus.PAID
                    ? "default"
                    : isOverdue
                      ? "destructive"
                      : "secondary"
                }
              >
                {t(`status.${invoice.status}`)}
              </Badge>
            </div>
            <div className="text-muted-foreground text-xs">
              Recorded by{" "}
              <span className="text-foreground font-medium">
                {invoice.createdBy.name}
              </span>{" "}
              for warehouse{" "}
              <span className="text-foreground font-medium">
                {invoice.warehouse.name} ({invoice.warehouse.code})
              </span>
            </div>
          </div>

          <div className="flex gap-6 text-left sm:text-right">
            <div>
              <div className="text-muted-foreground text-xs">
                Total Invoiced
              </div>
              <div className="text-foreground text-lg font-semibold">
                {formatETB(invoice.amount)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground text-xs">{"Balance Due"}</div>
              <div className="text-primary text-xl font-bold">
                {formatETB(balanceDue)}
              </div>
            </div>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Building2 className="h-3.5 w-3.5" />
              <span>Supplier</span>
            </div>
            <Link
              href={`/purchasing/suppliers/${invoice.supplier.id}`}
              className="text-foreground font-medium hover:underline hover:text-primary transition-colors block"
            >
              {invoice.supplier.name}
            </Link>
            {invoice.supplier.phone && (
              <div className="text-muted-foreground text-xs">
                Phone: {invoice.supplier.phone}
              </div>
            )}
            {invoice.supplier.tin && (
              <div className="text-muted-foreground text-xs">
                TIN: {invoice.supplier.tin}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold uppercase">
              <Calendar className="h-3.5 w-3.5" />
              <span>Dates & Status</span>
            </div>
            <div className="text-xs">
              Invoice Date:{" "}
              <span className="text-foreground font-medium">
                {formatDateOnly(invoice.invoiceDate, {
                  calendar: calendarPreference,
                })}
              </span>
            </div>
            {invoice.dueDate && (
              <div className="text-xs">
                Due Date:{" "}
                <span
                  className={
                    isOverdue
                      ? "text-destructive font-bold"
                      : "text-foreground font-medium"
                  }
                >
                  {formatDateOnly(invoice.dueDate, {
                    calendar: calendarPreference,
                  })}{" "}
                  {isOverdue ? "(Overdue)" : ""}
                </span>
              </div>
            )}
            {invoice.goodsReceipt && (
              <div className="mt-0.5 flex items-center gap-1 text-xs">
                <span>Receipt:</span>
                <Link
                  href={`/purchasing/receipts/${invoice.goodsReceipt.id}`}
                  className="text-primary flex items-center gap-0.5 font-medium hover:underline"
                >
                  <PackageCheck className="h-3 w-3" />
                  <span>{invoice.goodsReceipt.number}</span>
                </Link>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="text-muted-foreground text-xs font-semibold uppercase">
              Notes
            </div>
            <div className="text-muted-foreground text-xs italic">
              {invoice.notes || "No notes"}
            </div>
          </div>
        </div>
      </div>

      {/* Supplier Payment Accounts Card */}
      {supplierAccountInfo.accounts.length > 0 && (
        <div className="border-border bg-card space-y-3 rounded-lg border p-4 shadow-xs sm:p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="text-primary h-5 w-5" />
              <h2 className="text-foreground text-base font-semibold">
                {"Supplier Payment Accounts"}
              </h2>
            </div>
            <span className="text-muted-foreground text-xs">
              {supplierAccountInfo.accounts.length}{" "}
              {supplierAccountInfo.accounts.length === 1
                ? "account"
                : "accounts"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {supplierAccountInfo.accounts.map((acc) => {
              const bank = SUPPLIER_BANK_OPTIONS.find((b) => b.id === acc.bankId);
              return (
                <div
                  key={acc.id}
                  className="border-border bg-muted/20 relative space-y-1.5 rounded-lg border p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-foreground font-semibold">
                      {bank?.name || acc.bankName || acc.bankId}
                    </span>
                  </div>
                  <div className="font-mono text-sm font-bold text-foreground">
                    {acc.accountNumber}
                  </div>
                  {acc.accountHolder && (
                    <div className="text-muted-foreground text-[11px]">
                      {"Account Holder"}: {acc.accountHolder}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Payment History Ledger */}
      <div className="space-y-2">
        <h2 className="text-foreground flex items-center gap-2 text-base font-semibold">
          <CreditCard className="text-primary h-4 w-4" />
          <span>Payment History ({invoice.payments.length})</span>
        </h2>

        {/* Desktop Table */}
        <div className="border-border bg-card hidden overflow-hidden rounded-lg border sm:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
              <tr>
                <th className="p-3 pl-4">Payment Date</th>
                <th className="p-3">Method</th>
                <th className="p-3">Reference #</th>
                <th className="p-3">Recorded By</th>
                <th className="p-3 text-right">Amount (ETB)</th>
                <th className="p-3 pr-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {invoice.payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <TableEmptyState />
                  </td>
                </tr>
              ) : (
                invoice.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="text-foreground p-3 pl-4 font-medium">
                      {formatDateOnly(p.paidAt, {
                        calendar: calendarPreference,
                      })}
                    </td>
                    <td className="p-3">
                      <Badge variant="outline">
                        {tPayables(`methods.${p.method}`)}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground p-3 font-mono text-xs">
                      {p.reference || "—"}
                    </td>
                    <td className="text-muted-foreground p-3 text-xs">
                      {p.createdBy.name}
                    </td>
                    <td className="p-3 text-right font-semibold text-emerald-600">
                      {formatETB(p.amount)}
                    </td>
                    <td className="text-muted-foreground p-3 pr-4 text-xs">
                      {p.notes || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards (360px) */}
        <div className="grid grid-cols-1 gap-2.5 sm:hidden">
          {invoice.payments.length === 0 ? (
            <TableEmptyState />
          ) : (
            invoice.payments.map((p) => (
              <div
                key={p.id}
                className="border-border bg-card space-y-1.5 rounded-lg border p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-foreground font-semibold">
                    {formatDateOnly(p.paidAt, {
                      calendar: calendarPreference,
                    })}
                  </span>
                  <span className="font-bold text-emerald-600">
                    {formatETB(p.amount)}
                  </span>
                </div>
                <div className="text-muted-foreground flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px]">
                    {tPayables(`methods.${p.method}`)}
                  </Badge>
                  {p.reference && <span>Ref: {p.reference}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <RecordPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        invoice={{
          id: invoice.id,
          invoiceNo: invoice.invoiceNo,
          supplierName: invoice.supplier.name,
          amount: invoice.amount,
          paidAmount: invoice.paidAmount,
          balanceDue,
        }}
        supplierAccounts={supplierAccountInfo.accounts}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
