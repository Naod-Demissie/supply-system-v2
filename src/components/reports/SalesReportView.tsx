"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, DollarSign, Receipt, CreditCard, Package } from "lucide-react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useClientSort } from "@/components/shared/useClientSort";
import { formatETB, formatNumber } from "@/lib/money";
import { formatEnumValue } from "@/lib/format-enum";

export interface SalesReportData {
  salesCount: number;
  totalSubtotal: string;
  totalVat: string;
  totalGross: string;
  totalCollected?: string;
  totalCredit?: string;
  paymentBreakdown: Record<string, string>;
  topProducts: Array<{
    id: string;
    name: string;
    sku: string;
    quantity: number;
    revenue: string;
  }>;
  sales: Array<{
    id: string;
    receiptNo: string;
    soldAt: Date;
    soldByName: string;
    warehouseName: string;
    subtotal: string;
    vatAmount: string;
    total: string;
    payments: Array<{
      method: string;
      amount: string;
    }>;
  }>;
}

export function SalesReportView({
  data,
  filters,
}: {
  data: SalesReportData;
  filters?: React.ReactNode;
}) {
  const calendarPreference = useCalendarPreference();

  const [productPage, setProductPage] = useState(1);
  const [productPageSize, setProductPageSize] = useState(10);
  const [salesPage, setSalesPage] = useState(1);
  const [salesPageSize, setSalesPageSize] = useState(10);

  const productSort = useClientSort(data.topProducts, "revenue", "desc");
  const salesSort = useClientSort(data.sales, "soldAt", "desc");

  const paginatedProducts = productSort.sortedItems.slice(
    (productPage - 1) * productPageSize,
    productPage * productPageSize
  );

  const paginatedSales = salesSort.sortedItems.slice(
    (salesPage - 1) * salesPageSize,
    salesPage * salesPageSize
  );

  const getLocalizedPaymentMethod = (method: string) => {
    switch (method.toUpperCase()) {
      case "CASH":
        return "Cash";
      case "TELEBIRR":
        return "Telebirr";
      case "CBE_BIRR":
      case "CBEBIRR":
        return "CBE Birr";
      case "CARD":
        return "Card";
      case "CREDIT":
        return "Credit";
      case "BANK_TRANSFER":
        return "Bank Transfer";
      default:
        return formatEnumValue(method);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total Gross Sales"}
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.totalGross)}</div>
            <div className="text-xs text-muted-foreground mt-1 flex flex-col gap-0.5">
              <span>{"Transactions Count"}: {formatNumber(data.salesCount)}</span>
              {data.totalCredit && Number(data.totalCredit) > 0 && (
                <span className="text-muted-foreground">
                  Collected: {formatETB(data.totalCollected ?? "0")} • Credit: {formatETB(data.totalCredit)}
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Subtotal (Ex-VAT)"}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.totalSubtotal)}</div>
            <p className="text-xs text-muted-foreground mt-1">Net sales revenue</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Total VAT (15%)"}
            </CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.totalVat)}</div>
            <p className="text-xs text-muted-foreground mt-1">15% Standard VAT</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Payment Methods Breakdown"}
            </CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {Object.entries(data.paymentBreakdown).map(([method, amount]) => (
                <div key={method} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{getLocalizedPaymentMethod(method)}:</span>
                  <span className="font-semibold">{formatETB(amount)}</span>
                </div>
              ))}
              {Object.keys(data.paymentBreakdown).length === 0 && (
                <span className="text-xs text-muted-foreground">{"No data available for the selected filters"}</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {filters}

      <Tabs defaultValue="products" className="w-full space-y-4">
        <div className="max-w-full overflow-x-auto overflow-y-hidden">
          <TabsList className="!h-10 w-max bg-stone-100/90 p-1 rounded-xl border-0 dark:border-0 dark:bg-zinc-800/80">
            <TabsTrigger
              value="products"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Package className="size-4" />
              <span>{"Top Selling Products"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {data.topProducts.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="transactions"
              className="flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all text-muted-foreground hover:text-foreground data-active:bg-white dark:data-active:bg-zinc-700/90 data-active:text-stone-900 dark:data-active:text-zinc-100 data-active:shadow-xs dark:data-active:shadow-none"
            >
              <Receipt className="size-4" />
              <span>{"Sales Transactions"}</span>
              <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
                {data.sales.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="products" className="mt-0 outline-none space-y-3">
          {data.topProducts.length === 0 ? (
            <TableEmptyState />
          ) : (
            <>
              {/* Desktop Products Table */}
              <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
                <table className="w-full min-w-[500px] text-sm">
                  <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b">
                    <tr>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="name"
                          title={"Product"}
                          activeField={productSort.sortBy}
                          direction={productSort.sortDirection}
                          onSort={productSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="sku"
                          title={"SKU"}
                          activeField={productSort.sortBy}
                          direction={productSort.sortDirection}
                          onSort={productSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="quantity"
                            title={"Units Sold"}
                            activeField={productSort.sortBy}
                            direction={productSort.sortDirection}
                            onSort={productSort.toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="revenue"
                            title={"Revenue (ETB)"}
                            activeField={productSort.sortBy}
                            direction={productSort.sortDirection}
                            onSort={productSort.toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/20">
                        <td className="py-3 px-4 font-medium text-xs">{p.name}</td>
                        <td className="py-3 px-4 text-xs font-mono text-muted-foreground whitespace-nowrap">{p.sku}</td>
                        <td className="py-3 px-4 text-xs text-right font-mono font-semibold whitespace-nowrap">
                          {formatNumber(p.quantity)}
                        </td>
                        <td className="py-3 px-4 text-xs text-right font-mono font-semibold text-emerald-600 whitespace-nowrap">
                          {formatETB(p.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Products Card View (down to 360px) */}
              <div className="md:hidden space-y-3">
                {paginatedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-base text-foreground">
                          {p.name}
                        </div>
                        <div className="text-xs font-mono text-muted-foreground mt-0.5">
                          SKU: {p.sku}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Revenue (ETB)"}
                        </div>
                        <div className="font-mono text-sm font-bold text-emerald-600">
                          {formatETB(p.revenue)}
                        </div>
                      </div>
                    </div>

                    <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                      <span className="text-muted-foreground text-[10px] uppercase font-semibold">
                        {"Units Sold"}
                      </span>
                      <span className="font-mono font-bold text-foreground">
                        {formatNumber(p.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <TablePagination
                page={productPage}
                pageSize={productPageSize}
                totalCount={data.topProducts.length}
                onPageChange={setProductPage}
                onPageSizeChange={(newSize) => {
                  setProductPageSize(newSize);
                  setProductPage(1);
                }}
              />
            </>
          )}
        </TabsContent>

        <TabsContent value="transactions" className="mt-0 outline-none space-y-3">
          {data.sales.length === 0 ? (
            <TableEmptyState />
          ) : (
            <>
              {/* Desktop Transactions Table */}
              <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
                <table className="w-full min-w-[750px] text-sm">
                  <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b">
                    <tr>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="receiptNo"
                          title={"Receipt #"}
                          activeField={salesSort.sortBy}
                          direction={salesSort.sortDirection}
                          onSort={salesSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="soldAt"
                          title={"Date"}
                          activeField={salesSort.sortBy}
                          direction={salesSort.sortDirection}
                          onSort={salesSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="warehouseName"
                          title={"Warehouse"}
                          activeField={salesSort.sortBy}
                          direction={salesSort.sortDirection}
                          onSort={salesSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">
                        <TableSortHeader
                          field="soldByName"
                          title={"Sold By"}
                          activeField={salesSort.sortBy}
                          direction={salesSort.sortDirection}
                          onSort={salesSort.toggleSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="subtotal"
                            title={"Subtotal"}
                            activeField={salesSort.sortBy}
                            direction={salesSort.sortDirection}
                            onSort={salesSort.toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="vatAmount"
                            title={"VAT"}
                            activeField={salesSort.sortBy}
                            direction={salesSort.sortDirection}
                            onSort={salesSort.toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex justify-end">
                          <TableSortHeader
                            field="total"
                            title={"Total"}
                            activeField={salesSort.sortBy}
                            direction={salesSort.sortDirection}
                            onSort={salesSort.toggleSort}
                            className="justify-end -mr-2 ml-0"
                          />
                        </div>
                      </th>
                      <th className="py-3 px-4 text-left whitespace-nowrap">{"Payment"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginatedSales.map((sale) => {
                      const d = new Date(sale.soldAt);
                      return (
                        <tr key={sale.id} className="hover:bg-muted/20">
                          <td className="py-3 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                            {sale.receiptNo}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {formatDateOnly(d, {
                              calendar: calendarPreference,
                              style: "short",
                            })}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">{sale.warehouseName}</td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">{sale.soldByName}</td>
                          <td className="py-3 px-4 text-xs text-right font-mono whitespace-nowrap">
                            {formatETB(sale.subtotal)}
                          </td>
                          <td className="py-3 px-4 text-xs text-right font-mono text-muted-foreground whitespace-nowrap">
                            {formatETB(sale.vatAmount)}
                          </td>
                          <td className="py-3 px-4 text-xs text-right font-mono font-bold text-foreground whitespace-nowrap">
                            {formatETB(sale.total)}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <div className="flex flex-wrap gap-1">
                              {sale.payments.map((p, idx) => (
                                <Badge key={idx} variant="outline" className="text-[10px]">
                                  {getLocalizedPaymentMethod(p.method)}
                                </Badge>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Transactions Card View (down to 360px) */}
              <div className="md:hidden space-y-3">
                {paginatedSales.map((sale) => {
                  const d = new Date(sale.soldAt);
                  return (
                    <div
                      key={sale.id}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono text-sm font-bold text-primary">
                            {sale.receiptNo}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {sale.warehouseName} • {sale.soldByName}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                            {"Total"}
                          </div>
                          <div className="font-mono text-sm font-bold text-foreground">
                            {formatETB(sale.total)}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                            {"Subtotal"}
                          </div>
                          <div className="font-mono font-medium text-foreground mt-0.5">
                            {formatETB(sale.subtotal)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                            {"VAT"}
                          </div>
                          <div className="font-mono text-muted-foreground mt-0.5">
                            {formatETB(sale.vatAmount)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
                        <span>
                          {formatDateOnly(d, { calendar: calendarPreference, style: "short" })}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {sale.payments.map((p, idx) => (
                            <Badge key={idx} variant="outline" className="text-[10px]">
                              {getLocalizedPaymentMethod(p.method)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <TablePagination
                page={salesPage}
                pageSize={salesPageSize}
                totalCount={data.sales.length}
                onPageChange={setSalesPage}
                onPageSizeChange={(newSize) => {
                  setSalesPageSize(newSize);
                  setSalesPage(1);
                }}
              />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
