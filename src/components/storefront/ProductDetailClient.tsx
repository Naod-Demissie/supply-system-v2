"use client";

import { useState } from "react";
import { useCart } from "./CartProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Minus, Package, Plus, ShoppingCart, Truck } from "lucide-react";
import { toast } from "sonner";
import { StorageConditionType } from "@/features/products/product-types";

export interface ProductDetailData {
  id: string;
  name: string;
  nameAm: string | null;
  slug: string;
  brandName: string | null;
  sku: string | null;
  description: string | null;
  descriptionAm: string | null;
  imageUrl: string | null;
  size: string | null;
  variant: string | null;
  manufacturer: string | null;
  countryOfOrigin: string | null;
  baseUnitName: string;
  storageCondition: StorageConditionType;
  storageNotes: string | null;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFee: string | null;
  images: Array<{ id: string; url: string }>;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    isBase: boolean;
    defaultPrice: string;
  }>;
}

export function ProductDetailClient({ product }: { product: ProductDetailData }) {
  const { addItem } = useCart();

  const gallery =
    product.images.length > 0
      ? product.images.map((i) => i.url)
      : product.imageUrl
        ? [product.imageUrl]
        : [];

  const [activeImage, setActiveImage] = useState(gallery[0] || "");
  const [selectedUnitId, setSelectedUnitId] = useState(product.units[0]?.id || "");
  const [quantityInput, setQuantityInput] = useState("1");
  const parsedQuantity = Math.max(1, parseInt(quantityInput, 10) || 1);

  const selectedUnit =
    product.units.find((u) => u.id === selectedUnitId) || product.units[0];
  const displayName = product.name;
  const displayDesc =
    product.description;

  const handleAddToCart = () => {
    if (!selectedUnit) return;
    setQuantityInput(String(parsedQuantity));
    addItem(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        nameAm: product.nameAm,
        imageUrl: gallery[0] || product.imageUrl,
        productUnitId: selectedUnit.id,
        unitName: selectedUnit.name,
        unitPrice: selectedUnit.defaultPrice,
        vatApplicable: product.vatApplicable,
        chargeDelivery: product.chargeDelivery,
        deliveryFeePerUnit: product.deliveryFee,
      },
      parsedQuantity,
      true
    );
    toast.success(
      `Added ${parsedQuantity} × ${selectedUnit.name} of ${displayName} to cart`
    );
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      {/* Gallery */}
      <div className="space-y-3">
        <div className="aspect-square overflow-hidden rounded-2xl border bg-muted/30">
          {activeImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeImage}
              alt={displayName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground/30">
              <Package className="h-20 w-20" />
            </div>
          )}
        </div>
        {gallery.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {gallery.map((url, idx) => (
              <button
                key={`${url.slice(0, 24)}-${idx}`}
                type="button"
                onClick={() => setActiveImage(url)}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                  activeImage === url ? "border-primary" : "border-transparent"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Info & Actions */}
      <div className="space-y-5">
        <div className="space-y-2">
          {product.brandName && (
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {product.brandName}
            </p>
          )}
          <h1 className="text-2xl font-bold sm:text-3xl">{displayName}</h1>
          <div className="flex flex-wrap gap-2 pt-1">
            {product.size && <Badge variant="secondary">{product.size}</Badge>}
            {product.variant && <Badge variant="outline">{product.variant}</Badge>}
          </div>
        </div>

        {selectedUnit && (
          <div className="rounded-xl border bg-card p-4 space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-2xl font-bold text-primary">
                ETB {Number(selectedUnit.defaultPrice).toFixed(2)}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {selectedUnit.name}
                </span>
              </p>
              {parsedQuantity > 1 && (
                <p className="text-sm font-semibold text-foreground">
                  Total ({parsedQuantity} × {selectedUnit.name}):{" "}
                  <span className="font-mono text-primary">
                    ETB {(Number(selectedUnit.defaultPrice) * parsedQuantity).toFixed(2)}
                  </span>
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Contains {selectedUnit.factor} {product.baseUnitName}
              {selectedUnit.factor > 1 ? "s" : ""}
              {product.vatApplicable ? " • VAT applicable" : " • VAT exempt"}
            </p>
          </div>
        )}

        {product.chargeDelivery && product.deliveryFee && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
            <Truck className="h-4 w-4 shrink-0" />
            <span>
              Delivery fee: ETB {Number(product.deliveryFee).toFixed(2)} per unit
            </span>
          </div>
        )}

        {/* Packaging / Unit Selector */}
        {product.units.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Select Packaging
            </p>
            <div className="flex flex-wrap gap-2">
              {product.units.map((u) => (
                <Button
                  key={u.id}
                  type="button"
                  size="sm"
                  variant={selectedUnit?.id === u.id ? "default" : "outline"}
                  onClick={() => setSelectedUnitId(u.id)}
                >
                  {u.name} — ETB {Number(u.defaultPrice).toFixed(2)}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Quantity + Add to Cart */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <div className="flex items-center rounded-full border bg-card overflow-hidden">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() =>
                setQuantityInput(String(Math.max(1, parsedQuantity - 1)))
              }
            >
              <Minus className="h-4 w-4" />
            </Button>
            <input
              type="text"
              inputMode="numeric"
              aria-label="Quantity"
              value={quantityInput}
              onChange={(e) => {
                const raw = e.target.value;
                if (/^\d*$/.test(raw)) {
                  setQuantityInput(raw);
                }
              }}
              onBlur={() => setQuantityInput(String(parsedQuantity))}
              className="w-14 bg-transparent text-center text-sm font-semibold focus:outline-none"
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setQuantityInput(String(parsedQuantity + 1))}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <Button
            type="button"
            size="lg"
            className="flex-1 gap-2 min-w-[180px]"
            onClick={handleAddToCart}
            disabled={!selectedUnit}
          >
            <ShoppingCart className="h-4 w-4" />
            {selectedUnit
              ? `Add to Cart — ETB ${(Number(selectedUnit.defaultPrice) * parsedQuantity).toFixed(2)}`
              : "Add to Cart"}
          </Button>
        </div>

        {/* Description & Specs */}
        {displayDesc && (
          <div className="space-y-1.5 border-t pt-4">
            <h2 className="text-sm font-semibold">Description</h2>
            <p className="whitespace-pre-line text-sm text-muted-foreground">
              {displayDesc}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 border-t pt-4 text-xs">
          {product.manufacturer && (
            <div>
              <span className="text-muted-foreground block">Manufacturer</span>
              <span className="font-medium">{product.manufacturer}</span>
            </div>
          )}
          {product.countryOfOrigin && (
            <div>
              <span className="text-muted-foreground block">Country of Origin</span>
              <span className="font-medium">{product.countryOfOrigin}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
