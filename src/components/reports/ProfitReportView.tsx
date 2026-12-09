"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatETB, formatNumber } from "@/lib/money";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  Wallet,
} from "lucide-react";

export interface ProfitReportData {
  revenueExVat: string;
  cogs: string;
  grossProfit: string;
  grossMarginPct: number;
  operatingExpenses: string;
  netProfit: string;
  branchBreakdown: Array<{
    warehouseId: string;
    warehouseName: string;
    revenue: string;
    cogs: string;
    grossProfit: string;
    grossMarginPct: number;
    expenses: string;
    netProfit: string;
  }>;
}

export function ProfitReportView({
  data,
  filters,
}: {
  data: ProfitReportData;
  filters?: React.ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { sortBy, sortDirection, toggleSort, sortedItems } = useClientSort(
    data.branchBreakdown,
    "warehouseName",
    "asc"
  );

  const paginatedBreakdown = sortedItems.slice(
    (page - 1) * pageSize,
    page * pageSize
  );
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Revenue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Revenue (ex-VAT)"}
            </CardTitle>
            <DollarSign className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.revenueExVat)}</div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Excludes 15% VAT"}
            </p>
          </CardContent>
        </Card>

        {/* COGS */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Cost of Goods Sold (COGS)"}
            </CardTitle>
            <TrendingDown className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.cogs)}</div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Acquisition cost snapshot per base unit"}
            </p>
          </CardContent>
        </Card>

        {/* Gross Profit & Margin */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Gross Profit"}
            </CardTitle>
            <PieChart className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.grossProfit)}</div>
            <div className="mt-1 flex items-center gap-1.5">
              <Badge variant="secondary" className="text-xs font-semibold">
                {data.grossMarginPct}% {"Gross Margin"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Operating Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Operating Expenses"}
            </CardTitle>
            <Wallet className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatETB(data.operatingExpenses)}
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Rent, salaries, utilities, supplies"}
            </p>
          </CardContent>
        </Card>

        {/* Net Profit */}
        <Card className="sm:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Net Profit"}
            </CardTitle>
            <TrendingUp className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.netProfit)}</div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Bottom-line profit after inventory acquisition costs and operating expenses"}
            </p>
          </CardContent>
        </Card>
      </div>

      {filters}

      {/* Warehouse Breakdown Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm sm:text-base font-semibold">
            {"Warehouse Performance Breakdown"} ({formatNumber(data.branchBreakdown.length)})
          </h2>
        </div>

        {data.branchBreakdown.length === 0 ? (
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
                          field="revenue"
                          title={"Revenue (ex-VAT)"}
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
                          field="cogs"
                          title={"Cost of Goods Sold (COGS)"}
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
                          field="grossProfit"
                          title={"Gross Profit"}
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
                          field="grossMarginPct"
                          title={"Margin %"}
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
                          field="expenses"
                          title={"Expenses"}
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
                          field="netProfit"
                          title={"Net Profit"}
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
                  {paginatedBreakdown.map((b) => {
                    const isPositive = Number(b.netProfit) >= 0;
                    return (
                      <tr key={b.warehouseId} className="hover:bg-muted/20">
                        <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                          {b.warehouseName}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-mono whitespace-nowrap">
                          {formatETB(b.revenue)}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground text-right text-xs font-mono whitespace-nowrap">
                          {formatETB(b.cogs)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-mono font-semibold whitespace-nowrap text-emerald-600">
                          {formatETB(b.grossProfit)}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-mono whitespace-nowrap">
                          {b.grossMarginPct}%
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-mono text-rose-600 whitespace-nowrap">
                          {formatETB(b.expenses)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right text-xs font-mono font-bold whitespace-nowrap ${
                            isPositive ? "text-teal-700 dark:text-teal-400" : "text-destructive"
                          }`}
                        >
                          {formatETB(b.netProfit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {paginatedBreakdown.map((b) => {
                const isPositive = Number(b.netProfit) >= 0;
                return (
                  <div
                    key={b.warehouseId}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-base text-foreground">
                        {b.warehouseName}
                      </div>
                      <div className="text-right">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Net Profit"}
                        </div>
                        <div
                          className={`font-mono text-sm font-bold ${
                            isPositive ? "text-teal-700 dark:text-teal-400" : "text-destructive"
                          }`}
                        >
                          {formatETB(b.netProfit)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2.5 text-xs">
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Revenue (ex-VAT)"}
                        </div>
                        <div className="font-mono font-medium text-foreground mt-0.5">
                          {formatETB(b.revenue)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Cost of Goods Sold (COGS)"}
                        </div>
                        <div className="font-mono text-muted-foreground mt-0.5">
                          {formatETB(b.cogs)}
                        </div>
                      </div>
                      <div className="pt-1.5 border-t">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Gross Profit"}
                        </div>
                        <div className="font-mono font-bold text-emerald-600 mt-0.5">
                          {formatETB(b.grossProfit)} ({formatNumber(b.grossMarginPct)}%)
                        </div>
                      </div>
                      <div className="text-right pt-1.5 border-t">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Expenses"}
                        </div>
                        <div className="font-mono font-medium text-rose-600 mt-0.5">
                          {formatETB(b.expenses)}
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
              totalCount={data.branchBreakdown.length}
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
