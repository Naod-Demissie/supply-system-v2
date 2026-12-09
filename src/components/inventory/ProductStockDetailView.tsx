"use client";

import { useState } from "react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { formatETB, formatNumber } from "@/lib/money";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ExpiryBadge } from "@/components/shared/ExpiryBadge";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import Link from "next/link";
import { getDisplayStrength } from "@/features/products/product-types";
import {
  Snowflake,
  ShieldAlert,
  ArrowUpDown,
  History,
  Layers,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Sparkles,
  Truck,
} from "lucide-react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { useHasMultipleWarehouses } from "@/components/shared/CurrentUserContext";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

interface Batch {
  id: string;
  batchNumber: string;
  expiryDate: Date;
  quantityOnHand: number;
  unitCost?: unknown;
  receivedAt: Date;
}

interface Movement {
  id: string;
  type: string;
  quantityDelta: number;
  unitCost?: unknown;
  reason: string | null;
  createdAt: Date;
  batch?: { batchNumber: string; expiryDate: Date } | null;
  createdBy: { id: string; name: string; role: string };
}

interface ProductStockDetailViewProps {
  product: {
    id: string;
    name?: string;
    genericName?: string;
    brandName: string | null;
    size?: string | null;
    strength?: string | null;
    dosageForm?: { id: string; name: string } | string | null;
    medicineDetails?: {
      genericName: string;
      strength?: string | null;
      dosageForm?: { id: string; name: string } | null;
      requiresPrescription: boolean;
    } | null;
    baseUnitName: string;
    isColdChain: boolean;
    requiresPrescription?: boolean;
    category?: { id: string; name: string } | null;
  };
  batches: Batch[];
  movements: Movement[];
  isSales: boolean;
  canManageStock: boolean;
  calendarPref?: "ETHIOPIAN" | "GREGORIAN";
}

