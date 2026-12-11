"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, PackagePlus } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createStockIssueAction } from "@/features/field-workflow/actions";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { formatETB, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

interface IssueProductOption {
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

interface StockIssueFormClientProps {
  initialRequest: {
    id: string;
    number: string;
    salesUserId: string;
    notes: string | null;
    items: Array<{
      productId: string;
      productUnitId: string;
      quantity: number;
    }>;
  } | null;
  warehouses: Array<{ id: string; name: string; code: string }>;
  salesReps: Array<{
    id: string;
    name: string;
    photoUrl?: string | null;
    vanPlate?: string | null;
  }>;
  products: IssueProductOption[];
  stockAvailability: Array<{
    warehouseId: string;
    productId: string;
    quantity: number;
  }>;
  initialDraft?: {
    id: string;
    number: string;
    warehouseId: string;
    salesUserId: string;
    notes: string | null;
    items: Array<{
      productId: string;
      productUnitId: string | null;
      quantity: number;
      unitPrice: number;
      remark: string | null;
    }>;
  } | null;
  isAdmin?: boolean;
}

interface IssueRowState {
  productId: string;
  productUnitId: string;
  quantity: string;
  unitPrice: string;
  remark: string;
}

export function StockIssueFormClient({
  initialRequest,
  initialDraft = null,
  warehouses,
  salesReps,
  products,
  stockAvailability,
  isAdmin = false,
}: StockIssueFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const warehouseId = initialDraft?.warehouseId ?? warehouses[0]?.id ?? "";
  const [salesUserId, setSalesUserId] = useState(
    initialDraft?.salesUserId ??
      initialRequest?.salesUserId ??
      salesReps[0]?.id ??
      ""
  );
  const [notes, setNotes] = useState(
    initialDraft?.notes ?? initialRequest?.notes ?? ""
  );
  const [rows, setRows] = useState<IssueRowState[]>(() => {
    if (initialRequest) {
      return initialRequest.items.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const unit = product?.units.find((u) => u.id === item.productUnitId);
        return {
          productId: item.productId,
          productUnitId: item.productUnitId,
          quantity: String(item.quantity),
          unitPrice: String(unit?.defaultPrice ?? 0),
          remark: "",
        };
      });
    }
    if (initialDraft) {
      return products.map((product) => {
        const draftItem = initialDraft.items.find(
          (i) => i.productId === product.id
        );
        const unit =
          product.units.find((u) => u.id === draftItem?.productUnitId) ??
          product.units[0];
        const factor = unit?.factor || 1;
        const qtyInUnit = draftItem
          ? Math.max(0, Math.round(draftItem.quantity / factor))
          : 0;
        const unitPriceInUnit = draftItem
          ? Number((draftItem.unitPrice * factor).toFixed(2))
          : unit?.defaultPrice ?? 0;
        return {
          productId: product.id,
          productUnitId: unit?.id ?? "",
          quantity: String(qtyInUnit),
          unitPrice: String(unitPriceInUnit),
          remark: draftItem?.remark ?? "",
        };
      });
    }
    return products.map((product) => {
      const defaultUnit = product.units[0];
      return {
        productId: product.id,
        productUnitId: defaultUnit?.id ?? "",
        quantity: "0",
        unitPrice: String(defaultUnit?.defaultPrice ?? 0),
        remark: "",
      };
    });
  });

  const getProductAvailability = (productId: string) =>
    stockAvailability.find(
      (stock) =>
        stock.warehouseId === warehouseId && stock.productId === productId
    )?.quantity ?? 0;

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

  const submitIssue = (asDraft: boolean) => {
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
      unitPrice?: number;
      remark?: string;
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
        toast.error("Please select a unit for each issued product.");
        return;
      }
      selectedItems.push({
        productId: row.productId,
        productUnitId: row.productUnitId,
        quantity: qty,
        unitPrice: Number(row.unitPrice) || 0,
        remark: row.remark.trim() || undefined,
      });
    }

    if (selectedItems.length === 0) {
      toast.error("Enter a quantity greater than 0 for at least one product.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createStockIssueAction({
          issueId: initialDraft?.id,
          warehouseId,
          salesUserId,
          requestId: initialRequest?.id,
          notes: notes.trim() || undefined,
          isDraft: asDraft,
          items: selectedItems,
        });
        if (result?.data?.success) {
          toast.success(
            asDraft ? "Stock issue draft saved" : "Stock issue created"
          );
          router.push(`/inventory/issues/${result.data.id}`);
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Please check the issue details and try again.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not create the stock issue."
        );
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitIssue(false);
  };

  const selectedRep = salesReps.find((rep) => rep.id === salesUserId);

  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 sm:max-w-2xl">
            <div className="space-y-2">
              <Label>{"Sales Rep"}</Label>
              <Select
                value={salesUserId}
                onValueChange={(value) => setSalesUserId(value ?? "")}
                disabled={salesReps.length === 0 || Boolean(initialRequest)}
              >
                <SelectTrigger>
                  <SelectValue>
                    {selectedRep ? (
                      <span className="flex items-center gap-2">
                        <StaffAvatar
                          name={selectedRep.name}
                          photoUrl={selectedRep.photoUrl}
                          size="xs"
                        />
                        <span>{selectedRep.name}</span>
                      </span>
                    ) : (
                      ""
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      <span className="flex items-center gap-2">
                        <StaffAvatar
                          name={rep.name}
                          photoUrl={rep.photoUrl}
                          size="xs"
                        />
                        <span>{rep.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="issue-van-plate">{"Van Plate"}</Label>
              <Input
                id="issue-van-plate"
                value={selectedRep?.vanPlate ?? "No active van assigned"}
                readOnly
                disabled
                className="bg-muted/40 font-mono uppercase"
              />
            </div>
          </div>

          {initialRequest && (
            <div className="bg-muted/40 rounded-lg border px-4 py-3 text-sm">
              {`Processing stock request ${initialRequest.number}. Requested products and quantities cannot be changed.`}
            </div>
          )}

          {warehouses.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No accessible warehouses are available."}
            </div>
          )}
          {salesReps.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No active sales reps with vans are available."}
            </div>
          )}
          {products.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No active products are available."}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <h3 className="font-semibold">{"Products"}</h3>
              <p className="text-muted-foreground text-xs">
                {"Enter quantities for products to issue (leave 0 for items not issued)."}
              </p>
            </div>

            <div className="hidden overflow-x-auto overflow-y-clip rounded-lg border md:block">
              <table className="w-full min-w-[780px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">{"Product"}</th>
                    <th className="px-4 py-3">{"Unit"}</th>
                    <th className="px-4 py-3">{"Quantity"}</th>
                    <th className="px-4 py-3">{"Unit Price (ETB)"}</th>
                    <th className="px-4 py-3">{"Available Stock"}</th>
                    <th className="px-4 py-3 text-right">{"Total Amount"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row, index) => {
                    const product = products.find((p) => p.id === row.productId);
                    const unit = product?.units.find(
                      (u) => u.id === row.productUnitId
                    );
                    const availableBaseQuantity = getProductAvailability(
                      row.productId
                    );
                    const qtyNum = Number(row.quantity) || 0;
                    const unitPriceNum = Number(row.unitPrice) || 0;
                    const lineTotal = qtyNum > 0 ? qtyNum * unitPriceNum : 0;

                    return (
                      <tr
                        key={row.productId}
                        className={cn(
                          qtyNum > 0
                            ? "hover:bg-muted/20"
                            : "bg-muted/50 text-muted-foreground"
                        )}
                      >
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
                              <p className="font-medium">{product?.name}</p>
                              <p className="text-muted-foreground text-xs">
                                {product?.baseUnitName}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Select
                            value={row.productUnitId}
                            onValueChange={(value) => {
                              if (value) handleUnitChange(index, value);
                            }}
                            disabled={
                              !product?.units.length || Boolean(initialRequest)
                            }
                          >
                            <SelectTrigger className="min-w-36">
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
                        <td className="px-4 py-3">
                          <Input
                            id={`issue-quantity-${index}`}
                            type="number"
                            step="any"
                            min={0}
                            placeholder="0"
                            value={row.quantity}
                            onChange={(e) =>
                              handleQuantityChange(index, e.target.value)
                            }
                            onWheel={(e) => e.currentTarget.blur()}
                            className="w-24"
                            readOnly={Boolean(initialRequest)}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Input
                            id={`issue-price-${index}`}
                            type="number"
                            step="0.01"
                            min={0}
                            value={row.unitPrice}
                            onChange={(e) =>
                              handleUnitPriceChange(index, e.target.value)
                            }
                            onWheel={(e) => e.currentTarget.blur()}
                            className="w-28"
                            readOnly={!isAdmin}
                            disabled={!isAdmin}
                          />
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {product && unit ? (
                            <span>
                              {formatNumber(
                                Math.floor(availableBaseQuantity / unit.factor)
                              )}{" "}
                              {unit.name} / {formatNumber(availableBaseQuantity)}{" "}
                              {product.baseUnitName}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums">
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
                const product = products.find((p) => p.id === row.productId);
                const unit = product?.units.find(
                  (u) => u.id === row.productUnitId
                );
                const availableBaseQuantity = getProductAvailability(
                  row.productId
                );
                const qtyNum = Number(row.quantity) || 0;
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
                          {"Available"}:{" "}
                          {product && unit
                            ? `${formatNumber(Math.floor(availableBaseQuantity / unit.factor))} ${unit.name}`
                            : "—"}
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
                          disabled={
                            !product?.units.length || Boolean(initialRequest)
                          }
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
                          htmlFor={`mobile-issue-qty-${index}`}
                        >
                          {"Quantity"}
                        </Label>
                        <Input
                          id={`mobile-issue-qty-${index}`}
                          type="number"
                          step="any"
                          min={0}
                          placeholder="0"
                          value={row.quantity}
                          onChange={(e) =>
                            handleQuantityChange(index, e.target.value)
                          }
                          onWheel={(e) => e.currentTarget.blur()}
                          readOnly={Boolean(initialRequest)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label
                          className="text-muted-foreground text-xs"
                          htmlFor={`mobile-issue-price-${index}`}
                        >
                          {"Unit Price"}
                        </Label>
                        <Input
                          id={`mobile-issue-price-${index}`}
                          type="number"
                          step="0.01"
                          min={0}
                          value={row.unitPrice}
                          onChange={(e) =>
                            handleUnitPriceChange(index, e.target.value)
                          }
                          onWheel={(e) => e.currentTarget.blur()}
                          readOnly={!isAdmin}
                          disabled={!isAdmin}
                        />
                      </div>
                    </div>
                    <div className="flex justify-between border-t pt-2 text-xs font-medium">
                      <span className="text-muted-foreground">
                        {"Total Amount"}
                      </span>
                      <span className="tabular-nums">{formatETB(lineTotal)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-muted/30 flex items-center justify-between rounded-lg border px-4 py-3">
              <span className="text-sm font-semibold">{"Total Amount"}</span>
              <span className="text-base font-bold tabular-nums">
                {formatETB(grandTotal)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="issue-notes">{"Notes"}</Label>
            <Input
              id="issue-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/inventory/issues"
              className={buttonVariants({
                variant: "outline",
                className: "w-full sm:w-auto",
              })}
            >
              {"Cancel"}
            </Link>
            {!initialRequest && (
              <Button
                type="button"
                variant="outline"
                disabled={
                  isPending ||
                  warehouses.length === 0 ||
                  salesReps.length === 0 ||
                  products.length === 0
                }
                onClick={() => submitIssue(true)}
                className="w-full sm:w-auto"
              >
                {isPending ? "Saving Draft..." : "Save Draft"}
              </Button>
            )}
            <Button
              type="submit"
              disabled={
                isPending ||
                warehouses.length === 0 ||
                salesReps.length === 0 ||
                products.length === 0
              }
              className="w-full sm:w-auto"
            >
              <PackagePlus className="mr-2 h-4 w-4" />
              {isPending ? "Creating Issue..." : "Create Issue"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
