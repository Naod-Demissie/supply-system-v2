"use client";
import Link from "next/link";
import { useCart } from "./CartProvider";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Package } from "lucide-react";
import { toast } from "sonner";

export interface StorefrontProductCardData {
  id: string;
  name: string;
  nameAm: string | null;
  slug: string;
  brandName: string | null;
  size: string | null;
  imageUrl: string | null;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFee: string | null;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    defaultPrice: string;
  }>;
}

export function ProductCard({ product }: { product: StorefrontProductCardData }) {
  const { addItem } = useCart();

  const defaultUnit = product.units[0];
  if (!defaultUnit) return null;

  const displayName = product.name;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      nameAm: product.nameAm,
      imageUrl: product.imageUrl,
      productUnitId: defaultUnit.id,
      unitName: defaultUnit.name,
      unitPrice: defaultUnit.defaultPrice,
      vatApplicable: product.vatApplicable,
      chargeDelivery: product.chargeDelivery,
      deliveryFeePerUnit: product.deliveryFee,
    });
    toast.success(
      `Added ${displayName} to cart`
    );
  };

  return (
    <Link
      href={`/shop/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-white p-3">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={displayName}
            className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground/40">
            <Package className="h-12 w-12" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5 space-y-2">
        <div className="space-y-1">
          {product.brandName && (
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {product.brandName}
            </p>
          )}
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug group-hover:text-primary">
            {displayName}
          </h3>
          {product.size && (
            <p className="text-xs text-muted-foreground">{product.size}</p>
          )}
        </div>

        <div className="flex items-end justify-between gap-2 pt-2 border-t">
          <div>
            <p className="text-sm font-bold text-primary">
              ETB {Number(defaultUnit.defaultPrice).toFixed(2)}
              <span className="text-xs font-normal text-muted-foreground">
                {" "}
                / {defaultUnit.name}
              </span>
            </p>
            {product.units.length > 1 && (
              <p className="text-[11px] text-muted-foreground">
                +{product.units.length - 1} more packaging
              </p>
            )}
          </div>
          <Button
            type="button"
            size="icon-sm"
            variant="default"
            aria-label={`Add ${displayName} to cart`}
            onClick={handleQuickAdd}
          >
            <ShoppingCart className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Link>
  );
}
