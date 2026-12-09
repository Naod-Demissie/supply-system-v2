"use client";

import { useMemo } from "react";
import { InventoryRecordsTable } from "@/components/inventory/InventoryRecordsTable";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/money";
import { aggregateProductQuantities } from "@/features/field-workflow/stock-display-utils";
import type { getFieldVanData } from "@/features/field/queries";

type FieldVanData = Awaited<ReturnType<typeof getFieldVanData>>;

export function SalesVanStock({ van }: { van: FieldVanData["van"] }) {
  const locale = "en" as "en" | "am";

  const stockItems = useMemo(
    () =>
      van
        ? aggregateProductQuantities(
            van.stockBatches,
            (batch) => batch.quantityOnHand
          )
        : [],
    [van]
  );

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b">
          <CardTitle className="text-base">{"Van Stock"}</CardTitle>
          {van && <Badge variant="secondary">{van.code}</Badge>}
        </CardHeader>
        <CardContent className="p-3 sm:p-4">
          <InventoryRecordsTable
            rows={stockItems}
            searchPlaceholder={"Search products by name..."}
            getSearchText={(row) => row.product.name}
            emptyMessage={"No stock is currently available in your van."}
            noMatchMessage={"No matching records found."}
            resetLabel={"Clear search"}
            sortResolvers={{
              product: (row) => row.product.name,
              quantity: (row) => row.quantity,
            }}
            renderTable={(rows, sortState) => (
              <>
                <div className="space-y-3 md:hidden">
                  {rows.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="bg-card flex items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <p className="min-w-0 font-medium">{product.name}</p>
                      <Badge variant="secondary" className="shrink-0">
                        {formatNumber(quantity, locale)} {product.baseUnitName}
                      </Badge>
                    </div>
                  ))}
                </div>
                <div className="hidden overflow-x-auto rounded-lg border md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs font-semibold">
                      <tr>
                        <th className="px-4 py-3">
                          <TableSortHeader
                            field="product"
                            title={"Product"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                          />
                        </th>
                        <th className="px-4 py-3 text-right">
                          <TableSortHeader
                            field="quantity"
                            title={"On Hand (Base)"}
                            activeField={sortState.sortBy}
                            direction={sortState.sortDirection}
                            onSort={sortState.changeSort}
                            className="ml-auto"
                          />
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rows.map(({ product, quantity }) => (
                        <tr key={product.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 font-medium">
                            {product.name}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatNumber(quantity, locale)}{" "}
                            {product.baseUnitName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          />
        </CardContent>
      </Card>
    </>
  );
}
