"use client";

import React from "react";
import Link from "next/link";
import {
  TrendingUp,
  DollarSign,
  AlertTriangle,
  Clock,
  ArrowRight,
  FileText,
  CreditCard,
  PlusCircle,
  Receipt,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SalesTrendCard } from "./SalesTrendCard";

interface AdminDashboardProps {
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
  };
}

export function AdminDashboard({ locale, selectedWarehouseId, data }: AdminDashboardProps) {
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
            <div className="text-2xl font-bold">ETB {data.todayGrossSales}</div>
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
              ETB {data.monthNetProfit}
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <Badge variant="secondary" className="text-[10px]">
                {data.monthGrossMarginPct}% {"Margin"}
              </Badge>
              <span className="text-[10px] text-muted-foreground">{"Warehouse P&L"}</span>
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="shrink-0 p-2.5 text-muted-foreground">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase font-medium truncate">
                  {"Supplier Payables"}
                </p>
                <div className="truncate text-xl font-bold">
                  ETB {data.totalPayables}
                </div>
              </div>
            </div>
            <Link
              href={`/${locale}/reports/payables`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "text-xs shrink-0 whitespace-nowrap",
              })}
            >
              <span>Manage</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="shrink-0 p-2.5 text-muted-foreground">
                <CreditCard className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase font-medium truncate">
                  {"Customer Credit"}
                </p>
                <div className="truncate text-xl font-bold">
                  ETB {data.totalReceivable}
                </div>
              </div>
            </div>
            <Link
              href={`/${locale}/reports/credit`}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "text-xs shrink-0 whitespace-nowrap",
              })}
            >
              <span>Manage</span>
              <ArrowRight className="h-3 w-3 ml-1" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Bar (positioned at the top, right above the chart) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          href={`/${locale}/sales/new`}
          className={buttonVariants({
            size: "sm",
            className: "text-xs font-semibold shadow-xs",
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
              "text-xs font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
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
              "text-xs font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
          })}
        >
          <BarChart3 className="h-3.5 w-3.5 mr-1.5 text-muted-foreground" />
          <span>{"Detailed Reports"}</span>
        </Link>
      </div>

      {/* Sales Trend Chart */}
      <SalesTrendCard
        key={selectedWarehouseId ?? "branch"}
        initialData={data.trendData}
        selectedWarehouseId={selectedWarehouseId}
        scope="branch"
      />
    </div>
  );
}
