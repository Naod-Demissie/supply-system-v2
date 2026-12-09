"use client";

import { useMemo } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { InventoryRecordsTable } from "@/components/inventory/InventoryRecordsTable";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { ExpiryBadge } from "@/components/shared/ExpiryBadge";
import { StatusBadge, type StockStatusType } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/money";
import type { getFieldVanData } from "@/features/field/queries";

type FieldVanData = Awaited<ReturnType<typeof getFieldVanData>>;
type VanBatch = NonNullable<FieldVanData["van"]>["stockBatches"][number];

interface VanStockRow {
  product: VanBatch["product"];
  quantity: number;
  batchCount: number;
  nearestExpiry: Date | null;
  stockStatus: StockStatusType;
}

export function SalesVanStock({ van }: { van: FieldVanData["van"] }) {
  const locale = "en" as "en" | "am";

  const stockItems = useMemo<VanStockRow[]>(() => {
    if (!van) return [];
    const grouped = new Map<string, VanStockRow>();

    for (const batch of van.stockBatches) {
      const existing = grouped.get(batch.product.id);
      if (existing) {
        existing.quantity += batch.quantityOnHand;
        existing.batchCount += 1;
        if (
          !existing.nearestExpiry ||
          new Date(batch.expiryDate) < existing.nearestExpiry
        ) {
          existing.nearestExpiry = new Date(batch.expiryDate);
        }
      } else {
        grouped.set(batch.product.id, {
          product: batch.product,
          quantity: batch.quantityOnHand,
          batchCount: 1,
          nearestExpiry: batch.expiryDate ? new Date(batch.expiryDate) : null,
          stockStatus: batch.quantityOnHand > 0 ? "inStock" : "outOfStock",
        });
      }
    }

    return Array.from(grouped.values()).map((row) => ({
      ...row,
      stockStatus: row.quantity > 0 ? "inStock" : "outOfStock",
    }));
  }, [van]);

  return (
    <InventoryRecordsTable
      rows={stockItems}
      searchPlaceholder={"Search products by name, brand, or SKU..."}
      getSearchText={(row) =>
        `${row.product.name} ${row.product.brandName ?? ""} ${row.product.sku ?? ""}`
      }
      emptyMessage={"No stock is currently available in your van."}
      noMatchMessage={"No matching records found."}
      resetLabel={"Clear search"}
      sortResolvers={{
        product: (row) => row.product.name,
        category: (row) => row.product.category?.name ?? "",
        onHand: (row) => row.quantity,
        batches: (row) => row.batchCount,
        nearestExpiry: (row) => row.nearestExpiry?.getTime() ?? Number.MAX_SAFE_INTEGER,
        status: (row) => row.stockStatus,
      }}
      renderTable={(rows, sortState) => (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {rows.map(({ product, quantity, batchCount, nearestExpiry, stockStatus }) => (
              <div
                key={product.id}
                className="bg-card flex flex-col gap-3 rounded-lg border p-3.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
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
                        <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                          <Package className="size-5 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {product.name}
                        {product.size ? ` (${product.size})` : ""}
                      </p>
                      <p className="text-muted-foreground truncate text-xs">
                        {product.category?.name ?? "—"}
                        {product.brandName ? ` · ${product.brandName}` : ""}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={stockStatus} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-xs">
                  <span className="font-mono font-bold">
                    {formatNumber(quantity, locale)} {product.baseUnitName}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {formatNumber(batchCount, locale)} batch{batchCount === 1 ? "" : "es"}
                    </Badge>
                    {nearestExpiry && <ExpiryBadge expiryDate={nearestExpiry} />}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (matching Warehouse Inventory) */}
          <div className="bg-card hidden overflow-hidden rounded-lg border shadow-xs md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <TableSortHeader
                      field="product"
                      title={"Product"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-left">
                    <TableSortHeader
                      field="category"
                      title={"Category"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-right">
                    <TableSortHeader
                      field="onHand"
                      title={"On Hand (Base)"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-center">
                    <TableSortHeader
                      field="batches"
                      title={"Batches"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-left">
                    <TableSortHeader
                      field="nearestExpiry"
                      title={"Nearest Expiry"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                  <th className="px-4 py-3 text-center">
                    <TableSortHeader
                      field="status"
                      title={"Status"}
                      activeField={sortState.sortBy}
                      direction={sortState.sortDirection}
                      onSort={sortState.changeSort}
                    />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {rows.map(
                  ({
                    product,
                    quantity,
                    batchCount,
                    nearestExpiry,
                    stockStatus,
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
                              <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                                <Package className="size-5 opacity-40" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-foreground font-semibold">
                                {product.name}
                              </span>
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
                          {formatNumber(quantity, locale)}{" "}
                          {product.baseUnitName}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-center">
                        <Badge
                          variant="secondary"
                          className="font-mono text-xs"
                        >
                          {formatNumber(batchCount, locale)}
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
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    />
  );
}
