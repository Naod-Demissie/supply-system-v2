"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ClipboardList, Package, RefreshCw, Save } from "lucide-react";
import { toast } from "sonner";
import { reloadStockIssueAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatETB, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface IssueDetailItem {
  id: string;
  productId: string;
  productUnitId: string | null;
  quantity: number;
  receivedQty: number | null;
  unitCost: number;
  unitPrice: number;
  reloadNumber: number;
  isDraft: boolean;
  remark: string | null;
  resolution: string | null;
  createdAt: string;
  product: {
    id: string;
    name: string;
    sku: string | null;
    baseUnitName: string;
    imageUrl: string | null;
    units: Array<{
      id: string;
      name: string;
      factor: number;
      defaultPrice: number;
    }>;
  };
  batch: {
    id: string;
    batchNumber: string;
    expiryDate: string;
  } | null;
}

export interface IssueProductCatalogOption {
  id: string;
  name: string;
  imageUrl: string | null;
  baseUnitName: string;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    defaultPrice: number;
  }>;
}

interface ReloadInputRow {
  productId: string;
  productUnitId: string;
  quantity: string;
  unitPrice: number;
  remark: string;
}

export function StockIssueDetailClient({
  issueId,
  warehouseId,
  issueStatus,
  canReload,
  stockAvailability,
  items,
  catalogProducts,
}: {
  issueId: string;
  warehouseId: string;
  issueStatus: string;
  canReload: boolean;
  stockAvailability: Array<{
    warehouseId: string;
    productId: string;
    quantity: number;
  }>;
  items: IssueDetailItem[];
  catalogProducts: IssueProductCatalogOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const finalizedItems = useMemo(
    () => items.filter((item) => !item.isDraft),
    [items]
  );
  const draftReloadItems = useMemo(
    () => items.filter((item) => item.isDraft && item.reloadNumber > 0),
    [items]
  );

  const [reloadMode, setReloadMode] = useState(
    canReload && draftReloadItems.length > 0
  );

  const getProductAvailability = (productId: string) =>
    stockAvailability.find(
      (stock) =>
        stock.warehouseId === warehouseId && stock.productId === productId
    )?.quantity ?? 0;

  // Build product summary map from finalized items
  const summaryByProduct = useMemo(() => {
    const map = new Map<
      string,
      {
        product: IssueDetailItem["product"];
        issuedQty: number;
        reloadedQty: number;
        totalAmount: number;
        remark: string;
        defaultUnitId: string;
        defaultUnitPrice: number;
      }
    >();

    for (const item of finalizedItems) {
      const unitPriceEffective =
        item.unitPrice > 0 ? item.unitPrice : item.unitCost;
      const lineAmt = item.quantity * unitPriceEffective;
      const existing = map.get(item.product.id);
      const firstUnit = item.product.units[0];
      if (existing) {
        if (item.reloadNumber === 0) {
          existing.issuedQty += item.quantity;
        } else {
          existing.reloadedQty += item.quantity;
        }
        existing.totalAmount += lineAmt;
        if (item.remark && !existing.remark) {
          existing.remark = item.remark;
        }
      } else {
        map.set(item.product.id, {
          product: item.product,
          issuedQty: item.reloadNumber === 0 ? item.quantity : 0,
          reloadedQty: item.reloadNumber > 0 ? item.quantity : 0,
          totalAmount: lineAmt,
          remark: item.remark ?? "",
          defaultUnitId: item.productUnitId ?? firstUnit?.id ?? "",
          defaultUnitPrice:
            firstUnit?.defaultPrice ??
            (unitPriceEffective > 0 ? unitPriceEffective : 0),
        });
      }
    }
    return map;
  }, [finalizedItems]);

  // Combined product list: issued/reloaded items first, then remaining catalog products
  const displayProducts = useMemo(() => {
    const issuedList = Array.from(summaryByProduct.values()).map((s) => ({
      id: s.product.id,
      name: s.product.name,
      imageUrl: s.product.imageUrl,
      baseUnitName: s.product.baseUnitName,
      units: s.product.units,
      issuedQty: s.issuedQty,
      reloadedQty: s.reloadedQty,
      totalAmount: s.totalAmount,
      remark: s.remark,
      defaultUnitId: s.defaultUnitId,
      defaultUnitPrice: s.defaultUnitPrice,
    }));

    if (!reloadMode) {
      return issuedList;
    }

    const extraList = catalogProducts
      .filter((p) => !summaryByProduct.has(p.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        imageUrl: p.imageUrl,
        baseUnitName: p.baseUnitName,
        units: p.units,
        issuedQty: 0,
        reloadedQty: 0,
        totalAmount: 0,
        remark: "",
        defaultUnitId: p.units[0]?.id ?? "",
        defaultUnitPrice: p.units[0]?.defaultPrice ?? 0,
      }));

    return [...issuedList, ...extraList];
  }, [summaryByProduct, catalogProducts, reloadMode]);

  const [reloadRows, setReloadRows] = useState<Record<string, ReloadInputRow>>(
    () => {
      const initial: Record<string, ReloadInputRow> = {};
      for (const p of catalogProducts) {
        const summary = summaryByProduct.get(p.id);
        const draft = draftReloadItems.find((d) => d.productId === p.id);
        const unit =
          p.units.find((u) => u.id === draft?.productUnitId) ??
          p.units.find((u) => u.id === summary?.defaultUnitId) ??
          p.units[0];
        const factor = unit?.factor || 1;
        const qtyInUnit = draft
          ? Math.max(0, Math.round(draft.quantity / factor))
          : 0;
        initial[p.id] = {
          productId: p.id,
          productUnitId: unit?.id ?? "",
          quantity: qtyInUnit > 0 ? String(qtyInUnit) : "",
          unitPrice: unit?.defaultPrice ?? summary?.defaultUnitPrice ?? 0,
          remark: draft?.remark ?? "",
        };
      }
      for (const [pid, summary] of summaryByProduct.entries()) {
        if (initial[pid]) continue;
        const draft = draftReloadItems.find((d) => d.productId === pid);
        const unit =
          summary.product.units.find((u) => u.id === draft?.productUnitId) ??
          summary.product.units.find((u) => u.id === summary.defaultUnitId) ??
          summary.product.units[0];
        const factor = unit?.factor || 1;
        const qtyInUnit = draft
          ? Math.max(0, Math.round(draft.quantity / factor))
          : 0;
        initial[pid] = {
          productId: pid,
          productUnitId: unit?.id ?? "",
          quantity: qtyInUnit > 0 ? String(qtyInUnit) : "",
          unitPrice: unit?.defaultPrice ?? summary.defaultUnitPrice,
          remark: draft?.remark ?? "",
        };
      }
      return initial;
    }
  );

  const startReload = () => {
    setReloadRows((prev) => {
      const next = { ...prev };
      for (const p of catalogProducts) {
        if (!next[p.id]) {
          const summary = summaryByProduct.get(p.id);
          const unit =
            p.units.find((u) => u.id === summary?.defaultUnitId) ?? p.units[0];
          next[p.id] = {
            productId: p.id,
            productUnitId: unit?.id ?? "",
            quantity: "",
            unitPrice: unit?.defaultPrice ?? summary?.defaultUnitPrice ?? 0,
            remark: "",
          };
        }
      }
      return next;
    });
    setReloadMode(true);
  };

  const submitReload = (asDraft: boolean) => {
    const selectedItems: Array<{
      productId: string;
      productUnitId: string;
      quantity: number;
      unitPrice?: number;
      remark?: string;
    }> = [];

    for (const row of Object.values(reloadRows)) {
      const trimmed = row.quantity.trim();
      if (!trimmed || Number(trimmed) === 0) continue;
      const qty = Number(trimmed);
      if (!Number.isInteger(qty) || qty < 1) {
        toast.error("Enter a valid whole number reload quantity.");
        return;
      }
      if (!row.productUnitId) {
        toast.error("Select a unit for each reloaded item.");
        return;
      }
      selectedItems.push({
        productId: row.productId,
        productUnitId: row.productUnitId,
        quantity: qty,
        unitPrice: row.unitPrice,
        remark: row.remark.trim() || undefined,
      });
    }

    if (selectedItems.length === 0) {
      toast.error(
        "Enter a reload quantity greater than 0 for at least one item."
      );
      return;
    }

    startTransition(async () => {
      try {
        const res = await reloadStockIssueAction({
          issueId,
          isDraft: asDraft,
          items: selectedItems,
        });
        if (res?.serverError) {
          toast.error(res.serverError);
          return;
        }
        toast.success(
          asDraft
            ? "Reload draft saved"
            : `Reload #${res?.data?.reloadNumber ?? ""} confirmed`
        );
        if (!asDraft) {
          setReloadMode(false);
        }
        router.refresh();
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to process reload"
        );
      }
    });
  };

  // Compute grand totals across finalized + live reload inputs
  let grandTotalItems = 0;
  let grandTotalAmount = 0;

  for (const rowProd of displayProducts) {
    const r = reloadMode ? reloadRows[rowProd.id] : undefined;
    const unit =
      rowProd.units.find((u) => u.id === r?.productUnitId) ?? rowProd.units[0];
    const rQty = r ? Math.max(0, Number(r.quantity) || 0) : 0;
    const rBaseQty = rQty * (unit?.factor || 1);
    const rAmt = rQty * (r?.unitPrice ?? 0);

    grandTotalItems += rowProd.issuedQty + rowProd.reloadedQty + rBaseQty;
    grandTotalAmount += rowProd.totalAmount + rAmt;
  }

  const canShowReloadButton =
    canReload &&
    issueStatus !== "DRAFT" &&
    issueStatus !== "CANCELLED" &&
    !reloadMode;

  return (
    <div className="space-y-6">
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 flex flex-col gap-3 border-b px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            {canShowReloadButton && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={startReload}
                className="order-last sm:order-first"
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Reload
              </Button>
            )}
            <div className="flex items-center gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardList className="text-primary size-4" />
                <span>Stock Loaded Voucher Items</span>
              </CardTitle>
              {draftReloadItems.length > 0 && (
                <Badge variant="secondary">Reload Draft Saved</Badge>
              )}
            </div>
          </div>
          {reloadMode && (
            <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:items-center sm:justify-end">
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={isPending}
                  onClick={() => setReloadMode(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  disabled={isPending}
                  onClick={() => submitReload(true)}
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  Save Draft
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                className="w-full sm:w-auto"
                disabled={isPending}
                onClick={() => submitReload(false)}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                {isPending ? "Reloading..." : "Confirm Reload"}
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">S.N.</th>
                  <th className="px-4 py-3 text-left">Product</th>
                  <th className="px-3 py-3 text-right">Issued</th>
                  <th className="px-3 py-3 text-right">Reloaded</th>
                  {reloadMode && (
                    <>
                      <th className="px-3 py-3 text-left">Unit</th>
                      <th className="px-3 py-3 text-right">Reload Qty</th>
                      <th className="px-3 py-3 text-right">Available</th>
                    </>
                  )}
                  <th className="px-3 py-3 text-right">Total Items</th>
                  <th className="px-3 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                  <th className="px-4 py-3 text-left">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {displayProducts.map((rowProd, index) => {
                  const r = reloadRows[rowProd.id];
                  const activeUnit =
                    rowProd.units.find((u) => u.id === r?.productUnitId) ??
                    rowProd.units[0];
                  const pendingQty = reloadMode
                    ? Math.max(0, Number(r?.quantity) || 0)
                    : 0;
                  const pendingBaseQty = pendingQty * (activeUnit?.factor || 1);
                  const pendingAmt = pendingQty * (r?.unitPrice ?? 0);
                  const totalItems =
                    rowProd.issuedQty + rowProd.reloadedQty + pendingBaseQty;
                  const totalAmt = rowProd.totalAmount + pendingAmt;
                  const isUnissuedZero =
                    rowProd.issuedQty === 0 &&
                    rowProd.reloadedQty === 0 &&
                    pendingQty === 0;

                  return (
                    <tr
                      key={rowProd.id}
                      className={cn(
                        isUnissuedZero
                          ? "bg-muted/50 text-muted-foreground"
                          : "hover:bg-muted/20"
                      )}
                    >
                      <td className="text-muted-foreground px-3 py-3 font-mono text-xs">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                            {rowProd.imageUrl ? (
                              <Image
                                src={rowProd.imageUrl}
                                alt={rowProd.name}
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
                          <div>
                            <div className="font-medium">{rowProd.name}</div>
                            <div className="text-muted-foreground text-xs">
                              {rowProd.baseUnitName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatNumber(rowProd.issuedQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatNumber(rowProd.reloadedQty)}
                      </td>

                      {reloadMode && (
                        <>
                          <td className="px-3 py-3">
                            <Select
                              value={r?.productUnitId ?? ""}
                              onValueChange={(val) => {
                                const unit = rowProd.units.find(
                                  (u) => u.id === val
                                );
                                setReloadRows((prev) => ({
                                  ...prev,
                                  [rowProd.id]: {
                                    ...prev[rowProd.id],
                                    productUnitId: val ?? "",
                                    unitPrice: unit?.defaultPrice ?? 0,
                                  },
                                }));
                              }}
                            >
                              <SelectTrigger className="h-8 w-28">
                                <SelectValue>
                                  {activeUnit?.name ?? ""}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {rowProd.units.map((u) => (
                                  <SelectItem key={u.id} value={u.id}>
                                    {u.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <Input
                              type="number"
                              min={0}
                              placeholder="0"
                              value={r?.quantity ?? ""}
                              onChange={(e) =>
                                setReloadRows((prev) => ({
                                  ...prev,
                                  [rowProd.id]: {
                                    ...prev[rowProd.id],
                                    quantity: e.target.value,
                                  },
                                }))
                              }
                              className="ml-auto h-8 w-24 text-right font-mono"
                            />
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {(() => {
                              const availableBaseQty = getProductAvailability(
                                rowProd.id
                              );
                              return activeUnit ? (
                                <span>
                                  {formatNumber(
                                    Math.floor(
                                      availableBaseQty / activeUnit.factor
                                    )
                                  )}{" "}
                                  {activeUnit.name} /{" "}
                                  {formatNumber(availableBaseQty)}{" "}
                                  {rowProd.baseUnitName}
                                </span>
                              ) : (
                                `${formatNumber(availableBaseQty)} ${rowProd.baseUnitName}`
                              );
                            })()}
                          </td>
                        </>
                      )}

                      <td className="px-3 py-3 text-right font-mono font-semibold">
                        {formatNumber(totalItems)}{" "}
                        <span className="text-muted-foreground text-xs font-normal">
                          {rowProd.baseUnitName}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatETB(
                          totalItems > 0
                            ? totalAmt / totalItems
                            : (r?.unitPrice ?? rowProd.defaultUnitPrice) /
                                (activeUnit?.factor || 1)
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">
                        {formatETB(totalAmt)}
                      </td>
                      <td className="px-4 py-3">
                        {reloadMode ? (
                          <Input
                            value={r?.remark ?? ""}
                            placeholder="Remark"
                            onChange={(e) =>
                              setReloadRows((prev) => ({
                                ...prev,
                                [rowProd.id]: {
                                  ...prev[rowProd.id],
                                  remark: e.target.value,
                                },
                              }))
                            }
                            className="h-8 min-w-28"
                          />
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            {rowProd.remark || "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-muted/40 border-t font-semibold">
                <tr>
                  <td
                    colSpan={reloadMode ? 7 : 4}
                    className="px-4 py-3 text-right text-xs uppercase"
                  >
                    Grand Total
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatNumber(grandTotalItems)}
                  </td>
                  <td />
                  <td className="text-primary px-4 py-3 text-right font-mono">
                    {formatETB(grandTotalAmount)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
