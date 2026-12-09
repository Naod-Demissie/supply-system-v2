"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Package, Layers, DollarSign } from "lucide-react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatETB, formatNumber } from "@/lib/money";

export interface ValuationReportData {
  totalQuantity: number;
  totalValuation: string;
  items: Array<{
    id: string;
    warehouseName: string;
    productId: string;
    productName: string;
    genericName?: string | null;
    sku: string;
    batchNumber: string;
    expiryDate: Date;
    quantityOnHand: number;
    unitCost: string;
    valuation: string;
  }>;
}

export function InventoryValuationReportView({
  data,
  filters,
}: {
  data: ValuationReportData;
  filters?: React.ReactNode;
}) {
  const calendarPreference = useCalendarPreference();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    data.items,
    "productName",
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
              {"Total Valuation"}
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.totalValuation)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Current asset value at cost price"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total Units in Stock"}
            </CardTitle>
            <Package className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.totalQuantity)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Total stock base units on hand"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Active Batches"}
            </CardTitle>
            <Layers className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(data.items.length)}</div>
            <p className="text-xs text-muted-foreground mt-1">{"Batches with positive physical inventory"}</p>
          </CardContent>
        </Card>
      </div>

      {filters}

      {/* Batches Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-semibold">
            {"Stock Valuation by Product"} ({formatNumber(data.items.length)})
          </h2>
        </div>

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
                          field="valuation"
                          title={"Valuation"}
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
                        <td className="py-3 px-4 font-mono text-xs whitespace-nowrap">{item.batchNumber}</td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          {formatDateOnly(exp, {
                            calendar: calendarPreference,
                            style: "short",
                          })}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono font-medium whitespace-nowrap">
                          {formatNumber(item.quantityOnHand)}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono text-muted-foreground whitespace-nowrap">
                          {formatETB(item.unitCost)}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono font-bold whitespace-nowrap text-teal-700 dark:text-teal-400">
                          {formatETB(item.valuation)}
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
                      <div className="text-right shrink-0">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Valuation"}
                        </div>
                        <div className="font-mono text-sm font-bold text-teal-700 dark:text-teal-400">
                          {formatETB(item.valuation)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2.5 text-xs">
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Qty"}
                        </div>
                        <div className="font-mono font-bold mt-0.5">
                          {formatNumber(item.quantityOnHand)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Unit Cost"}
                        </div>
                        <div className="font-mono text-muted-foreground mt-0.5">
                          {formatETB(item.unitCost)}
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
