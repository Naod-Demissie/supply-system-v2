"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { reloadStockIssueAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Combobox } from "@/components/ui/combobox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatETB, formatNumber } from "@/lib/money";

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
  issueStatus,
  canReload,
  items,
  catalogProducts,
}: {
  issueId: string;
  issueStatus: string;
  canReload: boolean;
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

  const [reloadMode, setReloadMode] = useState(draftReloadItems.length > 0);
  const [newProductId, setNewProductId] = useState("");

  // Build product summary rows from finalized items
  const productSummaries = useMemo(() => {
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
    return Array.from(map.values());
  }, [finalizedItems]);

  const [reloadRows, setReloadRows] = useState<Record<string, ReloadInputRow>>(
    () => {
      const initial: Record<string, ReloadInputRow> = {};
      for (const summary of productSummaries) {
        const draft = draftReloadItems.find(
          (d) => d.productId === summary.product.id
        );
        const unit =
          summary.product.units.find((u) => u.id === draft?.productUnitId) ??
          summary.product.units.find((u) => u.id === summary.defaultUnitId) ??
          summary.product.units[0];
        const factor = unit?.factor || 1;
        const qtyInUnit = draft
          ? Math.max(0, Math.round(draft.quantity / factor))
          : 0;
        initial[summary.product.id] = {
          productId: summary.product.id,
          productUnitId: unit?.id ?? "",
          quantity: qtyInUnit > 0 ? String(qtyInUnit) : "",
          unitPrice: unit?.defaultPrice ?? summary.defaultUnitPrice,
          remark: draft?.remark ?? "",
        };
      }
      // Also include any draft items for products not yet in finalizedItems
      for (const draft of draftReloadItems) {
        if (initial[draft.productId]) continue;
        const unit =
          draft.product.units.find((u) => u.id === draft.productUnitId) ??
          draft.product.units[0];
        const factor = unit?.factor || 1;
        initial[draft.productId] = {
          productId: draft.productId,
          productUnitId: unit?.id ?? "",
          quantity: String(Math.max(0, Math.round(draft.quantity / factor))),
          unitPrice: unit?.defaultPrice ?? 0,
          remark: draft.remark ?? "",
        };
      }
      return initial;
    }
  );

  // Additional products added during reload that weren't in the original finalized list
  const extraReloadProductIds = Object.keys(reloadRows).filter(
    (pid) => !productSummaries.some((s) => s.product.id === pid)
  );

  const availableToAdd = catalogProducts.filter(
    (p) =>
      !productSummaries.some((s) => s.product.id === p.id) &&
      !extraReloadProductIds.includes(p.id)
  );

  const startReload = () => {
    setReloadRows((prev) => {
      const next = { ...prev };
      for (const summary of productSummaries) {
        if (!next[summary.product.id]) {
          const unit =
            summary.product.units.find(
              (u) => u.id === summary.defaultUnitId
            ) ?? summary.product.units[0];
          next[summary.product.id] = {
            productId: summary.product.id,
            productUnitId: unit?.id ?? "",
            quantity: "",
            unitPrice: unit?.defaultPrice ?? summary.defaultUnitPrice,
            remark: "",
          };
        }
      }
      return next;
    });
    setReloadMode(true);
  };

  const addExtraProduct = (productId: string) => {
    const prod = catalogProducts.find((p) => p.id === productId);
    if (!prod || !prod.units[0]) return;
    setReloadRows((prev) => ({
      ...prev,
      [prod.id]: {
        productId: prod.id,
        productUnitId: prod.units[0].id,
        quantity: "1",
        unitPrice: prod.units[0].defaultPrice,
        remark: "",
      },
    }));
    setNewProductId("");
  };

  const removeExtraProduct = (productId: string) => {
    setReloadRows((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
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
      toast.error("Enter a reload quantity greater than 0 for at least one item.");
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

  for (const summary of productSummaries) {
    const r = reloadMode ? reloadRows[summary.product.id] : undefined;
    const unit =
      summary.product.units.find((u) => u.id === r?.productUnitId) ??
      summary.product.units[0];
    const rQty = r ? Math.max(0, Number(r.quantity) || 0) : 0;
    const rBaseQty = rQty * (unit?.factor || 1);
    const rAmt = rQty * (r?.unitPrice ?? 0);

    grandTotalItems += summary.issuedQty + summary.reloadedQty + rBaseQty;
    grandTotalAmount += summary.totalAmount + rAmt;
  }

  for (const pid of extraReloadProductIds) {
    const prod = catalogProducts.find((p) => p.id === pid);
    const r = reloadRows[pid];
    if (!prod || !r || !reloadMode) continue;
    const unit =
      prod.units.find((u) => u.id === r.productUnitId) ?? prod.units[0];
    const rQty = Math.max(0, Number(r.quantity) || 0);
    grandTotalItems += rQty * (unit?.factor || 1);
    grandTotalAmount += rQty * r.unitPrice;
  }

  // Group finalized items by round for the audit breakdown
  const rounds = useMemo(() => {
    const byRound = new Map<number, IssueDetailItem[]>();
    for (const item of finalizedItems) {
      const list = byRound.get(item.reloadNumber) ?? [];
      list.push(item);
      byRound.set(item.reloadNumber, list);
    }
    return Array.from(byRound.entries()).sort((a, b) => a[0] - b[0]);
  }, [finalizedItems]);

  const canShowReloadButton =
    canReload &&
    issueStatus !== "DRAFT" &&
    issueStatus !== "CANCELLED" &&
    !reloadMode;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">
              Stock Loaded Voucher Items
            </CardTitle>
            {draftReloadItems.length > 0 && (
              <Badge variant="secondary">Reload Draft Saved</Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canShowReloadButton && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={startReload}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Reload
              </Button>
            )}
            {reloadMode && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => setReloadMode(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => submitReload(true)}
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  Save Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => submitReload(false)}
                >
                  <RefreshCw className="mr-1.5 h-4 w-4" />
                  {isPending ? "Reloading..." : "Confirm Reload"}
                </Button>
              </>
            )}
          </div>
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
                    </>
                  )}
                  <th className="px-3 py-3 text-right">Total Items</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                  <th className="px-4 py-3 text-left">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {productSummaries.map((summary, index) => {
                  const r = reloadRows[summary.product.id];
                  const activeUnit =
                    summary.product.units.find(
                      (u) => u.id === r?.productUnitId
                    ) ?? summary.product.units[0];
                  const pendingQty = reloadMode
                    ? Math.max(0, Number(r?.quantity) || 0)
                    : 0;
                  const pendingBaseQty = pendingQty * (activeUnit?.factor || 1);
                  const pendingAmt = pendingQty * (r?.unitPrice ?? 0);
                  const totalItems =
                    summary.issuedQty + summary.reloadedQty + pendingBaseQty;
                  const totalAmt = summary.totalAmount + pendingAmt;

                  return (
                    <tr key={summary.product.id} className="hover:bg-muted/20">
                      <td className="text-muted-foreground px-3 py-3 font-mono text-xs">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                            {summary.product.imageUrl ? (
                              <Image
                                src={summary.product.imageUrl}
                                alt={summary.product.name}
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
                            <div className="font-medium">
                              {summary.product.name}
                            </div>
                            <div className="text-muted-foreground text-xs">
                              {summary.product.baseUnitName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatNumber(summary.issuedQty)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        {formatNumber(summary.reloadedQty)}
                      </td>

                      {reloadMode && (
                        <>
                          <td className="px-3 py-3">
                            <Select
                              value={r?.productUnitId ?? ""}
                              onValueChange={(val) => {
                                const unit = summary.product.units.find(
                                  (u) => u.id === val
                                );
                                setReloadRows((prev) => ({
                                  ...prev,
                                  [summary.product.id]: {
                                    ...prev[summary.product.id],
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
                                {summary.product.units.map((u) => (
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
                                  [summary.product.id]: {
                                    ...prev[summary.product.id],
                                    quantity: e.target.value,
                                  },
                                }))
                              }
                              className="ml-auto h-8 w-24 text-right font-mono"
                            />
                          </td>
                        </>
                      )}

                      <td className="px-3 py-3 text-right font-mono font-semibold">
                        {formatNumber(totalItems)}{" "}
                        <span className="text-muted-foreground text-xs font-normal">
                          {summary.product.baseUnitName}
                        </span>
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
                                [summary.product.id]: {
                                  ...prev[summary.product.id],
                                  remark: e.target.value,
                                },
                              }))
                            }
                            className="h-8 min-w-28"
                          />
                        ) : (
                          <span className="text-muted-foreground text-xs">
                            {summary.remark || "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {reloadMode &&
                  extraReloadProductIds.map((pid, extraIdx) => {
                    const prod = catalogProducts.find((p) => p.id === pid);
                    const r = reloadRows[pid];
                    if (!prod || !r) return null;
                    const activeUnit =
                      prod.units.find((u) => u.id === r.productUnitId) ??
                      prod.units[0];
                    const rQty = Math.max(0, Number(r.quantity) || 0);
                    const rBaseQty = rQty * (activeUnit?.factor || 1);
                    const rAmt = rQty * r.unitPrice;

                    return (
                      <tr key={pid} className="bg-primary/5 hover:bg-primary/10">
                        <td className="text-muted-foreground px-3 py-3 font-mono text-xs">
                          {productSummaries.length + extraIdx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                              {prod.imageUrl ? (
                                <Image
                                  src={prod.imageUrl}
                                  alt={prod.name}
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
                              <div className="font-medium">{prod.name}</div>
                              <div className="text-muted-foreground text-xs">
                                {prod.baseUnitName} · New
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono">0</td>
                        <td className="px-3 py-3 text-right font-mono">0</td>
                        <td className="px-3 py-3">
                          <Select
                            value={r.productUnitId}
                            onValueChange={(val) => {
                              const unit = prod.units.find((u) => u.id === val);
                              setReloadRows((prev) => ({
                                ...prev,
                                [pid]: {
                                  ...prev[pid],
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
                              {prod.units.map((u) => (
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
                            min={1}
                            value={r.quantity}
                            onChange={(e) =>
                              setReloadRows((prev) => ({
                                ...prev,
                                [pid]: {
                                  ...prev[pid],
                                  quantity: e.target.value,
                                },
                              }))
                            }
                            className="ml-auto h-8 w-24 text-right font-mono"
                          />
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold">
                          {formatNumber(rBaseQty)}{" "}
                          <span className="text-muted-foreground text-xs font-normal">
                            {prod.baseUnitName}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold">
                          {formatETB(rAmt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Input
                              value={r.remark}
                              placeholder="Remark"
                              onChange={(e) =>
                                setReloadRows((prev) => ({
                                  ...prev,
                                  [pid]: {
                                    ...prev[pid],
                                    remark: e.target.value,
                                  },
                                }))
                              }
                              className="h-8 min-w-24"
                            />
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              onClick={() => removeExtraProduct(pid)}
                              aria-label="Remove product"
                            >
                              <Trash2 className="text-destructive h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
              <tfoot className="bg-muted/30 border-t font-semibold">
                <tr>
                  <td
                    colSpan={reloadMode ? 6 : 4}
                    className="px-4 py-3 text-right text-xs uppercase"
                  >
                    Grand Total
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatNumber(grandTotalItems)}
                  </td>
                  <td className="text-primary px-4 py-3 text-right font-mono">
                    {formatETB(grandTotalAmount)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {reloadMode && availableToAdd.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-t p-4">
              <div className="w-full max-w-xs">
                <Combobox
                  options={availableToAdd.map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  value={newProductId}
                  onChange={(val) => {
                    if (val) addExtraProduct(val);
                  }}
                  placeholder="Add new product to reload..."
                  searchPlaceholder="Search products..."
                />
              </div>
              <span className="text-muted-foreground flex items-center gap-1 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Select a product to include in this reload
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {rounds.length > 0 && (
        <Card>
          <CardHeader className="border-b pb-3">
            <CardTitle className="text-base">
              Batch &amp; Reload Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y p-0">
            {rounds.map(([roundNum, roundItems]) => (
              <div key={roundNum} className="p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold">
                    {roundNum === 0 ? "Initial Issue" : `Reload #${roundNum}`}
                  </span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {roundItems.length} batch line
                    {roundItems.length === 1 ? "" : "s"}
                  </Badge>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-muted-foreground border-b text-left uppercase">
                      <tr>
                        <th className="py-2 pr-3">Product</th>
                        <th className="px-3 py-2">Batch</th>
                        <th className="px-3 py-2 text-right">Qty (Base)</th>
                        <th className="px-3 py-2 text-right">Received</th>
                        <th className="py-2 pl-3">Resolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {roundItems.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2 pr-3 font-medium">
                            {item.product.name} ({item.product.baseUnitName})
                          </td>
                          <td className="px-3 py-2">
                            {item.batch
                              ? `${item.batch.batchNumber} • exp ${new Date(item.batch.expiryDate).toLocaleDateString()}`
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">
                            {formatNumber(item.quantity)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">
                            {item.receivedQty !== null
                              ? formatNumber(item.receivedQty)
                              : "—"}
                          </td>
                          <td className="py-2 pl-3">
                            {item.resolution ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
