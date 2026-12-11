"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createInventoryStockReturnAction } from "@/features/field-workflow/actions";
import { buildInventoryReturnItems } from "@/features/field-workflow/return-form-utils";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { formatETB, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

interface ProductOption {
  id: string;
  name: string;
  imageUrl?: string | null;
  baseUnitName: string;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    defaultPrice: number;
  }>;
}

interface ReturnVanOption {
  id: string;
  ownerUser: { id: string; name: string; photoUrl?: string | null };
  issuedByProduct?: Record<string, number>;
  stockBatches: Array<{
    id: string;
    quantityOnHand: number;
    product: ProductOption;
  }>;
}

interface ReturnRowState {
  productId: string;
  productUnitId: string;
  quantity: string;
  unitPrice: string;
}

interface InventoryStockReturnFormClientProps {
  warehouses: Array<{ id: string; name: string; code: string }>;
  vans: ReturnVanOption[];
  isAdmin?: boolean;
  hideSalesRepSelector?: boolean;
  initialDraft?: {
    id: string;
    number: string;
    warehouseId: string;
    salesUserId: string;
    notes: string | null;
    items: Array<{
      productId: string;
      declaredQty: number;
    }>;
  } | null;
}

function buildRowsForVan(
  van?: ReturnVanOption,
  draftItems?: Array<{ productId: string; declaredQty: number }>
): ReturnRowState[] {
  if (!van) return [];
  const items = buildInventoryReturnItems(van.stockBatches);
  const draftQtyByProduct = new Map<string, number>();
  if (draftItems) {
    for (const item of draftItems) {
      draftQtyByProduct.set(
        item.productId,
        (draftQtyByProduct.get(item.productId) ?? 0) + item.declaredQty
      );
    }
  }
  return items.map((item) => {
    const batch = van.stockBatches.find((b) => b.product.id === item.productId);
    const unit = batch?.product.units.find((u) => u.id === item.productUnitId);
    const factor = unit?.factor || 1;
    const qty = draftItems
      ? Math.max(
          0,
          Math.round((draftQtyByProduct.get(item.productId) ?? 0) / factor)
        )
      : item.quantity;
    return {
      productId: item.productId,
      productUnitId: item.productUnitId,
      quantity: String(qty),
      unitPrice: String(unit?.defaultPrice ?? 0),
    };
  });
}

