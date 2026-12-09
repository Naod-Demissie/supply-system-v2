import Link from "next/link";
import {
  getPublishedCategories,
  getPublishedProducts,
  type ShopSortOption,
} from "@/features/storefront/queries";
import { ProductCard } from "@/components/storefront/ProductCard";
import {
  ActiveFilterPills,
  ShopFiltersSidebar,
  ShopMobileFiltersTrigger,
} from "@/components/storefront/ShopFiltersSidebar";
import { ShopSortBar } from "@/components/storefront/ShopSortBar";
import { Button } from "@/components/ui/button";
import { serializeForClient } from "@/lib/serialize";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shop",
};

const VALID_SORTS = new Set<ShopSortOption>([
  "best_match",
  "orders",
  "newest",
  "price_asc",
  "price_desc",
  "name",
]);

export default async function ShopPage({ searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    minPrice?: string;
    maxPrice?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page || 1) || 1);
  const sort: ShopSortOption =
    sp.sort && VALID_SORTS.has(sp.sort as ShopSortOption)
      ? (sp.sort as ShopSortOption)
      : "best_match";

  const selectedCategories = sp.category
    ? sp.category
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const minPriceNum =
    sp.minPrice && sp.minPrice.trim() !== "" ? Number(sp.minPrice) : undefined;
  const maxPriceNum =
    sp.maxPrice && sp.maxPrice.trim() !== "" ? Number(sp.maxPrice) : undefined;

  const [categories, result] = await Promise.all([
    getPublishedCategories(),
    getPublishedProducts({
      q: sp.q,
      categorySlug: sp.category,
      minPrice: minPriceNum,
      maxPrice: maxPriceNum,
      sort,
      page,
      pageSize: 12,
    }),
  ]);

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = {
      q: sp.q,
      category: sp.category,
      minPrice: sp.minPrice,
      maxPrice: sp.maxPrice,
      sort: sp.sort,
      page: undefined as string | undefined,
      ...overrides,
    };
    Object.entries(merged).forEach(([k, v]) => {
      if (v) p.set(k, v);
    });
    const qs = p.toString();
    return qs ? `/shop?${qs}` : "/shop";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        {/* Left Sidebar Filters (Categories & Price) */}
        <ShopFiltersSidebar
          categories={categories}
          selectedCategories={selectedCategories}
          minPrice={sp.minPrice}
          maxPrice={sp.maxPrice}
          q={sp.q}
          sort={sort}
        />

        {/* Right Content Area */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Top Sort & Header Bar */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-lg font-bold leading-tight">
                  {"Shop Catalog"}
                </h1>
                <p className="text-xs text-muted-foreground">
                  {result.total}{" "}
                  {"products found"}
                </p>
              </div>

              <ShopMobileFiltersTrigger
                categories={categories}
                selectedCategories={selectedCategories}
                minPrice={sp.minPrice}
                maxPrice={sp.maxPrice}
                q={sp.q}
                sort={sort}
              />
            </div>

            <ShopSortBar
              currentSort={sort}
              q={sp.q}
              category={sp.category}
              minPrice={sp.minPrice}
              maxPrice={sp.maxPrice}
            />
          </div>

          {/* Active Filter Pills */}
          <ActiveFilterPills
            categories={categories}
            selectedCategories={selectedCategories}
            minPrice={sp.minPrice}
            maxPrice={sp.maxPrice}
            q={sp.q}
            sort={sort}
          />

          {/* Product Grid */}
          {result.items.length === 0 ? (
            <TableEmptyState
              title={
                "No products matched your search or filter."
              }
              className="rounded-xl border bg-card p-12"
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {result.items.map((p) => (
                <ProductCard
                  key={p.id}
                  product={{
                    ...serializeForClient(p),
                    deliveryFee: p.deliveryFee ? p.deliveryFee.toFixed(2) : null,
                    units: p.units.map((u) => ({
                      ...u,
                      defaultPrice: u.defaultPrice.toFixed(2),
                    })),
                  }}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {result.total > 0 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t pt-5 sm:flex-row">
              <p className="text-xs text-muted-foreground">
                {`Page ${page} of ${result.totalPages} (${result.total} products)`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {page > 1 ? (
                  <Link href={buildHref({ page: String(page - 1) })}>
                    <Button variant="outline" size="sm">
                      {"Previous"}
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    {"Previous"}
                  </Button>
                )}

                {Array.from({ length: result.totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === result.totalPages ||
                      Math.abs(p - page) <= 1
                  )
                  .reduce<Array<number | "ellipsis">>((acc, p, idx, arr) => {
                    if (idx > 0 && p - arr[idx - 1] > 1) {
                      acc.push("ellipsis");
                    }
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((entry, idx) =>
                    entry === "ellipsis" ? (
                      <span
                        key={`ellipsis-${idx}`}
                        className="px-1.5 text-xs text-muted-foreground"
                      >
                        …
                      </span>
                    ) : (
                      <Link key={entry} href={buildHref({ page: String(entry) })}>
                        <Button
                          variant={entry === page ? "default" : "outline"}
                          size="icon-sm"
                          aria-current={entry === page ? "page" : undefined}
                        >
                          {entry}
                        </Button>
                      </Link>
                    )
                  )}

                {page < result.totalPages ? (
                  <Link href={buildHref({ page: String(page + 1) })}>
                    <Button variant="outline" size="sm">
                      {"Next"}
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" size="sm" disabled>
                    {"Next"}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
