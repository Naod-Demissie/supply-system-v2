"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  Package,
  Truck,
  ArrowRight,
  ClipboardList,
  PackagePlus,
  RotateCcw,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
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
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";

interface StoreKeeperDashboardProps {
  locale: string;
  selectedWarehouseId?: string;
  data: {
    todaySalesCount: number;
    pendingPoCount: number;
    lowStockCount: number;
    expiringSoonCount: number;
    lowStockItems: Array<{
      productId: string;
      name: string;
      genericName?: string | null;
      strength?: string | null;
      dosageForm?: string | null;
      baseUnitName?: string | null;
      onHand: number;
      reorderLevel: number;
    }>;
    expiringBatches: Array<{
      id: string;
      productName: string;
      genericName?: string | null;
      strength?: string | null;
      dosageForm?: string | null;
      baseUnitName?: string | null;
      batchNumber: string;
      expiryDate: Date;
      quantityOnHand: number;
      isExpired: boolean;
    }>;
  };
}

export function StoreKeeperDashboard({
  locale,
  selectedWarehouseId,
  data,
}: StoreKeeperDashboardProps) {
  const calendarPreference = useCalendarPreference();
  const branchQuery = selectedWarehouseId
    ? `?warehouseId=${encodeURIComponent(selectedWarehouseId)}`
    : "";

  return (
    <div className="space-y-6">
      {/* KPI Cards: Operational Metrics (strictly NO cost or profit) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Low Stock Alert */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Low Stock Alert"}
            </CardTitle>
            <AlertTriangle className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.lowStockCount} {"Products"}
            </div>
            <Link
              href={`/${locale}/reports/low-stock${branchQuery}`}
              className="text-primary mt-1 flex items-center gap-1 text-xs hover:underline"
            >
              <span>{"View details"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        {/* Expiring Soon Alert */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Expiring Soon Alert"}
            </CardTitle>
            <Clock className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.expiringSoonCount} {"Batches"}
            </div>
            <Link
              href={`/${locale}/reports/expiry${branchQuery}`}
              className="text-primary mt-1 flex items-center gap-1 text-xs hover:underline"
            >
              <span>{"View details"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        {/* Pending POs */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Pending Orders"}
            </CardTitle>
            <Truck className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.pendingPoCount} {"Orders"}
            </div>
            <Link
              href={`/${locale}/purchasing`}
              className="text-primary mt-1 flex items-center gap-1 text-xs hover:underline"
            >
              <span>{"Receive incoming shipments"}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        {/* Today's Sales Count */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold uppercase">
              {"Transactions Today"}
            </CardTitle>
            <Package className="text-muted-foreground h-4 w-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.todaySalesCount} {"Dispensed"}
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Prescriptions & sales fulfilled today"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Action Bar (top) */}
      <div className="flex flex-col flex-wrap items-center gap-2.5 sm:flex-row">
        <Link
          href={`/${locale}/purchasing/receipts/new`}
          className={buttonVariants({
            size: "sm",
            className:
              "w-full justify-center text-xs font-semibold shadow-xs sm:w-auto",
          })}
        >
          <Truck className="mr-1.5 h-3.5 w-3.5" />
          <span>{"Receive Goods"}</span>
        </Link>
        <Link
          href={`/${locale}/inventory/adjustments/new`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground w-full justify-center text-xs font-semibold shadow-xs hover:border-primary hover:bg-primary/10 sm:w-auto",
          })}
        >
          <ClipboardList className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Stock Adjustment"}</span>
        </Link>
        <Link
          href={`/${locale}/inventory/issues`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground w-full justify-center text-xs font-semibold shadow-xs hover:border-primary hover:bg-primary/10 sm:w-auto",
          })}
        >
          <PackagePlus className="mr-1.5 h-3.5 w-3.5" />
          <span>{"Issue Stock"}</span>
        </Link>
        <Link
          href={`/${locale}/inventory/returns`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground w-full justify-center text-xs font-semibold shadow-xs hover:border-primary hover:bg-primary/10 sm:w-auto",
          })}
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          <span>{"View Returns"}</span>
        </Link>
        <Link
          href={`/${locale}/inventory/expiry`}
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "border-primary/60 bg-card text-foreground w-full justify-center text-xs font-semibold shadow-xs hover:border-primary hover:bg-primary/10 sm:w-auto",
          })}
        >
          <Clock className="text-muted-foreground mr-1.5 h-3.5 w-3.5" />
          <span>{"Expiry Monitor"}</span>
        </Link>
      </div>

      {/* Two Columns: Low Stock & Expiring Batches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Low Stock Table */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold">
                {"Critical Low Stock"}
              </CardTitle>
              <CardDescription className="text-xs">
                {"Items currently at or below warehouse reorder level"}
              </CardDescription>
            </div>
            <Link
              href={`/${locale}/reports/low-stock`}
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "text-xs",
              })}
            >
              <span>{"View all"}</span>
              <ArrowRight className="ml-1 h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.lowStockItems.length === 0 ? (
              <TableEmptyState description={"All inventory levels are adequate."} />
            ) : (
              <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                <Table className="min-w-[450px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="whitespace-nowrap">
                        {"Product"}
                      </TableHead>
                      <TableHead className="text-right whitespace-nowrap">
                        {"OnHand"}
                      </TableHead>
                      <TableHead className="text-right whitespace-nowrap">
                        {"Reorder Level"}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.lowStockItems.map((item) => (
                      <TableRow
                        key={item.productId}
                        className="hover:bg-muted/30"
                      >
                        <TableCell className="text-xs font-medium">
                          <div className="font-semibold">{item.name}</div>
                          <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                            {item.strength && (
                              <span className="text-foreground font-medium">
                                {item.strength}
                              </span>
                            )}
                            {item.dosageForm && (
                              <span>
                                •{" "}
                                {item.dosageForm
                                  .toLowerCase()
                                  .replace(/_/g, " ")}
                              </span>
                            )}
                            {item.baseUnitName && (
                              <span>({item.baseUnitName})</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-destructive text-right font-mono text-xs font-bold whitespace-nowrap">
                          {item.onHand} {item.baseUnitName || ""}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-right font-mono text-xs whitespace-nowrap">
                          {item.reorderLevel} {item.baseUnitName || ""}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Expiring Batches Table */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm font-semibold">
                {"Expiring & Expired Batches"}
              </CardTitle>
              <CardDescription className="text-xs">
                {"Batches requiring priority FEFO picking or quarantine"}
              </CardDescription>
            </div>
            <Link
              href={`/${locale}/reports/expiry`}
              className={buttonVariants({
                variant: "ghost",
                size: "sm",
                className: "text-xs",
              })}
            >
              <span>{"View all"}</span>
              <ArrowRight className="ml-1 h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.expiringBatches.length === 0 ? (
              <TableEmptyState description={"No expiring batches found in the alert window."} />
            ) : (
              <div className="bg-card overflow-x-auto rounded-lg border shadow-xs">
                <Table className="min-w-[550px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="whitespace-nowrap">
                        {"Product"}
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        {"Batch #"}
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        {"Expiry"}
                      </TableHead>
                      <TableHead className="text-right whitespace-nowrap">
                        {"Qty"}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.expiringBatches.map((b) => {
                      const exp = new Date(b.expiryDate);
                      return (
                        <TableRow key={b.id} className="hover:bg-muted/30">
                          <TableCell className="text-xs font-medium">
                            <div className="font-semibold">{b.productName}</div>
                            <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              {b.strength && (
                                <span className="text-foreground font-medium">
                                  {b.strength}
                                </span>
                              )}
                              {b.dosageForm && (
                                <span>
                                  •{" "}
                                  {b.dosageForm
                                    .toLowerCase()
                                    .replace(/_/g, " ")}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-xs whitespace-nowrap">
                            {b.batchNumber}
                          </TableCell>
                          <TableCell className="text-xs whitespace-nowrap">
                            {b.isExpired ? (
                              <Badge
                                variant="destructive"
                                className="text-[9px]"
                              >
                                {"EXPIRED"}
                              </Badge>
                            ) : (
                              <div>
                                {formatDateOnly(exp, {
                                  calendar: calendarPreference,
                                  style: "short",
                                })}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold whitespace-nowrap">
                            {b.quantityOnHand} {b.baseUnitName || ""}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
