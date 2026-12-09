"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ChevronUp, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface StorefrontCategoryItem {
  id: string;
  name: string;
  nameAm: string | null;
  slug: string;
  parentId: string | null;
  _count: {
    products: number;
  };
}

interface ShopFiltersProps {
  categories: StorefrontCategoryItem[];
  selectedCategories: string[];
  minPrice?: string;
  maxPrice?: string;
  q?: string;
  sort?: string;
}

function buildShopUrl(params: {
  q?: string;
  categories?: string[];
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
}) {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.categories && params.categories.length > 0) {
    sp.set("category", params.categories.join(","));
  }
  if (params.minPrice?.trim()) sp.set("minPrice", params.minPrice.trim());
  if (params.maxPrice?.trim()) sp.set("maxPrice", params.maxPrice.trim());
  if (params.sort && params.sort !== "best_match") sp.set("sort", params.sort);
  const qs = sp.toString();
  return qs ? `/shop?${qs}` : "/shop";
}

function FilterSections({
  categories,
  selectedCategories,
  minPrice = "",
  maxPrice = "",
  q,
  sort,
  onNavigate,
}: ShopFiltersProps & { onNavigate?: () => void }) {
  const router = useRouter();

  const [catOpen, setCatOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [minVal, setMinVal] = useState(minPrice);
  const [maxVal, setMaxVal] = useState(maxPrice);

  const topCategories = categories.filter((c) => !c.parentId);
  const childrenByParent = new Map<string, StorefrontCategoryItem[]>();
  categories.forEach((c) => {
    if (c.parentId) {
      const list = childrenByParent.get(c.parentId) || [];
      list.push(c);
      childrenByParent.set(c.parentId, list);
    }
  });
  // Include any orphan categories whose parentId isn't in active categories
  const topIds = new Set(topCategories.map((c) => c.id));
  const orphanCategories = categories.filter(
    (c) => c.parentId && !topIds.has(c.parentId)
  );
  const rootList = [...topCategories, ...orphanCategories];

  const toggleCategory = (slug: string) => {
    const exists = selectedCategories.includes(slug);
    const next = exists
      ? selectedCategories.filter((s) => s !== slug)
      : [...selectedCategories, slug];
    router.push(
      buildShopUrl({
        q,
        categories: next,
        minPrice,
        maxPrice,
        sort,
      })
    );
    onNavigate?.();
  };

  const clearCategories = () => {
    router.push(
      buildShopUrl({
        q,
        categories: [],
        minPrice,
        maxPrice,
        sort,
      })
    );
    onNavigate?.();
  };

  const handlePriceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      buildShopUrl({
        q,
        categories: selectedCategories,
        minPrice: minVal,
        maxPrice: maxVal,
        sort,
      })
    );
    onNavigate?.();
  };

  const clearPrice = () => {
    setMinVal("");
    setMaxVal("");
    router.push(
      buildShopUrl({
        q,
        categories: selectedCategories,
        minPrice: "",
        maxPrice: "",
        sort,
      })
    );
    onNavigate?.();
  };

  const renderCategoryRow = (cat: StorefrontCategoryItem, indented = false) => {
    const checked = selectedCategories.includes(cat.slug);
    const label = cat.name;
    const inputId = `filter-cat-${cat.slug}`;

    return (
      <div
        key={cat.id}
        className={cn(
          "flex items-center justify-between gap-2 py-1.5",
          indented && "pl-5"
        )}
      >
        <label
          htmlFor={inputId}
          className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm leading-snug text-foreground/90 hover:text-foreground select-none"
        >
          <Checkbox
            id={inputId}
            checked={checked}
            onCheckedChange={() => toggleCategory(cat.slug)}
          />
          <span className={cn("truncate", checked && "font-medium text-foreground")}>
            {label}
          </span>
        </label>
        <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
          ({cat._count.products})
        </span>
      </div>
    );
  };

  return (
    <div className="divide-y divide-border">
      {/* Categories Section */}
      <div className="pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCatOpen((v) => !v)}
            className="flex flex-1 items-center justify-between py-1 text-left text-sm font-bold text-foreground"
            aria-expanded={catOpen}
          >
            <span>{"Categories"}</span>
            {catOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {selectedCategories.length > 0 && (
            <button
              type="button"
              onClick={clearCategories}
              className="ml-2 text-[11px] font-medium text-primary hover:underline"
            >
              {"Clear"}
            </button>
          )}
        </div>

        {catOpen && (
          <div className="mt-2 max-h-[340px] space-y-0.5 overflow-y-auto pr-1">
            {rootList.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">
                {"No categories"}
              </p>
            ) : (
              rootList.map((cat) => {
                const children = childrenByParent.get(cat.id) || [];
                return (
                  <div key={cat.id}>
                    {renderCategoryRow(cat, false)}
                    {children.map((child) => renderCategoryRow(child, true))}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Price Section */}
      <div className="pt-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPriceOpen((v) => !v)}
            className="flex flex-1 items-center justify-between py-1 text-left text-sm font-bold text-foreground"
            aria-expanded={priceOpen}
          >
            <span>{"Price"}</span>
            {priceOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {(minPrice || maxPrice) && (
            <button
              type="button"
              onClick={clearPrice}
              className="ml-2 text-[11px] font-medium text-primary hover:underline"
            >
              {"Clear"}
            </button>
          )}
        </div>

        {priceOpen && (
          <form onSubmit={handlePriceSubmit} className="mt-3 space-y-2.5">
            <div className="flex items-center gap-1.5">
              <div className="flex h-9 flex-1 min-w-0 items-center rounded-md border bg-background px-2 text-xs focus-within:ring-1 focus-within:ring-ring">
                <span className="mr-1 text-[11px] font-medium text-muted-foreground select-none">
                  ETB
                </span>
                <input
                  name="minPrice"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder={"Min."}
                  value={minVal}
                  onChange={(e) => setMinVal(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground/70"
                />
              </div>

              <span className="text-muted-foreground text-xs shrink-0">-</span>

              <div className="flex h-9 flex-1 min-w-0 items-center rounded-md border bg-background px-2 text-xs focus-within:ring-1 focus-within:ring-ring">
                <span className="mr-1 text-[11px] font-medium text-muted-foreground select-none">
                  ETB
                </span>
                <input
                  name="maxPrice"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  placeholder={"Max."}
                  value={maxVal}
                  onChange={(e) => setMaxVal(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground/70"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="default"
              className="w-full rounded-full text-xs font-semibold"
            >
              {"OK"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ShopFiltersSidebar(props: ShopFiltersProps) {
  const priceKey = `${props.minPrice ?? ""}-${props.maxPrice ?? ""}`;
  return (
    <aside className="hidden md:block w-[240px] lg:w-[252px] shrink-0">
      <div className="sticky top-20 rounded-xl border bg-card p-4">
        <FilterSections key={priceKey} {...props} />
      </div>
    </aside>
  );
}

export function ShopMobileFiltersTrigger(props: ShopFiltersProps) {
  const [open, setOpen] = useState(false);

  const activeCount =
    props.selectedCategories.length +
    (props.minPrice ? 1 : 0) +
    (props.maxPrice ? 1 : 0);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="md:hidden gap-1.5 text-xs h-8"
          />
        }
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span>{"Filters"}</span>
        {activeCount > 0 && (
          <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {activeCount}
          </span>
        )}
      </SheetTrigger>
      <SheetContent side="left" className="w-[88vw] max-w-[380px] sm:w-[380px] p-5 overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <SheetTitle className="flex items-center gap-2 text-base">
            <SlidersHorizontal className="h-4 w-4" />
            {"Filters"}
          </SheetTitle>
        </SheetHeader>
        <div className="pt-4">
          <FilterSections
            key={`${props.minPrice ?? ""}-${props.maxPrice ?? ""}`}
            {...props}
            onNavigate={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function ActiveFilterPills({
  categories,
  selectedCategories,
  minPrice,
  maxPrice,
  q,
  sort,
}: ShopFiltersProps) {
  const router = useRouter();

  const hasFilters =
    selectedCategories.length > 0 || Boolean(minPrice) || Boolean(maxPrice) || Boolean(q);

  if (!hasFilters) return null;

  const categoryMap = new Map(categories.map((c) => [c.slug, c]));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {q && (
        <button
          type="button"
          onClick={() =>
            router.push(
              buildShopUrl({
                q: "",
                categories: selectedCategories,
                minPrice,
                maxPrice,
                sort,
              })
            )
          }
          className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-0.5 text-xs text-foreground hover:bg-muted"
        >
          <span>&ldquo;{q}&rdquo;</span>
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
      {selectedCategories.map((slug) => {
        const cat = categoryMap.get(slug);
        const label = cat
          ? cat.name
          : slug;
        return (
          <button
            key={slug}
            type="button"
            onClick={() =>
              router.push(
                buildShopUrl({
                  q,
                  categories: selectedCategories.filter((s) => s !== slug),
                  minPrice,
                  maxPrice,
                  sort,
                })
              )
            }
            className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-0.5 text-xs text-foreground hover:bg-muted"
          >
            <span>{label}</span>
            <X className="h-3 w-3 text-muted-foreground" />
          </button>
        );
      })}
      {(minPrice || maxPrice) && (
        <button
          type="button"
          onClick={() =>
            router.push(
              buildShopUrl({
                q,
                categories: selectedCategories,
                minPrice: "",
                maxPrice: "",
                sort,
              })
            )
          }
          className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-0.5 text-xs text-foreground hover:bg-muted"
        >
          <span>
            ETB {minPrice || "0"} - {maxPrice || "∞"}
          </span>
          <X className="h-3 w-3 text-muted-foreground" />
        </button>
      )}
      <button
        type="button"
        onClick={() => router.push(buildShopUrl({ sort }))}
        className="text-xs font-medium text-primary hover:underline px-1"
      >
        {"Clear all"}
      </button>
    </div>
  );
}
