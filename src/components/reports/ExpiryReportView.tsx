"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Clock, ShieldAlert, Calendar } from "lucide-react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatETB, formatNumber } from "@/lib/money";

export interface ExpiryReportData {
  alertDays: number;
  expiredCount: number;
  expiringSoonCount: number;
  totalBatches: number;
  totalValueAtRisk: string;
  items: Array<{
    id: string;
    warehouseName: string;
    productId: string;
    productName: string;
    genericName?: string | null;
    sku: string;
    batchNumber: string;
    expiryDate: Date;
    daysRemaining: number;
    isExpired: boolean;
    quantityOnHand: number;
    unitCost: string;
    valueAtRisk: string;
  }>;
}

function ExpiryItemsTable({
  items,
}: {
  items: ExpiryReportData["items"];
}) {
  const calendarPreference = useCalendarPreference();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    items,
    "expiryDate",
    "asc"
  );

  const paginatedItems = sortedItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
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
                      field="productName"
                      title={"Product"}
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
                      field="batchNumber"
                      title={"Batch #"}
                      activeField={sortBy}
                      direction={sortDirection}
                      onSort={toggleSort}
                    />
                  </th>
                  <th className="py-3 px-4 text-left whitespace-nowrap">
                    <TableSortHeader
                      field="expiryDate"
                      title={"Expiry Date"}
                      activeField={sortBy}
                      direction={sortDirection}
                      onSort={toggleSort}
                    />
                  </th>
                  <th className="py-3 px-4 text-left whitespace-nowrap">
                    <TableSortHeader
                      field="daysRemaining"
                      title={"Status"}
                      activeField={sortBy}
                      direction={sortDirection}
                      onSort={toggleSort}
                    />
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="flex justify-end">
                      <TableSortHeader
                        field="quantityOnHand"
                        title={"Qty"}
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
                        field="unitCost"
                        title={"Unit Cost"}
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
                        field="valueAtRisk"
                        title={"Value at Risk"}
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
                  const exp = new Date(item.expiryDate);
                  return (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="py-3 px-4 text-xs font-medium">
                        <div>{item.productName}</div>
                        {item.genericName && (
                          <div className="text-[10px] text-muted-foreground">
                            {item.genericName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">{item.warehouseName}</td>
                      <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">
                        {item.batchNumber}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {formatDateOnly(exp, {
                          calendar: calendarPreference,
                          style: "short",
                        })}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {item.isExpired ? (
                          <Badge variant="destructive" className="text-[10px]">
                            {`EXPIRED (${`${Math.abs(item.daysRemaining)}d`} ago)`}
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="bg-amber-100 text-[10px] text-amber-800"
                          >
                            {`${formatNumber(item.daysRemaining)} days left`}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono font-medium whitespace-nowrap">
                        {formatNumber(item.quantityOnHand)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono text-muted-foreground whitespace-nowrap">
                        {formatETB(item.unitCost)}
                      </td>
                      <td className="py-3 px-4 text-right text-xs font-mono font-bold text-destructive whitespace-nowrap">
                        {formatETB(item.valueAtRisk)}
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
              const exp = new Date(item.expiryDate);
              return (
                <div
                  key={item.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-base text-foreground">
                        {item.productName}
                      </div>
                      {item.genericName && (
                        <div className="text-xs text-muted-foreground">
                          {item.genericName}
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Batch: <span className="font-mono font-medium text-foreground">{item.batchNumber}</span> • {item.warehouseName}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {item.isExpired ? (
                        <Badge variant="destructive" className="text-[10px]">
                          {`EXPIRED (${`${Math.abs(item.daysRemaining)}d`} ago)`}
                        </Badge>
                      ) : (
                        <Badge
                          variant="secondary"
                          className="bg-amber-100 text-[10px] text-amber-800"
                        >
                          {`${item.daysRemaining} days left`}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-muted/30 rounded p-2.5 text-xs text-center">
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Qty"}
                      </div>
                      <div className="font-mono font-bold mt-0.5">
                        {formatNumber(item.quantityOnHand)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Unit Cost"}
                      </div>
                      <div className="font-mono font-medium text-muted-foreground mt-0.5">
                        {formatETB(item.unitCost)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Value at Risk"}
                      </div>
                      <div className="font-mono font-bold text-destructive mt-0.5">
                        {formatETB(item.valueAtRisk)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
                    <span>{"Expiry Date"}</span>
                    <span className="font-mono font-medium text-foreground">
                      {formatDateOnly(exp, { calendar: calendarPreference, style: "short" })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={items.length}
            onPageChange={setPage}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}

export function ExpiryReportView({
  data,
  filters,
}: {
  data: ExpiryReportData;
  filters?: React.ReactNode;
}) {
  const expiredItems = data.items.filter((item) => item.isExpired);
  const expiringItems = data.items.filter((item) => !item.isExpired);

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Expired Batches"}
            </CardTitle>
            <ShieldAlert className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(data.expiredCount)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{"Requires quarantine / disposal"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Expiring Within Period"}
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(data.expiringSoonCount)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {`Within ${formatNumber(data.alertDays)} days window`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Value at Risk"}
            </CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatETB(data.totalValueAtRisk)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{"Total at acquisition cost"}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Monitoring Window"}
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.alertDays)} Days</div>
            <p className="text-xs text-muted-foreground mt-1">
              {`${data.totalBatches} total affected batches`}
            </p>
          </CardContent>
        </Card>
      </div>

      {filters}

      <Tabs defaultValue="expired" className="w-full space-y-4">
        <div className="w-full max-w-full overflow-x-auto overflow-y-hidden pb-1 -mb-1">
          <TabsList className="!h-10 w-max max-w-none justify-start rounded-xl border-0 bg-stone-100/90 p-1 dark:border-0 dark:bg-zinc-800/80">
            <TabsTrigger
              value="expired"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold text-muted-foreground transition-all hover:text-foreground data-active:bg-white data-active:text-stone-900 data-active:shadow-xs dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none sm:text-sm"
            >
              <ShieldAlert className="size-4" />
              <span>{"Expired Batches"}</span>
              <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                {expiredItems.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="expiring"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold text-muted-foreground transition-all hover:text-foreground data-active:bg-white data-active:text-stone-900 data-active:shadow-xs dark:data-active:bg-zinc-700/90 dark:data-active:text-zinc-100 dark:data-active:shadow-none sm:text-sm"
            >
              <Clock className="size-4" />
              <span>{"Expiring Within Period"}</span>
              <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                {expiringItems.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="expired" className="mt-0 outline-none">
          <ExpiryItemsTable items={expiredItems} />
        </TabsContent>
        <TabsContent value="expiring" className="mt-0 outline-none">
          <ExpiryItemsTable items={expiringItems} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
