"use client";

import React from "react";
import Link from "next/link";
import {
  TrendingUp,
  DollarSign,
  AlertTriangle,
  Clock,
  ArrowRight,
  Building2,
  FileText,
  CreditCard,
  PlusCircle,
  Receipt,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SalesTrendCard } from "./SalesTrendCard";
import { formatETB } from "@/lib/money";



interface SystemAdminDashboardProps {
  locale: string;
  selectedWarehouseId?: string;
  data: {
    todayGrossSales: string;
    todaySalesCount: number;
    trendData: Array<{ date: string; fullDate: string; sales: number }>;
    monthRevenueExVat: string;
    monthNetProfit: string;
    monthGrossMarginPct: number;
    expiringSoonCount: number;
    lowStockCount: number;
    totalPayables: string;
    totalReceivable: string;
    branchStats: Array<{
      id: string;
      name: string;
      code: string;
      salesCount: number;
      grossSales: string;
      grossProfit: string;
    }>;
  };
}

export function SystemAdminDashboard({ locale, selectedWarehouseId, data }: SystemAdminDashboardProps) {
  const branchQuery = selectedWarehouseId ? `?warehouseId=${encodeURIComponent(selectedWarehouseId)}` : "";

  return (
    <div className="space-y-6">
      {/* KPI Cards Row 1: Sales & Financials */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Today's Gross Sales"}
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatETB(data.todayGrossSales, locale as "en" | "am")}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {data.todaySalesCount} {"transactions today"}
            </p>
          </CardContent>
        </Card>

        {/* Month Net Profit */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Profit This Month"}
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatETB(data.monthNetProfit, locale as "en" | "am")}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              {Number(data.monthRevenueExVat) > 0 ? (
                <Badge variant="secondary" className="text-[10px]">
                  {data.monthGrossMarginPct}% {"Margin"}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] text-muted-foreground">
                  Margin: N/A
                </Badge>
              )}
              <span className="text-[10px] text-muted-foreground">{"This month"}</span>
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alert */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Low Stock Alert"}
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.lowStockCount} {"Products"}
            </div>
            <Link
              href={`/${locale}/reports/low-stock${branchQuery}`}
              className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
            >
              <span>{"View shortage report"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        {/* Expiring Soon Alert */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
              {"Expiring Soon Alert"}
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.expiringSoonCount} {"Batches"}
            </div>
            <Link
              href={`/${locale}/reports/expiry${branchQuery}`}
              className="text-xs text-primary hover:underline flex items-center gap-1 mt-1"
            >
              <span>{"View value at risk"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* KPI Cards Row 2: Payables & Receivables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="shrink-0 p-2.5 text-muted-foreground">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase font-medium">
                  {"Supplier Payables"}
                </p>
                <div className="text-xl font-bold">
                  {formatETB(data.totalPayables, locale as "en" | "am")}
                </div>
              </div>
            </div>
            <Link
              href={`/${locale}/reports/payables`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "text-xs w-full sm:w-auto justify-center shrink-0 whitespace-nowrap",
              })}
            >
              <span>{"Manage"}</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="shrink-0 p-2.5 text-muted-foreground">
                <CreditCard className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase font-medium">
                  {"Customer Credit"}
                </p>
                <div className="text-xl font-bold">
                  {formatETB(data.totalReceivable, locale as "en" | "am")}
                </div>
              </div>
            </div>
            <Link
              href={`/${locale}/reports/credit`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "text-xs w-full sm:w-auto justify-center shrink-0 whitespace-nowrap",
              })}
            >
              <span>{"Manage"}</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Bar (positioned at the top, right above the chart) */}
      <div className="flex flex-col sm:flex-row flex-wrap items-center gap-2.5">
        <Link
          href={`/${locale}/sales/new`}
          className={buttonVariants({
            size: "sm",
            className: "text-xs w-full sm:w-auto justify-center font-semibold shadow-xs",
          })}
        >
          <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
          <span>New Sale</span>
        </Link>
        <Link
          href={`/${locale}/expenses`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "text-xs w-full sm:w-auto justify-center font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
          })}
        >
          <Receipt className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
          <span>{"Record Expense"}</span>
        </Link>
        <Link
          href={`/${locale}/reports/sales`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "text-xs w-full sm:w-auto justify-center font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
          })}
        >
          <BarChart3 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
          <span>{"Detailed Reports"}</span>
        </Link>
      </div>

      {/* Sales Trend Chart */}
      <SalesTrendCard
        key={selectedWarehouseId ?? "ALL"}
        initialData={data.trendData}
        selectedWarehouseId={selectedWarehouseId}
        scope="system"
      />

      {/* Multi-Warehouse Performance Comparison */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold">
              {"Warehouse Comparison"}
            </CardTitle>
            <CardDescription>
              Performance breakdown for all active warehouses this month (Organization-wide comparison)
            </CardDescription>
          </div>
          <Link
            href={`/${locale}/reports/profit`}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "text-xs w-full sm:w-auto justify-center",
            })}
          >
            <span>{"Full P&L Report"}</span>
            <ArrowRight className="h-3 w-3 ml-1" />
          </Link>
        </CardHeader>
        <CardContent>
          {/* Mobile Card List (< md) */}
          <div className="space-y-3 md:hidden">
            {data.branchStats.map((b) => (
              <div
                key={b.id}
                className="rounded-lg border bg-card p-3 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>{b.name}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px]">
                    {b.code}
                  </Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[10px]">{"Sales Count"}</span>
                    <span className="font-medium">{b.salesCount}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">{"Gross Sales"}</span>
                    <span className="font-medium">{formatETB(b.grossSales, locale as "en" | "am")}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">{"Gross Profit"}</span>
                    <span className="font-bold text-emerald-600">{formatETB(b.grossProfit, locale as "en" | "am")}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block rounded-lg border bg-card shadow-xs overflow-x-auto">
            <Table className="min-w-[600px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">{"Warehouse"}</TableHead>
                  <TableHead className="whitespace-nowrap">{"Code"}</TableHead>
                  <TableHead className="text-right whitespace-nowrap">{"Sales Count"}</TableHead>
                  <TableHead className="text-right whitespace-nowrap">{"Gross Sales"}</TableHead>
                  <TableHead className="text-right font-semibold whitespace-nowrap">{"Gross Profit"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.branchStats.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-semibold text-xs flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                      <span>{b.name}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{b.code}</TableCell>
                    <TableCell className="text-xs text-right">{b.salesCount}</TableCell>
                    <TableCell className="text-xs text-right font-medium">
                      {formatETB(b.grossSales, locale as "en" | "am")}
                    </TableCell>
                    <TableCell className="text-xs text-right font-bold text-emerald-600">
                      {formatETB(b.grossProfit, locale as "en" | "am")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