export function InventoryStockReturnFormClient({
  warehouses,
  vans,
  isAdmin = false,
  hideSalesRepSelector = false,
  initialDraft = null,
}: InventoryStockReturnFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const warehouseId = initialDraft?.warehouseId ?? warehouses[0]?.id ?? "";
  const [salesUserId, setSalesUserId] = useState(
    initialDraft?.salesUserId ?? vans[0]?.ownerUser.id ?? ""
  );
  const [notes, setNotes] = useState(initialDraft?.notes ?? "");
  const [rows, setRows] = useState<ReturnRowState[]>(() => {
    const targetVan = initialDraft
      ? vans.find((v) => v.ownerUser.id === initialDraft.salesUserId)
      : vans[0];
    return buildRowsForVan(targetVan, initialDraft?.items);
  });

  const selectedVan = vans.find((van) => van.ownerUser.id === salesUserId);
  const products = Array.from(
    new Map(
      selectedVan?.stockBatches.map((batch) => [
        batch.product.id,
        batch.product,
      ]) ?? []
    ).values()
  );

  const getAvailableBaseQuantity = (productId: string) =>
    selectedVan?.stockBatches
      .filter((batch) => batch.product.id === productId)
      .reduce((sum, batch) => sum + batch.quantityOnHand, 0) ?? 0;

  const getIssuedBaseQuantity = (productId: string) =>
    selectedVan?.issuedByProduct?.[productId] ??
    getAvailableBaseQuantity(productId);

  const handleSalesRepChange = (repId: string) => {
    setSalesUserId(repId);
    const nextVan = vans.find((van) => van.ownerUser.id === repId);
    setRows(buildRowsForVan(nextVan));
  };

  const handleUnitChange = (index: number, unitId: string) => {
    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const product = products.find((p) => p.id === row.productId);
        const unit = product?.units.find((u) => u.id === unitId);
        return {
          ...row,
          productUnitId: unitId,
          unitPrice: String(unit?.defaultPrice ?? 0),
        };
      })
    );
  };

  const handleQuantityChange = (index: number, value: string) => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, quantity: value } : row))
    );
  };

  const handleUnitPriceChange = (index: number, value: string) => {
    if (!isAdmin) return;
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, unitPrice: value } : row))
    );
  };

  const grandTotal = rows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.unitPrice) || 0;
    return sum + (qty > 0 ? qty * price : 0);
  }, 0);

  const submitReturn = (asDraft: boolean) => {
    if (!warehouseId) {
      toast.error("No accessible warehouses are available.");
      return;
    }
    if (!salesUserId) {
      toast.error("Please select a sales representative.");
      return;
    }

    const selectedItems: Array<{
      productId: string;
      productUnitId: string;
      quantity: number;
    }> = [];

    for (const row of rows) {
      const trimmed = row.quantity.trim();
      if (!trimmed || Number(trimmed) === 0) continue;
      const qty = Number(trimmed);
      if (!Number.isInteger(qty) || qty < 1) {
        const product = products.find((p) => p.id === row.productId);
        toast.error(
          `Enter a valid whole number quantity for ${product?.name ?? "product"}.`
        );
        return;
      }
      if (!row.productUnitId) {
        toast.error("Please select a unit for each returned product.");
        return;
      }
      selectedItems.push({
        productId: row.productId,
        productUnitId: row.productUnitId,
        quantity: qty,
      });
    }

    if (selectedItems.length === 0) {
      toast.error("Enter a quantity greater than 0 for at least one product.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createInventoryStockReturnAction({
          returnId: initialDraft?.id,
          warehouseId,
          salesUserId,
          notes: notes.trim() || undefined,
          isDraft: asDraft,
          items: selectedItems,
        });
        if (result?.data?.success) {
          toast.success(
            asDraft
              ? "Return draft saved"
              : "Return submitted for store keeper approval"
          );
          router.push(
            asDraft
              ? `/inventory/returns/${result.data.id}`
              : "/inventory/returns"
          );
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Could not return van stock.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not return van stock."
        );
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitReturn(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{"Return Details"}</CardTitle>
        <CardDescription>
          {"Unsold van-stock items and quantities are listed automatically."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {!hideSalesRepSelector && (
            <div className="grid gap-4 sm:max-w-md">
              <div className="space-y-2">
                <Label>{"Sales Rep"}</Label>
                <Select
                  value={salesUserId}
                  onValueChange={(value) => handleSalesRepChange(value ?? "")}
                  disabled={vans.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue>
                      {selectedVan ? (
                        <span className="flex items-center gap-2">
                          <StaffAvatar
                            name={selectedVan.ownerUser.name}
                            photoUrl={selectedVan.ownerUser.photoUrl}
                            size="xs"
                          />
                          <span>{selectedVan.ownerUser.name}</span>
                        </span>
                      ) : (
                        ""
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {vans.map((van) => (
                      <SelectItem
                        key={van.ownerUser.id}
                        value={van.ownerUser.id}
                      >
                        <span className="flex items-center gap-2">
                          <StaffAvatar
                            name={van.ownerUser.name}
                            photoUrl={van.ownerUser.photoUrl}
                            size="xs"
                          />
                          <span>{van.ownerUser.name}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {warehouses.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No accessible warehouses are available."}
            </div>
          )}
          {vans.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No unsold van stock is available to return."}
            </div>
          )}

          {vans.length > 0 && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold">{"Unsold Products"}</h3>
                <p className="text-muted-foreground text-xs">
                  {
                    "Unsold van-stock items are filled in automatically. Adjust quantities as needed (set 0 for items not returned)."
                  }
                </p>
              </div>

              {rows.length === 0 ? (
                <div className="text-muted-foreground rounded-lg border px-4 py-6 text-center text-sm">
                  {"This sales rep has no available van stock to return."}
                </div>
              ) : (
                <>
                  <div className="hidden overflow-x-auto rounded-lg border md:block">
                    <table className="w-full min-w-[860px] text-sm">
                      <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                        <tr>
                          <th className="px-3 py-3">{"S.N."}</th>
                          <th className="px-4 py-3">{"Product"}</th>
                          <th className="px-3 py-3">{"Unit"}</th>
                          <th className="px-3 py-3 text-right">{"Total Issued"}</th>
                          <th className="px-3 py-3">{"Returned"}</th>
                          <th className="px-3 py-3 text-right">{"Sold"}</th>
                          <th className="px-3 py-3">{"Unit Price (ETB)"}</th>
                          <th className="px-4 py-3 text-right">
                            {"Total Amount"}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {rows.map((row, index) => {
                          const product = products.find(
                            (p) => p.id === row.productId
                          );
                          const unit = product?.units.find(
                            (u) => u.id === row.productUnitId
                          );
                          const issuedBaseQty = getIssuedBaseQuantity(
                            row.productId
                          );
                          const qtyNum = Number(row.quantity) || 0;
                          const returnedBaseQty =
                            qtyNum * (unit?.factor || 1);
                          const soldBaseQty = Math.max(
                            0,
                            issuedBaseQty - returnedBaseQty
                          );
                          const unitPriceNum = Number(row.unitPrice) || 0;
                          const lineTotal =
                            qtyNum > 0 ? qtyNum * unitPriceNum : 0;

                          return (
                            <tr
                              key={row.productId}
                              className={cn(
                                qtyNum > 0
                                  ? "hover:bg-muted/20"
                                  : "bg-muted/50 text-muted-foreground"
                              )}
                            >
                              <td className="text-muted-foreground px-3 py-3 font-mono text-xs">
                                {index + 1}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md border">
                                    {product?.imageUrl ? (
                                      <Image
                                        src={product.imageUrl}
                                        alt={product.name}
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
                                    <p className="font-medium">
                                      {product?.name}
                                    </p>
                                    <p className="text-muted-foreground text-xs">
                                      {product?.baseUnitName}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <Select
                                  value={row.productUnitId}
                                  onValueChange={(value) => {
                                    if (value) handleUnitChange(index, value);
                                  }}
                                  disabled={!product?.units.length}
                                >
                                  <SelectTrigger className="min-w-32">
                                    <SelectValue>{unit?.name ?? ""}</SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {product?.units.map((u) => (
                                      <SelectItem key={u.id} value={u.id}>
                                        {u.name}{" "}
                                        {u.factor > 1 &&
                                          `(${u.factor} ${product.baseUnitName})`}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </td>
                              <td className="px-3 py-3 text-right font-mono tabular-nums">
                                {product
                                  ? `${formatNumber(issuedBaseQty)} ${product.baseUnitName}`
                                  : "—"}
                              </td>
                              <td className="px-3 py-3">
                                <Input
                                  id={`return-quantity-${index}`}
                                  type="number"
                                  step="any"
                                  min={0}
                                  placeholder="0"
                                  value={row.quantity}
                                  onChange={(e) =>
                                    handleQuantityChange(index, e.target.value)
                                  }
                                  className="w-24 font-mono"
                                />
                              </td>
                              <td className="px-3 py-3 text-right font-mono font-medium tabular-nums">
                                {product
                                  ? `${formatNumber(soldBaseQty)} ${product.baseUnitName}`
                                  : "—"}
                              </td>
                              <td className="px-3 py-3">
                                <Input
                                  id={`return-price-${index}`}
                                  type="number"
                                  step="0.01"
                                  min={0}
                                  value={row.unitPrice}
                                  onChange={(e) =>
                                    handleUnitPriceChange(index, e.target.value)
                                  }
                                  className="w-28 font-mono"
                                  readOnly={!isAdmin}
                                  disabled={!isAdmin}
                                />
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                                {formatETB(lineTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-3 md:hidden">
                    {rows.map((row, index) => {
                      const product = products.find(
                        (p) => p.id === row.productId
                      );
                      const unit = product?.units.find(
                        (u) => u.id === row.productUnitId
                      );
                      const issuedBaseQty = getIssuedBaseQuantity(
                        row.productId
                      );
                      const qtyNum = Number(row.quantity) || 0;
                      const returnedBaseQty = qtyNum * (unit?.factor || 1);
                      const soldBaseQty = Math.max(
                        0,
                        issuedBaseQty - returnedBaseQty
                      );
                      const unitPriceNum = Number(row.unitPrice) || 0;
                      const lineTotal = qtyNum > 0 ? qtyNum * unitPriceNum : 0;

                      return (
                        <div
                          key={row.productId}
                          className={cn(
                            "grid gap-3 rounded-xl border p-3",
                            qtyNum > 0
                              ? "bg-card"
                              : "bg-muted/50 text-muted-foreground"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md border">
                              {product?.imageUrl ? (
                                <Image
                                  src={product.imageUrl}
                                  alt={product.name}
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
                              <p className="font-medium">{product?.name}</p>
                              <p className="text-muted-foreground text-xs">
                                {`Issued: ${formatNumber(issuedBaseQty)} ${product?.baseUnitName ?? ""} · Sold: ${formatNumber(soldBaseQty)} ${product?.baseUnitName ?? ""}`}
                              </p>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div className="space-y-1">
                              <Label className="text-muted-foreground text-xs">
                                {"Unit"}
                              </Label>
                              <Select
                                value={row.productUnitId}
                                onValueChange={(value) => {
                                  if (value) handleUnitChange(index, value);
                                }}
                                disabled={!product?.units.length}
                              >
                                <SelectTrigger>
                                  <SelectValue>{unit?.name ?? ""}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {product?.units.map((u) => (
                                    <SelectItem key={u.id} value={u.id}>
                                      {u.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label
                                className="text-muted-foreground text-xs"
                                htmlFor={`mobile-return-qty-${index}`}
                              >
                                {"Quantity"}
                              </Label>
                              <Input
                                id={`mobile-return-qty-${index}`}
                                type="number"
                                step="any"
                                min={0}
                                placeholder="0"
                                value={row.quantity}
                                onChange={(e) =>
                                  handleQuantityChange(index, e.target.value)
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <Label
                                className="text-muted-foreground text-xs"
                                htmlFor={`mobile-return-price-${index}`}
                              >
                                {"Unit Price"}
                              </Label>
                              <Input
                                id={`mobile-return-price-${index}`}
                                type="number"
                                step="0.01"
                                min={0}
                                value={row.unitPrice}
                                onChange={(e) =>
                                  handleUnitPriceChange(index, e.target.value)
                                }
                                readOnly={!isAdmin}
                                disabled={!isAdmin}
                              />
                            </div>
                          </div>
                          <div className="flex justify-between border-t pt-2 text-xs font-medium">
                            <span className="text-muted-foreground">
                              {"Total Amount"}
                            </span>
                            <span className="tabular-nums">
                              {formatETB(lineTotal)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="bg-muted/30 flex items-center justify-between rounded-lg border px-4 py-3">
                    <span className="text-sm font-semibold">
                      {"Total Amount"}
                    </span>
                    <span className="text-base font-bold tabular-nums">
                      {formatETB(grandTotal)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="return-notes">{"Notes"}</Label>
            <Input
              id="return-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/inventory/returns")}
              disabled={isPending}
              className="w-full sm:w-auto"
            >
              {"Cancel"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                isPending || warehouses.length === 0 || rows.length === 0
              }
              onClick={() => submitReturn(true)}
              className="w-full sm:w-auto"
            >
              <Save className="mr-2 h-4 w-4" />
              {isPending ? "Saving Draft..." : "Save Draft"}
            </Button>
            <Button
              type="submit"
              disabled={
                isPending || warehouses.length === 0 || rows.length === 0
              }
              className="w-full sm:w-auto"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              {isPending ? "Creating Return..." : "Create Return"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
