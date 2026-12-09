"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, AlertCircle, DollarSign } from "lucide-react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatETB, formatNumber } from "@/lib/money";
import { formatEnumValue } from "@/lib/format-enum";

export interface PayablesReportData {
  totalInvoices: number;
  overdueCount: number;
  totalBalanceDue: string;
  items: Array<{
    id: string;
    invoiceNo: string;
    warehouseName: string;
    supplierName: string;
    supplierPhone?: string | null;
    invoiceDate: Date;
    dueDate?: Date | null;
    amount: string;
    paidAmount: string;
    balanceDue: string;
    status: string;
    isOverdue: boolean;
  }>;
}

export function PayablesReportView({
  data,
  filters,
}: {
  data: PayablesReportData;
  filters?: React.ReactNode;
}) {
  const calendarPreference = useCalendarPreference();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    data.items,
    "dueDate",
    "asc"
  );

  const paginatedItems = sortedItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total Payables Due"}
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatETB(data.totalBalanceDue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Outstanding supplier invoices balance"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Overdue Invoices"}
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(data.overdueCount)} {"Invoices"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{"Past designated payment due date"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Open Invoices"}
            </CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.totalInvoices)}</div>
            <p className="text-xs text-muted-foreground mt-1">{"Unpaid or partially paid"}</p>
          </CardContent>
        </Card>
      </div>

      {filters}

      {/* Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-semibold">
            {"Invoices Breakdown"} ({formatNumber(data.items.length)})
          </h2>
        </div>

        {data.items.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
              <table className="w-full min-w-[750px] text-sm">
                <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b">
                  <tr>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="invoiceNo"
                        title={"Invoice #"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="supplierName"
                        title={"Supplier"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="warehouseName"
                        title={"Warehouse"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="dueDate"
                        title={"Due Date"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex justify-end">
                        <TableSortHeader
                          field="amount"
                          title={"Total (ETB)"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                          className="justify-end -mr-2 ml-0"
                        />
                      </div>
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex justify-end">
                        <TableSortHeader
                          field="paidAmount"
                          title={"Paid (ETB)"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                          className="justify-end -mr-2 ml-0"
                        />
                      </div>
                    </th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex justify-end">
                        <TableSortHeader
                          field="balanceDue"
                          title={"Balance Due"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                          className="justify-end -mr-2 ml-0"
                        />
                      </div>
                    </th>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="status"
                        title={"Status"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedItems.map((item) => {
                    const due = item.dueDate ? new Date(item.dueDate) : null;
                    return (
                      <tr key={item.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                          {item.invoiceNo}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          <div>{item.supplierName}</div>
                          {item.supplierPhone && (
                            <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                              {item.supplierPhone}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">{item.warehouseName}</td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          {due ? (
                            <div>
                              {formatDateOnly(due, {
                                calendar: calendarPreference,
                                style: "short",
                              })}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">{"None"}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono text-muted-foreground whitespace-nowrap">
                          {formatETB(item.amount)}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono text-emerald-600 font-medium whitespace-nowrap">
                          {formatETB(item.paidAmount)}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono font-bold text-rose-600 whitespace-nowrap">
                          {formatETB(item.balanceDue)}
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          {item.isOverdue ? (
                            <Badge variant="destructive" className="text-[10px]">
                              {"OVERDUE"}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              {formatEnumValue(item.status)}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {paginatedItems.map((item) => {
                const due = item.dueDate ? new Date(item.dueDate) : null;
                return (
                  <div
                    key={item.id}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-sm font-bold text-primary">
                          {item.invoiceNo}
                        </div>
                        <div className="font-semibold text-sm text-foreground mt-0.5">
                          {item.supplierName}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {item.warehouseName}
                          {item.supplierPhone && ` • ${item.supplierPhone}`}
                        </div>
                      </div>
                      <div className="shrink-0">
                        {item.isOverdue ? (
                          <Badge variant="destructive" className="text-[10px]">
                            {"OVERDUE"}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            {formatEnumValue(item.status)}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-muted/30 rounded p-2.5 text-xs text-center">
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Total (ETB)"}
                        </div>
                        <div className="font-mono font-medium text-muted-foreground mt-0.5">
                          {formatETB(item.amount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Paid (ETB)"}
                        </div>
                        <div className="font-mono font-medium text-emerald-600 mt-0.5">
                          {formatETB(item.paidAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Balance Due"}
                        </div>
                        <div className="font-mono font-bold text-rose-600 mt-0.5">
                          {formatETB(item.balanceDue)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
                      <span>{"Due Date"}</span>
                      <span className="font-medium text-foreground">
                        {due ? formatDateOnly(due, { calendar: calendarPreference, style: "short" }) : "None"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <TablePagination
              page={page}
              pageSize={pageSize}
              totalCount={data.items.length}
              onPageChange={setPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setPage(1);
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
