"use client";
import { formatETB, formatNumber } from "@/lib/money";
import Link from "next/link";

export interface InventorySummaryData {
  totalTracked: number;
  branchTotalValuation: string | null;
  lowStockCount: number;
  outOfStockCount: number;
  expiringCount: number;
}

interface InventorySummaryCardsProps extends InventorySummaryData {
  isCashier: boolean;
  filteredCount?: number;
}

export function InventorySummaryCards({
  totalTracked,
  branchTotalValuation,
  lowStockCount,
  outOfStockCount,
  expiringCount,
  isCashier,
  filteredCount,
}: InventorySummaryCardsProps) {

  if (isCashier || !branchTotalValuation) return null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="bg-card rounded-lg border p-4 shadow-xs">
        <span className="text-muted-foreground text-xs">
          {"Valuation Title"}
        </span>
        <div className="text-primary mt-1 text-2xl font-bold">
          {formatETB(branchTotalValuation)}
        </div>
        <span className="text-muted-foreground text-[11px]">
          {"Valuation Hint"}
        </span>
      </div>

      <Link
        href="/inventory"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-primary/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-foreground transition-colors">
          {"Tracked Title"}
        </span>
        <div className="mt-1 text-2xl font-bold">
          {formatNumber(totalTracked)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {`Products (${totalTracked})`}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {filteredCount !== undefined && filteredCount !== totalTracked
            ? `Matching Filters (${filteredCount})`
            : "Active Catalog"}
        </span>
      </Link>

      <Link
        href="/inventory/low-stock"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-amber-500/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
          {"Low Stock Title"}
        </span>
        <div className="mt-1 text-2xl font-bold text-amber-600">
          {formatNumber(lowStockCount)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {`Products (${lowStockCount})`}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {outOfStockCount > 0
            ? `Out Of Stock (${outOfStockCount})`
            : "Low Stock Hint"}
        </span>
      </Link>

      <Link
        href="/inventory/expiry"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-red-500/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-red-700 dark:group-hover:text-red-300 transition-colors">
          {"Expiring Title"}
        </span>
        <div className="mt-1 text-2xl font-bold text-red-600">
          {formatNumber(expiringCount)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {`Products (${expiringCount})`}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {"Clinical Review"}
        </span>
      </Link>
    </div>
  );
}
