import Link from "next/link";

interface OrderItemCardProps {
  name: string;
  slug: string;
  imageUrl: string | null;
  quantity: number;
  confirmedQuantity?: number | null;
  unitName: string;
  unitPrice: string | number;
  lineTotal: string | number;
}

/**
 * Renders a single order line item with its product thumbnail, matching the CartDrawer card layout.
 */
export function OrderItemCard({
  name,
  slug,
  imageUrl,
  quantity,
  confirmedQuantity,
  unitName,
  unitPrice,
  lineTotal,
}: OrderItemCardProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border bg-card p-3">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={name}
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
          href={`/shop/${slug}`}
          className="block truncate text-sm font-medium hover:underline"
        >
          {name}
        </Link>
        <p className="text-xs text-muted-foreground">
          {quantity} × {unitName} @ ETB {Number(unitPrice).toFixed(2)}
          {confirmedQuantity !== undefined &&
            confirmedQuantity !== null &&
            confirmedQuantity !== quantity && (
              <span className="ml-2 text-amber-600">
                (Confirmed: {confirmedQuantity})
              </span>
            )}
        </p>
      </div>

      <span className="shrink-0 text-sm font-semibold">
        ETB {Number(lineTotal).toFixed(2)}
      </span>
    </div>
  );
}
