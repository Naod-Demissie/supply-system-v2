"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Package, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { formatNumber } from "@/lib/money";
import { InventoryRecordsTable, type TableSortState } from "@/components/inventory/InventoryRecordsTable";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { InventoryNavTabs } from "@/components/inventory/InventoryNavTabs";
import { InventoryTabHeader } from "@/components/inventory/InventoryTabHeader";
import {
  InventorySummaryCards,
  type InventorySummaryData,
} from "@/components/inventory/InventorySummaryCards";

interface LowStockItem {
  product: {
    id: string;
    genericName: string;
    brandName: string | null;
    strength: string | null;
    baseUnitName: string;
    imageUrl?: string | null;
  };
  reorderLevel: number;
  totalOnHand: number;
  nonExpiredOnHand: number;
  shortfall: number;
}

interface LowStockMonitorViewProps {
  items: LowStockItem[];
  summary: InventorySummaryData;
  isCashier: boolean;
}

export function LowStockMonitorView({
  items,
  summary,
  isCashier,
}: LowStockMonitorViewProps) {
  const router = useRouter();

  const lowStockSortResolvers = {
    product: (item: LowStockItem) => item.product.genericName,
    reorderLevel: (item: LowStockItem) => item.reorderLevel,
    totalOnHand: (item: LowStockItem) => item.totalOnHand,
    nonExpiredOnHand: (item: LowStockItem) => item.nonExpiredOnHand,
    shortfall: (item: LowStockItem) => item.shortfall,
  };

  return (
    <div className="w-full space-y-6">
      <InventoryTabHeader tabKey="lowStockMonitor" />
      <InventorySummaryCards {...summary} isCashier={isCashier} />
      <InventoryNavTabs />
      <div className="py-4">
        <InventoryRecordsTable
          rows={items}
          searchPlaceholder={"Search low-stock products..."}
          getSearchText={(item) =>
            `${item.product.genericName} ${item.product.brandName ?? ""} ${item.product.strength ?? ""}`
          }
          filterLabel={"Availability"}
          filterOptions={[
            { value: "ALL", label: "All low-stock products" },
            { value: "IN_STOCK", label: "Has stock" },
            { value: "OUT_OF_STOCK", label: "Out of Stock" },
          ]}
          getFilterValue={(item) =>
            item.totalOnHand > 0 ? "IN_STOCK" : "OUT_OF_STOCK"
          }
          emptyMessage={"All active products in this warehouse are currently above reorder levels."}
          noMatchMessage={"No records match your search or filters."}
          resetLabel={"Reset"}
          sortResolvers={lowStockSortResolvers}
          renderTable={(pageRows, sortState?: TableSortState) => (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block bg-card overflow-x-auto rounded-lg border shadow-xs">
                <table className="w-full min-w-[650px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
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
                      <th className="px-4 py-3 text-right">
                        {sortState ? (
                          <TableSortHeader
                            field="reorderLevel"
                            title={"Reorder Level"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Reorder Level"
                        )}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {sortState ? (
                          <TableSortHeader
                            field="totalOnHand"
                            title={"Total On Hand"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Total On Hand"
                        )}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {sortState ? (
                          <TableSortHeader
                            field="nonExpiredOnHand"
                            title={"Sellable (Non-Expired)"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Sellable (Non-Expired)"
                        )}
                      </th>
                      <th className="text-destructive px-4 py-3 text-right">
                        {sortState ? (
                          <TableSortHeader
                            field="shortfall"
                            title={"Shortfall"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        ) : (
                          "Shortfall"
                        )}
                      </th>
                      <th className="px-4 py-3 text-right">{"Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {pageRows.map((item) => (
                      <tr key={item.product.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                              {item.product.imageUrl ? (
                                <Image
                                  src={item.product.imageUrl}
                                  alt={item.product.genericName}
                                  fill
                                  unoptimized
                                  sizes="40px"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                                  <Package className="size-4 opacity-40" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/inventory/${item.product.id}`}
                                className="text-foreground font-semibold hover:text-primary transition-colors block"
                              >
                                {item.product.genericName}
                              </Link>
                              {item.product.strength && (
                                <div className="text-muted-foreground text-xs">
                                  {item.product.strength}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {formatNumber(item.reorderLevel)} {item.product.baseUnitName}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">
                          {formatNumber(item.totalOnHand)} {item.product.baseUnitName}
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {formatNumber(item.nonExpiredOnHand)} {item.product.baseUnitName}
                        </td>
                        <td className="text-destructive px-4 py-3 text-right font-mono font-bold">
                          {formatNumber(item.shortfall)} {item.product.baseUnitName}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <TableRowActions>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(`/inventory/${item.product.id}`)
                              }
                            >
                              <Eye className="h-4 w-4" />
                              {"View Details"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                router.push(`/inventory/opening-stock?productId=${item.product.id}`)
                              }
                            >
                              <Plus className="h-4 w-4" />
                              {"Receive Opening Stock"}
                            </DropdownMenuItem>
                          </TableRowActions>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View (down to 360px) */}
              <div className="md:hidden space-y-3">
                {pageRows.map((item) => (
                  <div
                    key={item.product.id}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="bg-muted/40 relative size-12 shrink-0 overflow-hidden rounded-md">
                          {item.product.imageUrl ? (
                            <Image
                              src={item.product.imageUrl}
                              alt={item.product.genericName}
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
                          <Link
                            href={`/inventory/${item.product.id}`}
                            className="font-bold text-base hover:text-primary transition-colors block"
                          >
                            {item.product.genericName}
                          </Link>
                          {item.product.strength && (
                            <div className="text-muted-foreground text-xs">
                              {item.product.strength}
                            </div>
                          )}
                        </div>
                      </div>
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/inventory/${item.product.id}`)
                          }
                        >
                          <Eye className="h-4 w-4" />
                          {"View Details"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            router.push(`/inventory/opening-stock?productId=${item.product.id}`)
                          }
                        >
                          <Plus className="h-4 w-4" />
                          {"Receive Opening Stock"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-muted/30 rounded p-2.5 text-xs text-center">
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Total On Hand"}
                        </div>
                        <div className="font-mono font-bold mt-0.5">
                          {formatNumber(item.totalOnHand)} {item.product.baseUnitName}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Reorder Level"}
                        </div>
                        <div className="font-mono text-muted-foreground mt-0.5">
                          {formatNumber(item.reorderLevel)} {item.product.baseUnitName}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                          {"Shortfall"}
                        </div>
                        <div className="font-mono font-bold text-destructive mt-0.5">
                          {formatNumber(item.shortfall)} {item.product.baseUnitName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-1">
                      <span>{"Sellable (Non-Expired)"}</span>
                      <span className="font-mono font-medium text-foreground">
                        {item.nonExpiredOnHand} {item.product.baseUnitName}
                      </span>
                    </div>

                    <div className="border-t pt-2">
                      <Link href={`/inventory/${item.product.id}`}>
                        <Button variant="outline" size="sm" className="w-full gap-2">
                          <Eye className="size-4" />
                          {"View Batches"}
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        />
      </div>
    </div>
  );
}
