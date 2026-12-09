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
          {"Warehouse Inventory Valuation"}
        </span>
        <div className="text-primary mt-1 text-2xl font-bold">
          {formatETB(branchTotalValuation)}
        </div>
        <span className="text-muted-foreground text-[11px]">
          {"Based on batch unit costs"}
        </span>
      </div>

      <Link
        href="/inventory"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-primary/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-foreground transition-colors">
          {"Tracked Products"}
        </span>
        <div className="mt-1 text-2xl font-bold">
          {formatNumber(totalTracked)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {((totalTracked) === 1 ? "product" : "products")}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {filteredCount !== undefined && filteredCount !== totalTracked
            ? `${filteredCount} matching current filters`
            : "Active in warehouse catalog"}
        </span>
      </Link>

      <Link
        href="/inventory/low-stock"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-amber-500/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
          {"Low-stock products"}
        </span>
        <div className="mt-1 text-2xl font-bold text-amber-600">
          {formatNumber(lowStockCount)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {((lowStockCount) === 1 ? "product" : "products")}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {outOfStockCount > 0
            ? `${outOfStockCount} out of stock`
            : "At or below reorder level"}
        </span>
      </Link>

      <Link
        href="/inventory/expiry"
        className="bg-card rounded-lg border p-4 shadow-xs hover:border-red-500/50 transition-colors block group"
      >
        <span className="text-muted-foreground text-xs group-hover:text-red-700 dark:group-hover:text-red-300 transition-colors">
          {"Expired / Expiring"}
        </span>
        <div className="mt-1 text-2xl font-bold text-red-600">
          {formatNumber(expiringCount)}{" "}
          <span className="text-muted-foreground text-sm font-normal">
            {((expiringCount) === 1 ? "product" : "products")}
          </span>
        </div>
        <span className="text-muted-foreground text-[11px]">
          {"Needs expiry review"}
        </span>
      </Link>
    </div>
  );
}
