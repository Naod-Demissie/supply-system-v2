"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { CreditCard, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { TablePagination } from "@/components/shared/TablePagination";
import { formatETB, formatNumber } from "@/lib/money";

export interface CreditReceivableReportData {
  totalAccounts: number;
  totalReceivable: string;
  items: Array<{
    id: string;
    name: string;
    phone?: string | null;
    warehouseName: string;
    balance: string;
    lastPaymentDate?: Date | null;
    lastPaymentAmount?: string | null;
    daysSincePayment?: number | null;
  }>;
}

export function CreditReceivableReportView({
  data,
  filters,
}: {
  data: CreditReceivableReportData;
  filters?: React.ReactNode;
}) {
  const calendarPreference = useCalendarPreference();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    data.items,
    "name",
    "asc"
  );

  const paginatedItems = sortedItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total Outstanding Balance"}
            </CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatETB(data.totalReceivable)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Total uncollected credit extended to customers"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Credit Accounts"}
            </CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.totalAccounts)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Customer accounts with non-zero balance"}
            </p>
          </CardContent>
        </Card>
      </div>

      {filters}

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">
            {"Customer Accounts Breakdown"} ({data.items.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.items.length === 0 ? (
            <TableEmptyState />
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
                <table className="w-full min-w-[700px] text-sm">
                  <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b">
                    <tr>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="name"
                          title={"Customer"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="phone"
                          title={"Phone"}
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
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="balance"
                            title={"Outstanding Balance"}
                            activeField={sortBy}
                            direction={sortDirection}
                            onSort={toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="lastPaymentDate"
                          title={"Last Payment Date"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="lastPaymentAmount"
                            title={"Last Amount"}
                            activeField={sortBy}
                            direction={sortDirection}
                            onSort={toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedItems.map((item) => {
                      const lDate = item.lastPaymentDate
                        ? new Date(item.lastPaymentDate)
                        : null;
                      return (
                        <tr key={item.id} className="hover:bg-muted/20">
                          <td className="py-3 px-4 text-xs font-medium">
                            {item.name}
                          </td>
                          <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                            {item.phone || "-"}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {item.warehouseName}
                          </td>
                          <td className="py-3 px-4 text-xs text-right font-bold font-mono whitespace-nowrap text-purple-700 dark:text-purple-400">
                            {formatETB(item.balance)}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {lDate ? (
                              <div>
                                {formatDateOnly(lDate, {
                                  calendar: calendarPreference,
                                  style: "short",
                                })}{" "}
                                {item.daysSincePayment != null && (
                                  <span className="text-[10px] text-muted-foreground">
                                    ({`${item.daysSincePayment}d ago`})
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground text-[10px]">{"No payments yet"}</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-right text-emerald-600 font-mono font-medium whitespace-nowrap">
                            {item.lastPaymentAmount ? `ETB ${item.lastPaymentAmount}` : "-"}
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
                  const lDate = item.lastPaymentDate ? new Date(item.lastPaymentDate) : null;
                  return (
                    <div
                      key={item.id}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-base text-foreground">
                            {item.name}
                          </div>
                          {item.phone && (
                            <div className="text-muted-foreground text-xs font-mono mt-0.5">
                              {item.phone}
                            </div>
                          )}
                        </div>
                        <Badge variant="outline" className="text-xs shrink-0">
                          {item.warehouseName}
                        </Badge>
                      </div>

                      <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Outstanding Balance"}
                        </div>
                        <div className="font-mono text-sm font-bold text-purple-700 dark:text-purple-400">
                          {formatETB(item.balance)}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t">
                        <div>
                          <div className="text-muted-foreground text-[10px]">
                            {"Last Payment Date"}
                          </div>
                          <div className="text-xs font-medium">
                            {lDate ? (
                              <span>
                                {formatDateOnly(lDate, {
                                  calendar: calendarPreference,
                                  style: "short",
                                })}{" "}
                                {item.daysSincePayment != null && (
                                  <span className="text-[10px] text-muted-foreground">
                                    ({`${item.daysSincePayment}d ago`})
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">{"No payments yet"}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-muted-foreground text-[10px]">
                            {"Last Amount"}
                          </div>
                          <div className="font-mono text-xs font-medium text-emerald-600">
                            {item.lastPaymentAmount ? `ETB ${item.lastPaymentAmount}` : "-"}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <TablePagination
                page={page}
                pageSize={pageSize}
                totalCount={sortedItems.length}
                onPageChange={setPage}
                onPageSizeChange={(newSize) => {
                  setPageSize(newSize);
                  setPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
