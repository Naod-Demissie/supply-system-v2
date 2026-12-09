"use client";

import { useState, useTransition, useMemo } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatETB, formatNumber } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { StatusBadge, StockStatusType } from "@/components/shared/StatusBadge";
import { ExpiryBadge } from "@/components/shared/ExpiryBadge";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventorySummaryCards } from "@/components/inventory/InventorySummaryCards";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";
import {
  Plus,
  ArrowUpDown,
  ShieldAlert,
  Eye,
  List,
  LayoutGrid,
  Package,
} from "lucide-react";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

interface Category {
  id: string;
  name: string;
}

interface Unit {
  id: string;
  name: string;
  factor: number;
  isBase: boolean;
  defaultPrice: unknown;
}

interface InventoryItem {
  product: {
    id: string;
    name: string;
    brandName: string | null;
    imageUrl: string | null;
    size?: string | null;
    baseUnitName: string;
    category?: { id: string; name: string } | null;
    units: Unit[];
  };
  reorderLevel: number;
  isListed: boolean;
  totalOnHand: number;
  nonExpiredOnHand: number;
  batchCount: number;
  nearestExpiry: Date | null;
  stockStatus: StockStatusType;
  expiryStatus: "ok" | "expiringSoon" | "expired";
  valuation: string | null;
}

interface InventoryListViewProps {
  items: InventoryItem[];
  total: number;
  totalTracked?: number;
  page: number;
  pageSize: number;
  categories: Category[];
  branchTotalValuation: string | null;
  lowStockCount?: number;
  outOfStockCount?: number;
  expiringCount?: number;
  isCashier: boolean;
  canManageStock: boolean;
  warehouseAssigned: boolean;
}

