"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle } from "lucide-react";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatNumber } from "@/lib/money";

export interface LowStockReportData {
  totalLowStock: number;
  items: Array<{
    id: string;
    warehouseName: string;
    productId: string;
    productName: string;
    genericName?: string | null;
    sku: string;
    categoryName: string;
    onHand: number;
    reorderLevel: number;
    deficit: number;
  }>;
}

export function LowStockReportView({
  data,
  filters,
}: {
  data: LowStockReportData;
  filters?: React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    data.items,
    "deficit",
    "desc"
  );

  const paginatedItems = sortedItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  return (
    <div className="space-y-6">
      {/* KPI Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="sm:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total Low Stock Items"}
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatNumber(data.totalLowStock)} {"Products"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {"Currently at or below minimum warehouse reorder levels"}
            </p>
          </CardContent>
        </Card>
      </div>

      {filters}

      {/* Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-semibold">
            {"Low Stock Items"} ({formatNumber(data.items.length)})
          </h2>
        </div>

        {data.items.length === 0 ? (
          <TableEmptyState />
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
              <table className="w-full min-w-[650px] text-sm">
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
                        field="categoryName"
                        title={"Category"}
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
                          field="onHand"
                          title={"On Hand"}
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
                          field="reorderLevel"
                          title={"Reorder Level"}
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
                          field="deficit"
                          title={"Deficit"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={toggleSort}
                          className="justify-end -mr-2 ml-0"
                        />
                      </div>
                    </th>
                    <th className="py-3 px-4 text-left whitespace-nowrap">
                      <TableSortHeader
                        field="onHand"
                        title={"Status"}
                        activeField={sortBy}
                        direction={sortDirection}
                        onSort={toggleSort}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/20">
                      <td className="py-3 px-4 text-xs font-medium">
                        <div>{item.productName}</div>
                        {item.genericName && (
                          <div className="text-[10px] text-muted-foreground">
                            {item.genericName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                        {item.categoryName}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">{item.warehouseName}</td>
                      <td className="py-3 px-4 text-xs text-right font-mono font-semibold whitespace-nowrap">
                        {formatNumber(item.onHand)}
                      </td>
                      <td className="py-3 px-4 text-xs text-right font-mono text-muted-foreground whitespace-nowrap">
                        {formatNumber(item.reorderLevel)}
                      </td>
                      <td className="py-3 px-4 text-xs text-right font-mono font-bold text-destructive whitespace-nowrap">
                        -{formatNumber(item.deficit)}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {item.onHand === 0 ? (
                          <Badge variant="destructive" className="text-[10px]">
                            {"OUT OF STOCK"}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800">
                            {"LOW STOCK"}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {paginatedItems.map((item) => (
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
                        {item.categoryName} • {item.warehouseName}
                      </div>
                    </div>
                    <div className="shrink-0">
                      {item.onHand === 0 ? (
                        <Badge variant="destructive" className="text-[10px]">
                          {"OUT OF STOCK"}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px] bg-amber-100 text-amber-800">
                          {"LOW STOCK"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-muted/30 rounded p-2.5 text-xs text-center">
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"On Hand"}
                      </div>
                      <div className="font-mono font-bold mt-0.5">
                        {formatNumber(item.onHand)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Reorder Level"}
                      </div>
                      <div className="font-mono text-muted-foreground mt-0.5">
                        {formatNumber(item.reorderLevel)}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Deficit"}
                      </div>
                      <div className="font-mono font-bold text-destructive mt-0.5">
                        -{formatNumber(item.deficit)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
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
