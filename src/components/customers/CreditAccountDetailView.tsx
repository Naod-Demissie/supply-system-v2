"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DollarSign, Phone, Calendar, Pencil } from "lucide-react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { CollectPaymentDialog } from "./CollectPaymentDialog";
import type { BankAccountSelectItem } from "@/components/sales/BankAccountSelect";
import { EditCreditCustomerDialog } from "./EditCreditCustomerDialog";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";

export interface CreditAccountDetailProps {
  account: {
    id: string;
    warehouseId: string;
    name: string;
    phone?: string | null;
    balance: string | number;
    createdAt: Date | string;
    warehouse: {
      name: string;
      code: string;
    };
    sales: Array<{
      id: string;
      receiptNo: string;
      soldAt: Date | string;
      total: string | number;
      amountPaid: string | number;
      amountDue: string | number;
      cashier: { name: string };
    }>;
    payments: Array<{
      id: string;
      amount: string | number;
      method: "CASH" | "BANK_TRANSFER";
      reference?: string | null;
      notes?: string | null;
      createdAt: Date | string;
      receivedBy: { name: string };
    }>;
  };
  bankAccounts?: BankAccountSelectItem[];
  locale?: "en" | "am";
}

export function CreditAccountDetailView({
  account,
  bankAccounts = [],
  locale = "en",
}: CreditAccountDetailProps) {
  const router = useRouter();
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [filterType, setFilterType] = useState<"ALL" | "SALE" | "PAYMENT">("ALL");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const calendarPreference = useCalendarPreference();

  const bal = parseFloat(account.balance.toString());

  // Merge sales and payments into a unified ledger timeline sorted by date ascending
  type LedgerEntry =
    | {
        type: "OPENING";
        id: string;
        date: Date;
        ref: string;
        description: string;
        debit: number;
        credit: number;
        proofUrl?: string | null;
      }
    | {
        type: "SALE";
        id: string;
        date: Date;
        ref: string;
        description: string;
        debit: number; // increases debt
        credit: number;
        saleId: string;
        proofUrl?: string | null;
      }
    | {
        type: "PAYMENT";
        id: string;
        date: Date;
        ref: string;
        description: string;
        debit: number;
        credit: number; // decreases debt
        proofUrl?: string | null;
      };

  const ledger: LedgerEntry[] = [];

  let totalSalesDue = 0;
  for (const s of account.sales) {
    const due = parseFloat(s.amountDue.toString());
    if (due > 0) {
      totalSalesDue += due;
      ledger.push({
        type: "SALE",
        id: s.id,
        date: new Date(s.soldAt),
        ref: s.receiptNo,
        description: `Sale ${s.receiptNo} by ${s.cashier.name}`,
        debit: due,
        credit: 0,
        saleId: s.id,
      });
    }
  }

  let totalPaymentsCollected = 0;
  for (const p of account.payments) {
    const amt = parseFloat(p.amount.toString());
    totalPaymentsCollected += amt;
    const proofMatch = p.notes?.match(/proof:([^\s|]+)/);
    const proofUrl = proofMatch ? proofMatch[1] : null;
    const cleanNotes = p.notes?.replace(/\|?\s*proof:[^\s|]+/g, "").trim() || "";

    ledger.push({
      type: "PAYMENT",
      id: p.id,
      date: new Date(p.createdAt),
      ref: p.reference || p.method,
      description: `Payment via ${p.method} received by ${p.receivedBy.name}${
        cleanNotes ? ` (${cleanNotes})` : ""
      }`,
      proofUrl,
      debit: 0,
      credit: amt,
    });
  }

  // Current balance: account.balance
  // balance = openingBalance + totalSalesDue - totalPaymentsCollected
  // Therefore: openingBalance = account.balance - totalSalesDue + totalPaymentsCollected
  const openingBalance =
    Math.round((bal - totalSalesDue + totalPaymentsCollected) * 100) / 100;
  if (openingBalance > 0) {
    ledger.push({
      type: "OPENING",
      id: "opening-balance",
      date: new Date(account.createdAt),
      ref: "OPENING",
      description: "Opening Balance / Initial Debt",
      debit: openingBalance,
      credit: 0,
    });
  }

  // Sort ascending to compute running balance
  ledger.sort((a, b) => {
    if (a.type === "OPENING") return -1;
    if (b.type === "OPENING") return 1;
    return a.date.getTime() - b.date.getTime();
  });

  let running = 0;
  const ledgerWithBalance = ledger.map((entry) => {
    running = Math.round((running + entry.debit - entry.credit) * 100) / 100;
    return {
      ...entry,
      balanceAfter: running,
    };
  });

  // Display recent first
  ledgerWithBalance.reverse();

  const filteredLedger = ledgerWithBalance.filter((item) => {
    const matchesType =
      filterType === "ALL" ||
      (filterType === "SALE" &&
        (item.type === "SALE" || item.type === "OPENING")) ||
      (filterType === "PAYMENT" && item.type === "PAYMENT");
    if (!matchesType) return false;

    const query = ledgerSearch.trim().toLocaleLowerCase();
    if (!query) return true;

    const typeLabel =
      item.type === "OPENING"
        ? "Opening Balance"
        : item.type === "SALE"
          ? "Credit Sale"
          : "Debt Repayment";
    const searchableText = [
      item.ref,
      item.description,
      typeLabel,
      formatDateOnly(item.date, {
        calendar: calendarPreference,
        locale,
      }),
    ]
      .join(" ")
      .toLocaleLowerCase();

    return searchableText.includes(query);
  });

  const totalPages = Math.max(1, Math.ceil(filteredLedger.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedLedger = filteredLedger.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div className="w-full space-y-6">
      <RecordPageHeader
        backHref="/customers"
        backLabel={"Back to Credit Accounts"}
        actions={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-center sm:w-auto"
              onClick={() => setEditModalOpen(true)}
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              {"Edit Customer"}
            </Button>
            {bal > 0 && (
              <Button
                type="button"
                size="sm"
                className="w-full justify-center sm:w-auto"
                onClick={() => setCollectModalOpen(true)}
              >
                <DollarSign className="mr-1.5 h-4 w-4" />
                {"Collect Payment"}
              </Button>
            )}
          </div>
        }
      >
        <div>
          <div>
            <h1 className="text-xl font-bold break-words">{account.name}</h1>
            <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-4 text-xs">
              {account.phone && (
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="h-3.5 w-3.5" />
                  {account.phone}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {"Customer Since"}:{" "}
                {formatDateOnly(account.createdAt, {
                  calendar: calendarPreference,
                  locale,
                })}
              </span>
            </div>
          </div>
        </div>
      </RecordPageHeader>

      {/* Account Balance & Transactions Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {"Current Outstanding Balance"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              ETB {bal.toFixed(2)}
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              {bal > 0 ? "Amount due from customer" : "Account is fully settled — no debt."}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {"Total Transactions"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              {account.sales.length + account.payments.length}
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              {account.sales.length} {"Credit Sales"}, {account.payments.length}{" "}
              {"Payments Made"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ledger Table */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold">{"Customer Account Ledger"}</h2>
        <TableFilterToolbar
          search={ledgerSearch}
          onSearchChange={(value) => {
            setLedgerSearch(value);
            setPage(1);
          }}
          searchPlaceholder={"Search by receipt, reference, or description..."}
          isFiltered={Boolean(ledgerSearch || filterType !== "ALL")}
          resetLabel={"Clear filters"}
          onReset={() => {
            setLedgerSearch("");
            setFilterType("ALL");
            setPage(1);
          }}
        >
          <TableSelectFilter
            label={"Transaction Type"}
            value={filterType}
            options={[
              { value: "ALL", label: "All Transactions" },
              { value: "SALE", label: "Credit Sales" },
              { value: "PAYMENT", label: "Payments Received" },
            ]}
            onValueChange={(value) => {
              if (value !== "ALL" && value !== "SALE" && value !== "PAYMENT") {
                return;
              }
              setFilterType(value);
              setPage(1);
            }}
          />
        </TableFilterToolbar>

          {/* Desktop Table View */}
          <div className="bg-card hidden overflow-x-auto rounded-lg border shadow-xs md:block">
            <Table className="min-w-[650px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs font-semibold whitespace-nowrap">
                    {"Date"}
                  </TableHead>
                  <TableHead className="text-xs font-semibold whitespace-nowrap">
                    {"Type"}
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    {"Description"}
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                    {"Sale (Debit)"}
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                    {"Payment (Credit)"}
                  </TableHead>
                  <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                    {"Balance"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLedger.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="p-0">
                      <TableEmptyState
                        description={(ledgerWithBalance.length === 0 ? "No ledger entries recorded yet." : "No ledger entries match your search or filters.")}
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedLedger.map((item) => (
                    <TableRow
                      key={item.id}
                      className="text-xs transition-colors hover:bg-muted/40"
                    >
                      <TableCell className="whitespace-nowrap">
                        <div>
                          {formatDateOnly(item.date, {
                            calendar: calendarPreference,
                            locale,
                          })}
                        </div>
                        <div className="text-muted-foreground text-[10px]">
                          {item.type === "OPENING"
                            ? "Account Initial Debt"
                            : item.date.toLocaleTimeString()}
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        {item.type === "OPENING" ? (
                          <Badge
                            variant="outline"
                            className="border-blue-300 bg-blue-50 text-[10px] text-blue-700"
                          >
                            Opening Balance
                          </Badge>
                        ) : item.type === "SALE" ? (
                          <Badge
                            variant="outline"
                            className="border-amber-300 text-[10px] text-amber-700"
                          >
                            {"Credit Sale"}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-emerald-300 text-[10px] text-emerald-700"
                          >
                            {"Debt Repayment"}
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell>
                        {item.type === "SALE" ? (
                          <Link
                            href={`/sales/${item.saleId}`}
                            className="text-primary font-medium hover:underline"
                          >
                            {item.description}
                          </Link>
                        ) : (
                          <span className="font-medium">{item.description}</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono font-medium whitespace-nowrap text-rose-600">
                        {item.debit > 0 ? `ETB ${item.debit.toFixed(2)}` : "—"}
                      </TableCell>

                      <TableCell className="text-right font-mono font-medium whitespace-nowrap text-emerald-600">
                        {item.credit > 0 ? `ETB ${item.credit.toFixed(2)}` : "—"}
                      </TableCell>

                      <TableCell className="text-right font-mono font-bold whitespace-nowrap">
                        ETB {item.balanceAfter.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card View (down to 360px) */}
          <div className="space-y-3 md:hidden">
            {filteredLedger.length === 0 ? (
              <TableEmptyState
                description={(ledgerWithBalance.length === 0 ? "No ledger entries recorded yet." : "No ledger entries match your search or filters.")}
              />
            ) : (
              paginatedLedger.map((item) => (
                <div
                  key={item.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-foreground">
                        {item.type === "SALE" ? (
                          <Link
                            href={`/sales/${item.saleId}`}
                            className="text-primary hover:underline"
                          >
                            {item.description}
                          </Link>
                        ) : (
                          <span>{item.description}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        {formatDateOnly(item.date, {
                          calendar: calendarPreference,
                          locale,
                        })}{" "}
                        • {item.type === "OPENING" ? "Opening Debt" : item.date.toLocaleTimeString()}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {item.type === "OPENING" ? (
                        <Badge
                          variant="outline"
                          className="border-blue-300 bg-blue-50 text-[10px] text-blue-700"
                        >
                          Opening
                        </Badge>
                      ) : item.type === "SALE" ? (
                        <Badge
                          variant="outline"
                          className="border-amber-300 text-[10px] text-amber-700"
                        >
                          {"Credit Sale"}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 text-[10px] text-emerald-700"
                        >
                          {"Debt Repayment"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2 text-xs">
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {item.debit > 0 ? "Sale (Debit)" : "Payment (Credit)"}
                      </div>
                      <div
                        className={`font-mono text-xs font-bold ${
                          item.debit > 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        ETB {(item.debit > 0 ? item.debit : item.credit).toFixed(2)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Balance"}
                      </div>
                      <div className="font-mono text-xs font-bold text-foreground">
                        ETB {item.balanceAfter.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Table Pagination */}
          {filteredLedger.length > 0 && (
            <TablePagination
              page={currentPage}
              pageSize={pageSize}
              totalCount={filteredLedger.length}
              onPageChange={setPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setPage(1);
              }}
            />
          )}
      </section>

      {/* Collect Modal */}
      <CollectPaymentDialog
        open={collectModalOpen}
        onOpenChange={setCollectModalOpen}
        account={account}
        bankAccounts={bankAccounts}
        onSuccess={() => router.refresh()}
      />

      {/* Edit Customer Modal */}
      <EditCreditCustomerDialog
        open={editModalOpen}
        onOpenChange={setEditModalOpen}
        account={account}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