export function InventoryListView({
  items,
  total,
  totalTracked,
  page,
  pageSize,
  categories,
  branchTotalValuation,
  lowStockCount = 0,
  outOfStockCount = 0,
  expiringCount = 0,
  isCashier,
  canManageStock,
  warehouseAssigned,
}: InventoryListViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get("category") || ""
  );
  const [selectedStatus, setSelectedStatus] = useState(
    searchParams.get("status") || ""
  );
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();

  const viewSwitcher = (
    <div
      role="group"
      aria-label={"Inventory view"}
      className="bg-card hidden w-fit items-center overflow-hidden rounded-full border p-0.5 shadow-2xs md:inline-flex"
    >
      <Button
        type="button"
        variant={viewMode === "table" ? "default" : "ghost"}
        size="sm"
        onClick={() => setViewMode("table")}
        aria-label={"Table view"}
        aria-pressed={viewMode === "table"}
        title={"Table view"}
        className="h-7 rounded-l-full rounded-r-none px-3"
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant={viewMode === "card" ? "default" : "ghost"}
        size="sm"
        onClick={() => setViewMode("card")}
        aria-label={"Card view"}
        aria-pressed={viewMode === "card"}
        title={"Card view"}
        className="h-7 rounded-l-none rounded-r-full px-3"
      >
        <LayoutGrid className="h-4 w-4" />
      </Button>
    </div>
  );

  const sortedItems = useMemo(() => {
    if (!sortBy) return items;
    return [...items].sort((a, b) => {
      let valA: unknown;
      let valB: unknown;

      switch (sortBy) {
        case "product":
          valA = a.product.name;
          valB = b.product.name;
          break;
        case "category":
          valA = a.product.category?.name ?? "";
          valB = b.product.category?.name ?? "";
          break;
        case "onHand":
        case "totalOnHand":
          valA = a.totalOnHand;
          valB = b.totalOnHand;
          break;
        case "batches":
        case "batchCount":
          valA = a.batchCount;
          valB = b.batchCount;
          break;
        case "nearestExpiry":
          valA = a.nearestExpiry
            ? new Date(a.nearestExpiry).getTime()
            : Infinity;
          valB = b.nearestExpiry
            ? new Date(b.nearestExpiry).getTime()
            : Infinity;
          break;
        case "status":
          valA = a.stockStatus;
          valB = b.stockStatus;
          break;
        case "valuation":
          valA = a.valuation ? parseFloat(a.valuation) : 0;
          valB = b.valuation ? parseFloat(b.valuation) : 0;
          break;
        default:
          valA = a.product.name;
          valB = b.product.name;
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }
      const strA = String(valA ?? "").toLowerCase();
      const strB = String(valB ?? "").toLowerCase();
      const cmp = strA.localeCompare(strB);
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [items, sortBy, sortDirection]);

  const applyFilters = (overrides: Record<string, string | null> = {}) => {
    const params = new URLSearchParams(searchParams.toString());

    const values = {
      search: search.trim() || null,
      category: selectedCategory || null,
      status: selectedStatus || null,
      page: "1",
      ...overrides,
    };

    Object.entries(values).forEach(([key, val]) => {
      if (val === null || val === "") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });

    startTransition(() => {
      router.push(`/inventory?${params.toString()}`);
    });
  };

  const handleReset = () => {
    setSearch("");
    setSelectedCategory("");
    setSelectedStatus("");
    startTransition(() => {
      router.push("/inventory");
    });
  };

  const handlePageChange = (nextPage: number) => {
    applyFilters({ page: String(nextPage) });
  };

  const handlePageSizeChange = (nextPageSize: number) => {
    applyFilters({ page: "1", pageSize: String(nextPageSize) });
  };

  return (
    <div className="w-full space-y-6">
      <InventoryTabHeader tabKey="branchInventory" />
      <InventorySummaryCards
        totalTracked={totalTracked ?? total}
        branchTotalValuation={branchTotalValuation}
        lowStockCount={lowStockCount}
        outOfStockCount={outOfStockCount}
        expiringCount={expiringCount}
        isCashier={isCashier}
        filteredCount={total}
      />
      <InventoryNavTabs />

      {canManageStock && (
        <div className="flex w-full items-center">
          <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            <Link
              href="/inventory/adjustments/new"
              className="flex-1 sm:flex-initial"
            >
              <Button
                variant="outline"
                size="sm"
                className="w-full gap-2 text-xs sm:w-auto sm:text-sm"
              >
                <ArrowUpDown className="h-4 w-4" />
                {"Adjust Stock"}
              </Button>
            </Link>
            <Link
              href="/inventory/write-offs/new"
              className="flex-1 sm:flex-initial"
            >
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:bg-destructive/10 w-full gap-2 text-xs sm:w-auto sm:text-sm"
              >
                <ShieldAlert className="h-4 w-4" />
                {"Write-Off"}
              </Button>
            </Link>
            <Link
              href="/inventory/opening-stock"
              className="w-full sm:w-auto sm:flex-initial"
            >
              <Button
                size="sm"
                className="w-full gap-2 text-xs sm:w-auto sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                {"Receive Opening Stock"}
              </Button>
            </Link>
          </div>
        </div>
      )}

      <TableFilterToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          applyFilters({ search: value.trim() || null });
        }}
        searchPlaceholder={"Search products by name, brand, or SKU..."}
        isFiltered={Boolean(search || selectedCategory || selectedStatus)}
        resetLabel={"Reset"}
        onReset={handleReset}
        isLoading={isPending}
        actionComponent={viewSwitcher}
      >
        <TableSelectFilter
          label={"Category"}
          value={selectedCategory || "ALL"}
          options={[
            { value: "ALL", label: "All Categories" },
            ...categories.map((category) => ({
              value: category.id,
              label: category.name,
            })),
          ]}
          onValueChange={(value) => {
            const categoryId = value === "ALL" ? "" : value;
            setSelectedCategory(categoryId);
            applyFilters({ category: categoryId || null });
          }}
        />
        <TableSelectFilter
          label={"Stock Status"}
          value={selectedStatus || "ALL"}
          options={[
            { value: "ALL", label: "All Stock Statuses" },
            { value: "inStock", label: "In Stock" },
            { value: "lowStock", label: "Low Stock" },
            { value: "outOfStock", label: "Out of Stock" },
          ]}
          onValueChange={(value) => {
            const status = value === "ALL" ? "" : value;
            setSelectedStatus(status);
            applyFilters({ status: status || null });
          }}
        />
      </TableFilterToolbar>

      {/* Results Table & Mobile View */}
      {!warehouseAssigned ? (
        <TableEmptyState description={"No active warehouse is assigned to your account. Ask an administrator to assign you to a warehouse."} />
      ) : items.length === 0 ? (
        <TableEmptyState
          description={"No records match your search or filters."}
          action={
            canManageStock ? (
              <Link href="/inventory/opening-stock">
                <Button size="sm" className="gap-2">
                  <Plus className="h-4 w-4" />
                  {"Receive Opening Stock"}
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {viewMode === "card" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {sortedItems.map((item) => (
                <div
                  key={item.product.id}
                  className="bg-card flex flex-col justify-between space-y-3 overflow-hidden rounded-lg border p-4 shadow-xs"
                >
                  <div className="relative -mx-4 -mt-4 mb-1 aspect-[4/3] overflow-hidden border-b bg-muted/40">
                    {item.product.imageUrl ? (
                      <Image
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <Package className="h-10 w-10 opacity-40" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/inventory/${item.product.id}`}
                          className="hover:text-primary line-clamp-2 font-semibold transition-colors"
                        >
                          {item.product.name}
                          {item.product.size ? ` (${item.product.size})` : ""}
                        </Link>
                        {item.product.brandName && (
                          <div className="text-muted-foreground mt-1 text-xs">
                            {item.product.brandName}
                          </div>
                        )}
                      </div>
                      <StatusBadge status={item.stockStatus} />
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {item.product.category?.name || "None"}
                    </div>
                  </div>

                  <div className="bg-muted/30 flex items-center justify-between rounded-md p-3 text-xs">
                    <div>
                      <div className="text-muted-foreground">
                        {"TOTAL ON HAND"}
                      </div>
                      <div className="text-foreground mt-1 font-bold">
                        {formatNumber(item.totalOnHand)}{" "}
                        {item.product.baseUnitName}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-muted-foreground">
                        {"ACTIVE BATCHES"}
                      </div>
                      <div className="mt-1 font-semibold">
                        {formatNumber(item.batchCount)}
                      </div>
                    </div>
                  </div>

                  <div className="flex min-h-7 items-center justify-between gap-2 text-xs">
                    {item.nearestExpiry ? (
                      <ExpiryBadge expiryDate={item.nearestExpiry} />
                    ) : (
                      <span className="text-muted-foreground">
                        {"None"}
                      </span>
                    )}
                    {!isCashier && item.valuation && (
                      <span className="text-primary font-mono font-semibold">
                        {formatETB(item.valuation)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 border-t pt-3">
                    <Link
                      href={`/inventory/${item.product.id}`}
                      className="flex-1"
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-2"
                      >
                        <Eye className="size-4" />
                        {"View Details"}
                      </Button>
                    </Link>
                    {canManageStock && (
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(
                              `/inventory/adjustments/new?productId=${item.product.id}`
                            )
                          }
                        >
                          <ArrowUpDown className="h-4 w-4" />
                          {"Adjust Stock"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(
                              `/inventory/write-offs/new?productId=${item.product.id}`
                            )
                          }
                          className="text-destructive focus:text-destructive"
                        >
                          <ShieldAlert className="text-destructive h-4 w-4" />
                          {"Write-Off"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(
                              `/inventory/opening-stock?productId=${item.product.id}`
                            )
                          }
                        >
                          <Plus className="h-4 w-4" />
                          {"Receive Opening Stock"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="bg-card hidden overflow-hidden rounded-lg border shadow-xs md:block">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                    <tr>
                      <th className="px-4 py-3 text-left">
                        <TableSortHeader
                          field="product"
                          title={"Product"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-left">
                        <TableSortHeader
                          field="category"
                          title={"Category"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-right">
                        <TableSortHeader
                          field="onHand"
                          title={"On Hand (Base)"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-center">
                        <TableSortHeader
                          field="batches"
                          title={"Batches"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-left">
                        <TableSortHeader
                          field="nearestExpiry"
                          title={"Nearest Expiry"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="px-4 py-3 text-center">
                        <TableSortHeader
                          field="status"
                          title={"Status"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      {!isCashier && (
                        <th className="px-4 py-3 text-right">
                          <TableSortHeader
                            field="valuation"
                            title={"Inventory Valuation"}
                            activeField={sortBy}
                            direction={sortDirection}
                            onSort={changeSort}
                          />
                        </th>
                      )}
                      <th className="px-4 py-3 text-right">
                        {"Actions"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {sortedItems.map(
                      ({
                        product,
                        totalOnHand,
                        nonExpiredOnHand,
                        batchCount,
                        nearestExpiry,
                        stockStatus,
                        valuation,
                        reorderLevel,
                      }) => (
                        <tr key={product.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="bg-muted/40 relative size-12 shrink-0 overflow-hidden rounded-md">
                                {product.imageUrl ? (
                                  <Image
                                    src={product.imageUrl}
                                    alt={product.name}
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
                                <div className="flex items-center gap-2">
                                  <Link
                                    href={`/inventory/${product.id}`}
                                    className="text-foreground hover:text-primary font-semibold transition-colors"
                                  >
                                    {product.name}
                                  </Link>
                                  {product.size ? (
                                    <span className="text-muted-foreground text-xs">
                                      ({product.size})
                                    </span>
                                  ) : null}
                                </div>
                                {product.brandName && (
                                  <div className="text-muted-foreground text-xs">
                                    {product.brandName}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-xs">
                            {product.category?.name || (
                              <span className="text-muted-foreground italic">
                                —
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-right font-mono">
                            <div className="text-foreground font-bold">
                              {formatNumber(totalOnHand)} {product.baseUnitName}
                            </div>
                            {nonExpiredOnHand !== totalOnHand && (
                              <div className="text-destructive text-[10px]">
                                {`(${formatNumber(nonExpiredOnHand)} sellable)`}
                              </div>
                            )}
                            {reorderLevel > 0 && (
                              <div className="text-muted-foreground text-[10px]">
                                {`Min: ${formatNumber(reorderLevel)}`}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <Badge
                              variant="secondary"
                              className="font-mono text-xs"
                            >
                              {formatNumber(batchCount)}
                            </Badge>
                          </td>

                          <td className="px-4 py-3 text-xs">
                            {nearestExpiry ? (
                              <ExpiryBadge expiryDate={nearestExpiry} />
                            ) : (
                              <span className="text-muted-foreground italic">
                                {"None"}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <StatusBadge status={stockStatus} />
                          </td>

                          {!isCashier && (
                            <td className="px-4 py-3 text-right font-mono text-xs font-semibold">
                              {valuation ? formatETB(valuation) : "—"}
                            </td>
                          )}

                          <td className="px-4 py-3 text-right">
                            <TableRowActions>
                              <DropdownMenuItem
                                onClick={() =>
                                  router.push(`/inventory/${product.id}`)
                                }
                              >
                                <Eye className="h-4 w-4" />
                                {"View Details"}
                              </DropdownMenuItem>
                              {canManageStock && (
                                <>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(
                                        `/inventory/adjustments/new?productId=${product.id}`
                                      )
                                    }
                                  >
                                    <ArrowUpDown className="h-4 w-4" />
                                    {"Adjust Stock"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(
                                        `/inventory/write-offs/new?productId=${product.id}`
                                      )
                                    }
                                    className="text-destructive focus:text-destructive"
                                  >
                                    <ShieldAlert className="text-destructive h-4 w-4" />
                                    {"Write-Off"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(
                                        `/inventory/opening-stock?productId=${product.id}`
                                      )
                                    }
                                  >
                                    <Plus className="h-4 w-4" />
                                    {"Receive Opening Stock"}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </TableRowActions>
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List (down to 360px) */}
              <div className="space-y-3 md:hidden">
                {sortedItems.map(
                  ({
                    product,
                    totalOnHand,
                    batchCount,
                    nearestExpiry,
                    stockStatus,
                    valuation,
                  }) => (
                    <div
                      key={product.id}
                      className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="bg-muted/40 relative size-16 shrink-0 overflow-hidden rounded-md">
                            {product.imageUrl ? (
                              <Image
                                src={product.imageUrl}
                                alt={product.name}
                                fill
                                unoptimized
                                sizes="64px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                                <Package className="size-6 opacity-40" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/inventory/${product.id}`}
                              className="hover:text-primary block text-base font-bold transition-colors"
                            >
                              {product.name}{" "}
                              {product.size ? (
                                <span className="text-muted-foreground text-xs font-normal">
                                  ({product.size})
                                </span>
                              ) : null}
                            </Link>
                            {product.brandName && (
                              <div className="text-muted-foreground text-xs">
                                {product.brandName}
                              </div>
                            )}
                          </div>
                        </div>
                        <StatusBadge status={stockStatus} />
                      </div>

                      <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground text-[10px]">
                            {"TOTAL ON HAND"}
                          </div>
                          <div className="text-sm font-bold">
                            {formatNumber(totalOnHand)} {product.baseUnitName}
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground text-[10px]">
                            {"ACTIVE BATCHES"}
                          </div>
                          <div className="text-right font-semibold">
                            {formatNumber(batchCount)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <div>
                          <span className="text-muted-foreground mr-1.5">
                            {"Nearest Expiry"}:
                          </span>
                          {nearestExpiry ? (
                            <ExpiryBadge expiryDate={nearestExpiry} />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </div>

                        {!isCashier && valuation && (
                          <div className="text-primary font-mono font-semibold">
                            {formatETB(valuation)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 border-t pt-2">
                        <Link
                          href={`/inventory/${product.id}`}
                          className="flex-1"
                        >
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full gap-2"
                          >
                            <Eye className="size-4" />
                            {"View Details"}
                          </Button>
                        </Link>
                        {canManageStock && (
                          <TableRowActions>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(
                                  `/inventory/adjustments/new?productId=${product.id}`
                                )
                              }
                            >
                              <ArrowUpDown className="h-4 w-4" />
                              {"Adjust Stock"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(
                                  `/inventory/write-offs/new?productId=${product.id}`
                                )
                              }
                              className="text-destructive focus:text-destructive"
                            >
                              <ShieldAlert className="text-destructive h-4 w-4" />
                              {"Write-Off"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(
                                  `/inventory/opening-stock?productId=${product.id}`
                                )
                              }
                            >
                              <Plus className="h-4 w-4" />
                              {"Receive Opening Stock"}
                            </DropdownMenuItem>
                          </TableRowActions>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            </>
          )}

          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={total}
            isLoading={isPending}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </div>
      )}
    </div>
  );
}
