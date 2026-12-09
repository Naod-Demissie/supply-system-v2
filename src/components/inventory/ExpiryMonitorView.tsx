"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Clock, ShieldAlert, Eye, Truck, Package } from "lucide-react";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { ExpiryBadge } from "@/components/shared/ExpiryBadge";
import { InventoryRecordsTable } from "@/components/inventory/InventoryRecordsTable";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import type { TableSortState } from "@/components/inventory/InventoryRecordsTable";
import {
  InventorySummaryCards,
  type InventorySummaryData,
} from "@/components/inventory/InventorySummaryCards";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatNumber } from "@/lib/money";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { useHasMultipleWarehouses } from "@/components/shared/CurrentUserContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ExpiryBatch {
  id: string;
  batchNumber: string;
  expiryDate: Date;
  quantityOnHand: number;
  product: {
    id: string;
    name?: string;
    genericName?: string;
    brandName: string | null;
    size?: string | null;
    medicineDetails?: { genericName: string; strength?: string | null } | null;
    baseUnitName: string;
    isColdChain?: boolean;
    storageCondition?: string;
    imageUrl?: string | null;
  };
}

interface ExpiryMonitorViewProps {
  expired: ExpiryBatch[];
  expiringSoon: ExpiryBatch[];
  locale: "en" | "am";
  canWriteOff: boolean;
  summary: InventorySummaryData;
  isCashier: boolean;
}

