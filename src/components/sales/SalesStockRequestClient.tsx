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
import { createStockRequestAction } from "@/features/field-workflow/actions";
import { formatETB } from "@/lib/money";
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

interface RequestRowState {
  productId: string;
  productUnitId: string;
  quantity: string;
  unitPrice: string;
}

export function SalesStockRequestClient({
  products,
}: {
  products: ProductOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<RequestRowState[]>(() =>
    products.map((product) => {
      const defaultUnit = product.units[0];
      return {
        productId: product.id,
        productUnitId: defaultUnit?.id ?? "",
        quantity: "0",
        unitPrice: String(defaultUnit?.defaultPrice ?? 0),
      };
    })
  );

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

  const grandTotal = rows.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.unitPrice) || 0;
    return sum + (qty > 0 ? qty * price : 0);
  }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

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
        toast.error("Please select a unit for each requested product.");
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
        const result = await createStockRequestAction({
          notes: notes.trim() || undefined,
          items: selectedItems,
        });
        if (result?.data?.success) {
          toast.success("Stock request submitted");
          router.push("/inventory/issues");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Please check the requested products and quantities.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not submit the stock request."
        );
      }
    });
  };

  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {products.length === 0 && (
            <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm">
              {"No active products are available."}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <h2 className="font-semibold">{"Products"}</h2>
              <p className="text-muted-foreground text-xs">
                {
                  "Enter quantities for the products you need (leave 0 for items not requested)."
                }
              </p>
            </div>

            <div className="hidden overflow-x-auto rounded-lg border md:block">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">{"Product"}</th>
                    <th className="px-4 py-3">{"Unit"}</th>
                    <th className="px-4 py-3">{"Quantity"}</th>
                    <th className="px-4 py-3">{"Unit Price (ETB)"}</th>
                    <th className="px-4 py-3 text-right">{"Total Amount"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((row, index) => {
                    const product = products.find((p) => p.id === row.productId);
                    const unit = product?.units.find(
                      (u) => u.id === row.productUnitId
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
                            disabled={!product?.units.length}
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
                            id={`request-quantity-${index}`}
                            type="number"
                            step="any"
                            min={0}
                            placeholder="0"
                            value={row.quantity}
                            onChange={(e) =>
                              handleQuantityChange(index, e.target.value)
                            }
                            className="w-24"
                          />
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {formatETB(unitPriceNum)}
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
                          {formatETB(unitPriceNum)}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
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
                          htmlFor={`mobile-request-qty-${index}`}
                        >
                          {"Quantity"}
                        </Label>
                        <Input
                          id={`mobile-request-qty-${index}`}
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
            <Label htmlFor="request-notes">{"Notes"}</Label>
            <Input
              id="request-notes"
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
            <Button
              type="submit"
              disabled={isPending || products.length === 0}
              className="w-full sm:w-auto"
            >
              <PackagePlus className="mr-2 h-4 w-4" />
              {isPending ? "Submitting Request..." : "Submit Request"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
