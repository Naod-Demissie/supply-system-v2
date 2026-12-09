"use client";
import Link from "next/link";
import type { ShopSortOption } from "@/features/storefront/queries";
import { cn } from "@/lib/utils";

interface ShopSortBarProps {
  currentSort: ShopSortOption;
  q?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
}

export function ShopSortBar({
  currentSort,
  q,
  category,
  minPrice,
  maxPrice,
}: ShopSortBarProps) {
  const normalizedSort: ShopSortOption =
    currentSort === "name" ? "best_match" : currentSort;

  const isPriceAsc = normalizedSort === "price_asc";
  const isPriceDesc = normalizedSort === "price_desc";
  const isPriceActive = isPriceAsc || isPriceDesc;
  const nextPriceSort = isPriceAsc ? "price_desc" : "price_asc";

  const buildSortHref = (sortValue: ShopSortOption) => {
    const sp = new URLSearchParams();
    if (q?.trim()) sp.set("q", q.trim());
    if (category) sp.set("category", category);
    if (minPrice?.trim()) sp.set("minPrice", minPrice.trim());
    if (maxPrice?.trim()) sp.set("maxPrice", maxPrice.trim());
    if (sortValue !== "best_match") sp.set("sort", sortValue);
    const qs = sp.toString();
    return qs ? `/shop?${qs}` : "/shop";
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground font-medium">
        {"Sort by:"}
      </span>

      <div className="inline-flex items-center rounded-full border bg-card divide-x divide-border overflow-hidden">
        <Link
          href={buildSortHref("best_match")}
          className={cn(
            "px-3 py-1.5 transition-colors hover:bg-muted/60",
            normalizedSort === "best_match"
              ? "font-semibold text-foreground bg-muted/70"
              : "text-muted-foreground"
          )}
        >
          {"Best Match"}
        </Link>

        <Link
          href={buildSortHref("orders")}
          className={cn(
            "px-3 py-1.5 transition-colors hover:bg-muted/60",
            normalizedSort === "orders"
              ? "font-semibold text-foreground bg-muted/70"
              : "text-muted-foreground"
          )}
        >
          {"Orders"}
        </Link>

        <Link
          href={buildSortHref("newest")}
          className={cn(
            "px-3 py-1.5 transition-colors hover:bg-muted/60",
            normalizedSort === "newest"
              ? "font-semibold text-foreground bg-muted/70"
              : "text-muted-foreground"
          )}
        >
          {"Newest"}
        </Link>

        <Link
          href={buildSortHref(nextPriceSort)}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors hover:bg-muted/60",
            isPriceActive
              ? "font-semibold text-foreground bg-muted/70"
              : "text-muted-foreground"
          )}
          title={
            isPriceAsc
              ? "Price: Low to High (click for High to Low)"
              : "Price: High to Low (click for Low to High)"
          }
        >
          <span>{"Price"}</span>
          <span className="inline-flex items-center gap-0.5" aria-hidden="true">
            <svg
              width="8"
              height="14"
              viewBox="0 0 8 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5.20011 1.99008C5.64911 1.50708 6.44511 1.79758 6.49761 2.43308L6.50011 2.50008L6.50011 13.5001C6.49991 13.9001 6.18575 14.2296 5.78616 14.2488C5.38656 14.2681 5.04222 13.9703 5.00361 13.5721L5.00011 13.5001L5.00011 4.40958L3.05011 6.51058C2.7884 6.7926 2.35573 6.83083 2.04861 6.59908L1.98961 6.54958C1.70789 6.28793 1.66967 5.85561 1.90111 5.54858L1.95061 5.48958L5.20011 1.99008Z"
                className={isPriceAsc ? "fill-primary" : "fill-muted-foreground/60"}
              />
            </svg>
            <svg
              width="8"
              height="14"
              viewBox="0 0 8 16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M2.78 14.0289C2.324 14.4849 1.555 14.1889 1.503 13.5664L1.5 13.4984L1.5 2.49842C1.5002 2.09836 1.81436 1.76889 2.21396 1.74966C2.61355 1.73043 2.9579 2.02823 2.9965 2.42642L3 2.49842L3 11.6884L4.97 9.71842C5.24173 9.44645 5.67511 9.42399 5.9735 9.66642L6.0305 9.71792C6.30262 9.98985 6.32487 10.4236 6.082 10.7219L6.0305 10.7789L2.78 14.0289Z"
                className={isPriceDesc ? "fill-primary" : "fill-muted-foreground/60"}
              />
            </svg>
          </span>
        </Link>
      </div>
    </div>
  );
}
