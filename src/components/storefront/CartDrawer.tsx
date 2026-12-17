"use client";
import { useState } from "react";
import Link from "next/link";
import { useCart } from "./CartProvider";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";

export function CartDrawer() {
  const { items, isOpen, setIsOpen, updateQuantity, removeItem, totals, itemCount } =
    useCart();
  const [draftQuantities, setDraftQuantities] = useState<Record<string, string>>({});

  const commitQuantity = (productUnitId: string, fallback: number) => {
    const raw = draftQuantities[productUnitId];
    if (raw === undefined) return;
    const parsed = parseInt(raw, 10);
    const nextQty = Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
    updateQuantity(productUnitId, nextQty);
    setDraftQuantities((prev) => {
      const next = { ...prev };
      delete next[productUnitId];
      return next;
    });
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            <span>
              {"Shopping Cart"} ({itemCount})
            </span>
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-4 text-center px-4">
              <ShoppingBag className="h-12 w-12 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">
                {"Your cart is empty."}
              </p>
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                {"Continue shopping"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const displayName =
                  item.name;
                const lineGoods = (Number(item.unitPrice) * item.quantity).toFixed(2);
                return (
                  <div
                    key={item.productUnitId}
                    className="flex gap-3 rounded-lg border bg-card p-3"
                  >
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                          No img
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={`/shop/${item.slug}`}
                        onClick={() => setIsOpen(false)}
                        className="block truncate text-sm font-medium hover:underline"
                      >
                        {displayName}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        ETB {Number(item.unitPrice).toFixed(2)} / {item.unitName}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1 rounded-full border overflow-hidden">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              updateQuantity(item.productUnitId, item.quantity - 1)
                            }
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Quantity"
                            value={draftQuantities[item.productUnitId] ?? String(item.quantity)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              if (/^\d*$/.test(raw)) {
                                setDraftQuantities((prev) => ({
                                  ...prev,
                                  [item.productUnitId]: raw,
                                }));
                                const parsed = parseInt(raw, 10);
                                if (Number.isFinite(parsed) && parsed >= 1) {
                                  updateQuantity(item.productUnitId, parsed);
                                }
                              }
                            }}
                            onBlur={() => commitQuantity(item.productUnitId, item.quantity)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                            }}
                            className="w-10 bg-transparent text-center text-xs font-medium focus:outline-none"
                          />
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            onClick={() =>
                              updateQuantity(item.productUnitId, item.quantity + 1)
                            }
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">
                            ETB {lineGoods}
                          </span>
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => removeItem(item.productUnitId)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <SheetFooter className="border-t pt-4 flex-col gap-3 sm:flex-col">
            <div className="w-full space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>{"Subtotal"}</span>
                <span>ETB {totals.subtotal}</span>
              </div>
              {Number(totals.deliveryFee) > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>{"Delivery Fee"}</span>
                  <span>ETB {totals.deliveryFee}</span>
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>{"VAT"}</span>
                <span>ETB {totals.vatAmount}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>{"Grand Total"}</span>
                <span>ETB {totals.total}</span>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setIsOpen(false)}>
                {"Continue"}
              </Button>
              <Link href="/checkout" onClick={() => setIsOpen(false)} className="w-full">
                <Button className="w-full">
                  {"Checkout"}
                </Button>
              </Link>
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