export function ExpiryMonitorView({
  expired,
  expiringSoon,
  locale,
  canWriteOff,
  summary,
  isCashier,
}: ExpiryMonitorViewProps) {
  const calendarPreference = useCalendarPreference();
  const hasMultipleWarehouses = useHasMultipleWarehouses();

  const expirySortResolvers = {
    product: (batch: ExpiryBatch) => batch.product.genericName,
    batchNumber: (batch: ExpiryBatch) => batch.batchNumber,
    expiryDate: (batch: ExpiryBatch) => new Date(batch.expiryDate).getTime(),
    quantity: (batch: ExpiryBatch) => batch.quantityOnHand,
  };

  const renderTable = (
    batches: ExpiryBatch[],
    isExpired: boolean,
    sortState?: TableSortState
  ) => (
    <>
      {/* Desktop Table View */}
      <div className="hidden md:block bg-card overflow-x-auto rounded-lg border shadow-xs">
        <table className="w-full min-w-[550px] text-sm">
          <thead
            className={
              isExpired
                ? "bg-destructive/10 text-destructive border-b text-xs font-semibold"
                : "border-b bg-amber-500/10 text-xs font-semibold text-amber-700 dark:text-amber-300"
            }
          >
            <tr>
              <th className="px-4 py-3 text-left">
                {sortState ? (
                  <TableSortHeader
                    field="product"
                    title={"Product"}
                    activeField={sortState.sortBy}
                    direction={sortState.sortDirection}
                    onSort={sortState.changeSort}
                  />
                ) : (
                  "Product"
                )}
              </th>
              <th className="px-4 py-3 text-left">
                {sortState ? (
                  <TableSortHeader
                    field="batchNumber"
                    title={"Batch Number"}
                    activeField={sortState.sortBy}
                    direction={sortState.sortDirection}
                    onSort={sortState.changeSort}
                  />
                ) : (
                  "Batch Number"
                )}
              </th>
              <th className="px-4 py-3 text-left">
                {sortState ? (
                  <TableSortHeader
                    field="expiryDate"
                    title={"Expiry Date"}
                    activeField={sortState.sortBy}
                    direction={sortState.sortDirection}
                    onSort={sortState.changeSort}
                  />
                ) : (
                  "Expiry Date"
                )}
              </th>
              <th className="px-4 py-3 text-right">
                {sortState ? (
                  <TableSortHeader
                    field="quantity"
                    title={isExpired ? "Remaining Stock" : "Quantity On Hand"}
                    activeField={sortState.sortBy}
                    direction={sortState.sortDirection}
                    onSort={sortState.changeSort}
                  />
                ) : (
                  isExpired ? "Remaining Stock" : "Quantity On Hand"
                )}
              </th>
              <th className="px-4 py-3 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {batches.map((batch) => (
              <tr key={batch.id} className="hover:bg-muted/20">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                      {batch.product.imageUrl ? (
                        <Image
                          src={batch.product.imageUrl}
                          alt={
                            batch.product.name ||
                            batch.product.genericName ||
                            batch.batchNumber
                          }
                          fill
                          unoptimized
                          sizes="40px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                          <Package className="size-4 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/inventory/${batch.product.id}`}
                        className="text-foreground font-semibold hover:text-primary transition-colors block"
                      >
                        {batch.product.name || batch.product.genericName}
                      </Link>
                      {batch.product.brandName && (
                        <div className="text-muted-foreground text-xs">
                          {batch.product.brandName}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td
                  className={`px-4 py-3 font-mono ${
                    isExpired ? "text-destructive font-bold" : "font-medium"
                  }`}
                >
                  {batch.batchNumber}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-xs">
                      {formatDateOnly(batch.expiryDate, {
                        calendar: calendarPreference,
                        locale,
                        style: "short",
                        includeCalendarLabel: true,
                      })}
                    </span>
                    <ExpiryBadge expiryDate={batch.expiryDate} />
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold">
                  {formatNumber(batch.quantityOnHand)} {batch.product.baseUnitName}
                </td>
                <td className="px-4 py-3 text-right">
                  <TableRowActions>
                    <DropdownMenuItem
                      render={
                        <Link
                          href={`/inventory/${batch.product.id}`}
                        />
                      }
                    >
                      <Eye className="h-4 w-4" />
                      {"View Details"}
                    </DropdownMenuItem>
                    {canWriteOff && (
                      <DropdownMenuItem
                        variant="destructive"
                        render={
                          <Link
                            href={`/inventory/write-offs/new?productId=${batch.product.id}&batchId=${batch.id}`}
                          />
                        }
                      >
                        <ShieldAlert className="h-4 w-4" />
                        {"Write-Off"}
                      </DropdownMenuItem>
                    )}
                  </TableRowActions>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View (down to 360px) */}
      <div className="md:hidden space-y-3">
        {batches.map((batch) => (
          <div
            key={batch.id}
            className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-3">
                <div className="bg-muted/40 relative size-12 shrink-0 overflow-hidden rounded-md">
                  {batch.product.imageUrl ? (
                    <Image
                      src={batch.product.imageUrl}
                      alt={
                        batch.product.name ||
                        batch.product.genericName ||
                        batch.batchNumber
                      }
                      fill
                      unoptimized
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <Package className="size-5 opacity-40" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <Link
                    href={`/inventory/${batch.product.id}`}
                    className="font-bold text-base text-foreground hover:text-primary transition-colors block"
                  >
                    {batch.product.name || batch.product.genericName}
                  </Link>
                  {batch.product.brandName && (
                    <div className="text-muted-foreground text-xs">
                      {batch.product.brandName}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {"Batch:"}{" "}
                    <span
                      className={`font-mono font-medium ${
                        isExpired ? "text-destructive font-bold" : "text-foreground"
                      }`}
                    >
                      {batch.batchNumber}
                    </span>
                  </div>
                </div>
              </div>
              <TableRowActions>
                <DropdownMenuItem
                  render={
                    <Link
                      href={`/inventory/${batch.product.id}`}
                    />
                  }
                >
                  <Eye className="h-4 w-4" />
                  {"View Details"}
                </DropdownMenuItem>
                {canWriteOff && (
                  <DropdownMenuItem
                    variant="destructive"
                    render={
                      <Link href={`/inventory/write-offs/new?productId=${batch.product.id}&batchId=${batch.id}`} />
                    }
                  >
                    <ShieldAlert className="h-4 w-4" />
                    {"Write-Off"}
                  </DropdownMenuItem>
                )}
              </TableRowActions>
            </div>

            <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
              <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                {isExpired ? "Remaining Stock" : "Quantity On Hand"}
              </div>
              <div className="font-mono text-sm font-bold text-foreground">
                {formatNumber(batch.quantityOnHand)} {batch.product.baseUnitName}
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
              <span>{"Expiry Date"}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs">
                  {formatDateOnly(batch.expiryDate, {
                    calendar: calendarPreference,
                    locale,
                    style: "short",
                    includeCalendarLabel: true,
                  })}
                </span>
                <ExpiryBadge expiryDate={batch.expiryDate} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div className="w-full space-y-6">
      <InventoryTabHeader tabKey="expiryMonitor" />
      <InventorySummaryCards {...summary} isCashier={isCashier} />
      <InventoryNavTabs />
      <div className="py-4">
        <Tabs defaultValue="expired" className="w-full space-y-4">
          <div className="w-full max-w-full overflow-x-auto overflow-y-hidden pb-1 -mb-1">
            <TabsList className="w-max max-w-none justify-start">
              <TabsTrigger
                value="expired"
                className="flex shrink-0 items-center gap-2 whitespace-nowrap"
              >
                <AlertTriangle className="size-4" />
                <span>{"Expired Batches"}</span>
                <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {expired.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="expiring"
                className="flex shrink-0 items-center gap-2 whitespace-nowrap"
              >
                <Clock className="size-4" />
                <span>{"Expiring Within Alert Window"}</span>
                <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {expiringSoon.length}
                </span>
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="expired" className="mt-0 outline-none">
            <InventoryRecordsTable
              rows={expired}
              searchPlaceholder={"Search expired products or batches..."}
              getSearchText={(batch) =>
                `${batch.product.genericName} ${batch.product.brandName ?? ""} ${batch.batchNumber}`
              }
              emptyMessage={"No expired batches currently in stock."}
              noMatchMessage={"No records match your search or filters."}
              resetLabel={"Reset"}
              notice={"Excluded from POS sales • Pending disposal"}
              sortResolvers={expirySortResolvers}
              renderTable={(pageRows, sortState) =>
                renderTable(pageRows, true, sortState)
              }
            />
          </TabsContent>

          <TabsContent value="expiring" className="mt-0 outline-none">
            <InventoryRecordsTable
              rows={expiringSoon}
              searchPlaceholder={"Search expiring products or batches..."}
              getSearchText={(batch) =>
                `${batch.product.genericName} ${batch.product.brandName ?? ""} ${batch.batchNumber}`
              }
              emptyMessage={"No batches expiring within the 90-day alert window."}
              noMatchMessage={"No records match your search or filters."}
              resetLabel={"Reset"}
              notice={"Dispatched first prior to expiration"}
              sortResolvers={expirySortResolvers}
              renderTable={(pageRows, sortState) =>
                renderTable(pageRows, false, sortState)
              }
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