export function ProductStockDetailView({
  product,
  batches,
  movements,
  isSales,
  canManageStock,
  calendarPref = "ETHIOPIAN",
}: ProductStockDetailViewProps) {
  const totalOnHand = batches.reduce((sum, b) => sum + b.quantityOnHand, 0);
  const calendarMode = useCalendarPreference(calendarPref);

  const productValuation = batches.reduce((sum, b) => {
    if (b.unitCost && b.quantityOnHand > 0) {
      return sum + Number(b.unitCost) * b.quantityOnHand;
    }
    return sum;
  }, 0);

  const fefoBatchId = (() => {
    const validBatches = batches
      .filter((b) => b.quantityOnHand > 0 && new Date(b.expiryDate) > new Date())
      .sort(
        (a, b) =>
          new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime()
      );
    return validBatches[0]?.id ?? null;
  })();

  const [batchPage, setBatchPage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const hasMultipleWarehouses = useHasMultipleWarehouses();
  const pageSize = 10;

  const totalBatchPages = Math.ceil(batches.length / pageSize) || 1;
  const paginatedBatches = batches.slice(
    (batchPage - 1) * pageSize,
    batchPage * pageSize
  );

  const totalMovementPages = Math.ceil(movements.length / pageSize) || 1;
  const paginatedMovements = movements.slice(
    (movementPage - 1) * pageSize,
    movementPage * pageSize
  );

  const getMovementLabel = (type: string) => {
    switch (type) {
      case "OPENING":
        return "Opening Stock";
      case "RECEIPT":
        return "Receipt";
      case "ADJUSTMENT_IN":
        return "Adjustment In";
      case "SALE":
        return "Sale";
      case "WRITE_OFF_EXPIRED":
        return "Write-Off (Expired)";
      case "WRITE_OFF_DAMAGED":
        return "Write-Off (Damaged)";
      case "ADJUSTMENT_OUT":
        return "Adjustment Out";
      case "COUNT_CORRECTION":
        return "Count Correction";
      default:
        return type;
    }
  };

  const formatMovementBadge = (type: string) => {
    switch (type) {
      case "OPENING":
      case "RECEIPT":
      case "ADJUSTMENT_IN":
        return (
          <Badge
            variant="outline"
            className="border-emerald-600/30 bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
          >
            {getMovementLabel(type)}
          </Badge>
        );
      case "SALE":
        return (
          <Badge variant="secondary" className="font-semibold">
            {getMovementLabel(type)}
          </Badge>
        );
      case "WRITE_OFF_EXPIRED":
      case "WRITE_OFF_DAMAGED":
        return (
          <Badge variant="destructive" className="font-semibold">
            {getMovementLabel(type)}
          </Badge>
        );
      case "ADJUSTMENT_OUT":
        return (
          <Badge
            variant="outline"
            className="border-amber-600/30 bg-amber-50 font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-400"
          >
            {getMovementLabel(type)}
          </Badge>
        );
      case "COUNT_CORRECTION":
        return (
          <Badge
            variant="outline"
            className="border-purple-600/30 bg-purple-50 font-semibold text-purple-700 dark:bg-purple-950/30 dark:text-purple-400"
          >
            {getMovementLabel(type)}
          </Badge>
        );
      default:
        return <Badge variant="secondary">{getMovementLabel(type)}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory"
        backLabel={"Inventory"}
        actions={
          canManageStock ? (
            <>
              <Link
                href={`/inventory/opening-stock?productId=${product.id}`}
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-2 sm:w-auto"
                >
                  <PlusCircle className="h-4 w-4" />
                  {"Opening Stock"}
                </Button>
              </Link>
              <Link
                href={`/inventory/adjustments/new?productId=${product.id}`}
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full gap-2 sm:w-auto"
                >
                  <ArrowUpDown className="h-4 w-4" />
                  {"Adjust Stock"}
                </Button>
              </Link>
              <Link
                href={`/inventory/write-offs/new?productId=${product.id}`}
                className="w-full sm:w-auto"
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive w-full gap-2 sm:w-auto"
                >
                  <ShieldAlert className="h-4 w-4" />
                  {"Write-Off"}
                </Button>
              </Link>
            </>
          ) : undefined
        }
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold break-words sm:text-2xl">
              {product.name || product.genericName}
            </h1>
            {(() => {
              const displayStrength = getDisplayStrength(
                product.name || product.genericName,
                product.strength
              );
              return displayStrength ? (
                <span className="text-muted-foreground text-lg font-medium sm:text-xl">
                  {displayStrength}
                </span>
              ) : null;
            })()}
            {product.isColdChain && (
              <span className="flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                <Snowflake className="h-3.5 w-3.5" />
                {"Cold Chain"}
              </span>
            )}
          </div>
          {product.brandName && (
            <p className="text-muted-foreground text-sm">
              {"Brand:"}{" "}
              <span className="text-foreground font-semibold">
                {product.brandName}
              </span>{" "}
              • {(typeof product.dosageForm === "object" ? product.dosageForm?.name : product.dosageForm) || ""}
            </p>
          )}
        </div>
      </RecordPageHeader>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-card rounded-lg border p-4 shadow-xs">
          <span className="text-muted-foreground text-xs">{"Total On Hand"}</span>
          <div className="mt-1 text-2xl font-bold">
            {formatNumber(totalOnHand)}{" "}
            <span className="text-muted-foreground text-sm font-normal">
              {product.baseUnitName}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-lg border p-4 shadow-xs">
          <span className="text-muted-foreground text-xs">{"Active Batches"}</span>
          <div className="mt-1 text-2xl font-bold">{batches.length}</div>
        </div>

        <div className="bg-card rounded-lg border p-4 shadow-xs">
          <span className="text-muted-foreground text-xs">{"Category"}</span>
          <div className="mt-1 text-lg font-bold">
            {product.category?.name || "—"}
          </div>
        </div>

        {!isSales && (
          <div className="bg-card rounded-lg border p-4 shadow-xs">
            <span className="text-muted-foreground text-xs">{"Inventory Valuation"}</span>
            <div className="mt-1 text-xl font-bold text-primary font-mono">
              {formatETB(productValuation)}
            </div>
          </div>
        )}
      </div>

      {/* Tab Switcher for Active Batches & Stock Movement Ledger */}
      <Tabs defaultValue="batches" className="w-full space-y-4">
        <div className="w-full max-w-full overflow-x-auto overflow-y-hidden pb-1 -mb-1">
          <TabsList className="w-max max-w-none justify-start">
            <TabsTrigger
              value="batches"
              className="flex shrink-0 items-center gap-2"
            >
              <Layers className="size-4" />
              <span>{"Active Batches"}</span>
              <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                {batches.length}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="movements"
              className="flex shrink-0 items-center gap-2"
            >
              <History className="size-4" />
              <span>{"Stock Movement Ledger"}</span>
              <span className="ml-1 rounded-full bg-stone-200/80 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-300">
                {movements.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Batches Table Content */}
        <TabsContent value="batches" className="space-y-3 mt-0">
          <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
            {batches.length === 0 ? (
              <TableEmptyState />
            ) : (
              <table className="w-full min-w-[550px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3 text-left">{"Batch Number"}</th>
                    <th className="px-4 py-3 text-left">{"Expiry Date"}</th>
                    <th className="px-4 py-3 text-right">{"Quantity On Hand"}</th>
                    {!isSales && (
                      <th className="px-4 py-3 text-right">{"Unit Cost (Base)"}</th>
                    )}
                    <th className="px-4 py-3 text-left">{"Received Date"}</th>
                    {canManageStock && (
                      <th className="px-4 py-3 text-right">{"Actions"}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {paginatedBatches.map((b) => {
                    const isFefo = b.id === fefoBatchId;
                    return (
                      <tr key={b.id} className="hover:bg-muted/20">
                        <td className="text-foreground px-4 py-3 font-mono font-bold">
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{b.batchNumber}</span>
                            {isFefo && (
                              <Badge
                                variant="outline"
                                className="border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700 text-[10px] font-bold gap-1 py-0 px-1.5"
                              >
                                <Sparkles className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                <span>{"FEFO Priority"}</span>
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-mono text-xs">
                              {formatDateOnly(b.expiryDate, {
                                calendar: calendarMode,
                              })}
                            </span>
                            <ExpiryBadge expiryDate={b.expiryDate} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">
                          {formatNumber(b.quantityOnHand)} {product.baseUnitName}
                        </td>
                        {!isSales && (
                          <td className="px-4 py-3 text-right font-mono text-xs">
                            {b.unitCost ? formatETB(String(b.unitCost)) : "—"}
                          </td>
                        )}
                        <td className="text-muted-foreground px-4 py-3 text-xs">
                          {formatDateOnly(b.receivedAt, {
                            calendar: calendarMode,
                          })}
                        </td>
                        {canManageStock && (
                          <td className="px-4 py-3 text-right">
                            <TableRowActions>
                              <DropdownMenuItem
                                render={
                                  <Link
                                    href={`/inventory/adjustments/new?productId=${product.id}&batchId=${b.id}`}
                                  />
                                }
                              >
                                <ArrowUpDown className="h-4 w-4" />
                                {"Adjust Stock"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                variant="destructive"
                                render={
                                  <Link
                                    href={`/inventory/write-offs/new?productId=${product.id}&batchId=${b.id}`}
                                  />
                                }
                              >
                                <ShieldAlert className="h-4 w-4" />
                                {"Write-Off"}
                              </DropdownMenuItem>
                            </TableRowActions>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Batches Pagination */}
          {batches.length > pageSize && (
            <div className="flex items-center justify-between text-xs text-muted-foreground px-2">
              <span>
                {`Showing ${(batchPage - 1) * pageSize + 1} to ${Math.min(batchPage * pageSize, batches.length)} of ${batches.length} batches`}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={batchPage <= 1}
                  onClick={() => setBatchPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 font-medium text-foreground">
                  {batchPage} / {totalBatchPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={batchPage >= totalBatchPages}
                  onClick={() =>
                    setBatchPage((p) => Math.min(totalBatchPages, p + 1))
                  }
                  className="h-8 px-2"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* Movement Ledger Table Content */}
        <TabsContent value="movements" className="space-y-3 mt-0">
          <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
            {movements.length === 0 ? (
              <TableEmptyState />
            ) : (
              <table className="w-full min-w-[650px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                  <tr>
                    <th className="px-4 py-3 text-left">{"Date & Time"}</th>
                    <th className="px-4 py-3 text-left">{"Type"}</th>
                    <th className="px-4 py-3 text-left">{"Batch"}</th>
                    <th className="px-4 py-3 text-right">{"Change"}</th>
                    {!isSales && (
                      <th className="px-4 py-3 text-right">{"Unit Cost"}</th>
                    )}
                    <th className="px-4 py-3 text-left">{"Reason / Reference"}</th>
                    <th className="px-4 py-3 text-left">{"Logged By"}</th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {paginatedMovements.map((m) => (
                    <tr key={m.id} className="hover:bg-muted/20">
                      <td className="text-muted-foreground px-4 py-3 font-mono text-xs">
                        {formatDateOnly(m.createdAt, {
                          calendar: calendarMode,
                        })}{" "}
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-3">{formatMovementBadge(m.type)}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {m.batch?.batchNumber || "—"}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold ${
                          m.quantityDelta > 0
                            ? "text-emerald-600"
                            : "text-destructive"
                        }`}
                      >
                        {m.quantityDelta > 0
                          ? `+${formatNumber(m.quantityDelta)}`
                          : formatNumber(m.quantityDelta)}{" "}
                        {product.baseUnitName}
                      </td>
                      {!isSales && (
                        <td className="px-4 py-3 text-right font-mono text-xs">
                          {m.unitCost ? formatETB(String(m.unitCost)) : "—"}
                        </td>
                      )}
                      <td className="text-muted-foreground max-w-xs truncate px-4 py-3 text-xs">
                        {m.reason || "—"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {m.createdBy.name}{" "}
                        <span className="text-muted-foreground font-mono text-[10px]">
                          ({m.createdBy.role})
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Movement Ledger Pagination */}
          {movements.length > pageSize && (
            <div className="flex items-center justify-between text-xs text-muted-foreground px-2">
              <span>
                {`Showing ${(movementPage - 1) * pageSize + 1} to ${Math.min(movementPage * pageSize, movements.length)} of ${movements.length} movements`}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={movementPage <= 1}
                  onClick={() => setMovementPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-2 font-medium text-foreground">
                  {movementPage} / {totalMovementPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={movementPage >= totalMovementPages}
                  onClick={() =>
                    setMovementPage((p) => Math.min(totalMovementPages, p + 1))
                  }
                  className="h-8 px-2"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
