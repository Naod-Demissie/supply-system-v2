"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { formatETB } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/EmptyState";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";
import { Combobox } from "@/components/ui/combobox";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import Link from "next/link";
import {
  Plus,
  Eye,
  Pencil,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Package,
} from "lucide-react";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { StorageConditionType } from "@/features/products/product-types";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
  parent?: { id: string; name: string } | null;
}

interface Unit {
  id: string;
  name: string;
  factor: number;
  barcode: string | null;
  isBase: boolean;
  defaultPrice: unknown;
  branchPrices?: { price: unknown }[];
}

interface ProductImage {
  id: string;
  url: string;
  altText?: string | null;
}

interface Product {
  id: string;
  name: string;
  sku?: string | null;
  brandName: string | null;
  size?: string | null;
  storageCondition?: StorageConditionType | null;
  baseUnitName: string;
  isActive: boolean;
  category?: { id: string; name: string } | null;
  images?: ProductImage[];
  units: Unit[];
}

interface CatalogListViewProps {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  categories: Category[];
  canCreateProduct: boolean;
}

export function CatalogListView({
  products,
  total,
  page,
  pageSize,
  categories,
  canCreateProduct,
}: CatalogListViewProps) {
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount = [selectedCategory].filter(Boolean).length;

  const categoryOptions = categories.map((category) => ({
    value: category.id,
    label: category.name,
    group: category.parent?.name || undefined,
  }));

  const applyFilters = (overrides: Record<string, string | null> = {}) => {
    const params = new URLSearchParams(searchParams.toString());

    const values = {
      search: search.trim() || null,
      category: selectedCategory || null,
      page: "1",
      ...overrides,
    };

    Object.entries(values).forEach(([key, val]) => {
      if (val === null || val === "") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });

    startTransition(() => {
      router.push(`/products?${params.toString()}`);
    });
  };

  const handleReset = () => {
    setSearch("");
    setSelectedCategory("");
    startTransition(() => {
      router.push("/products");
    });
  };

  const handlePageChange = (nextPage: number) => {
    applyFilters({ page: String(nextPage) });
  };

  const handlePageSizeChange = (nextPageSize: number) => {
    applyFilters({ page: "1", pageSize: String(nextPageSize) });
  };

  const viewSwitcher = (
    <div
      role="group"
      aria-label="View mode"
      className="hidden md:inline-flex items-center rounded-full border bg-card p-0.5 shadow-2xs w-fit overflow-hidden"
    >
      <Button
        type="button"
        variant={viewMode === "table" ? "default" : "ghost"}
        size="sm"
        onClick={() => setViewMode("table")}
        aria-label="Table view"
        aria-pressed={viewMode === "table"}
        title="Table view"
        className={cn(
          "h-7 rounded-l-full rounded-r-none px-3",
          viewMode === "table" && "shadow-2xs"
        )}
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant={viewMode === "card" ? "default" : "ghost"}
        size="sm"
        onClick={() => setViewMode("card")}
        aria-label="Card view"
        aria-pressed={viewMode === "card"}
        title="Card view"
        className={cn(
          "h-7 rounded-r-full rounded-l-none px-3",
          viewMode === "card" && "shadow-2xs"
        )}
      >
        <LayoutGrid className="h-4 w-4" />
      </Button>
    </div>
  );

  return (
    <div className="w-full space-y-6">
      <div className="flex w-full flex-col items-stretch gap-2 sm:flex-row sm:justify-end [&>a]:w-full sm:[&>a]:w-auto [&_button]:w-full sm:[&_button]:w-auto">
        {canCreateProduct && (
          <Link href="/products/new">
            <Button size="sm" className="gap-2">
              <Plus className="h-4 w-4" />
              {"Add Product"}
            </Button>
          </Link>
        )}
      </div>

      <TableFilterToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          applyFilters({ search: value.trim() || null });
        }}
        searchPlaceholder={"Search..."}
        isFiltered={Boolean(search.trim() || selectedCategory)}
        resetLabel={"Clear filters"}
        onReset={handleReset}
        isLoading={isPending}
        actionComponent={viewSwitcher}
      >

        {/* Mobile Filters Sheet Trigger */}
        <div className="md:hidden w-full">
          <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
            <SheetTrigger
              render={
                <Button type="button" variant="outline" size="sm" className="w-full gap-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  <span>{"Filter"}</span>
                  {activeFilterCount > 0 && (
                    <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
                      {activeFilterCount}
                    </Badge>
                  )}
                </Button>
              }
            />
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
              <SheetHeader>
                <SheetTitle>{"Filter"}</SheetTitle>
              </SheetHeader>
              <div className="space-y-4 p-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium">{"Categories"}</div>
                  <Combobox
                    options={categoryOptions}
                    value={selectedCategory}
                    onChange={(val) => setSelectedCategory(val)}
                    placeholder={"All Categories"}
                    searchPlaceholder={"Search categories..."}
                    clearable
                  />
                </div>
              </div>
              <SheetFooter className="flex-row gap-2 border-t p-4">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    handleReset();
                    setMobileFiltersOpen(false);
                  }}
                >
                  {"Clear filters"}
                </Button>
                <Button
                  type="button"
                  className="flex-1"
                  onClick={() => {
                    applyFilters();
                    setMobileFiltersOpen(false);
                  }}
                >
                  {"Filter"}
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>

        {/* Desktop Inline Filters */}
        <div className="hidden md:flex flex-wrap items-center gap-2">
          <div className="w-52">
            <Combobox
              options={categoryOptions}
              value={selectedCategory}
              onChange={(val) => {
                setSelectedCategory(val);
                applyFilters({ category: val || null });
              }}
              placeholder={"All Categories"}
              searchPlaceholder={"Search categories..."}
              emptyText={"No results match your search"}
              clearable
              className="h-8 text-xs"
            />
          </div>
        </div>
      </TableFilterToolbar>

      {/* Products Count and Results */}
      {products.length === 0 ? (
        Boolean(search.trim() || selectedCategory) ? (
          <EmptyState
            title={"No data available"}
            description={"Try adjusting your search criteria or clear the filters to view all products."}
            action={
              <Button size="sm" variant="outline" onClick={handleReset}>
                {"Clear filters"}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={"No data available"}
            description={"Add your first product to the catalog to get started."}
            action={
              canCreateProduct ? (
                <Link href="/products/new">
                  <Button size="sm" className="gap-2">
                    <Plus className="h-4 w-4" />
                    {"Add Product"}
                  </Button>
                </Link>
              ) : undefined
            }
          />
        )
      ) : (
        <div className="space-y-4">
          {viewMode === "card" ? (
            /* Product Card Grid View */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((product) => {
                const primaryImage = product.images?.[0]?.url;
                return (
                  <div
                    key={product.id}
                    className="bg-card border rounded-lg overflow-hidden shadow-xs flex flex-col justify-between transition-shadow hover:shadow-sm"
                  >
                    <div>
                      <Link
                        href={`/products/${product.id}`}
                        className="block relative aspect-[4/3] w-full bg-muted/40 overflow-hidden border-b"
                      >
                        {primaryImage ? (
                          <Image
                            src={primaryImage}
                            alt={product.name}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <Package className="h-10 w-10 opacity-40" />
                          </div>
                        )}
                      </Link>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/products/${product.id}`}
                              className="font-semibold text-sm text-foreground hover:text-primary transition-colors line-clamp-2"
                            >
                              {product.name}
                              {product.size ? ` (${product.size})` : ""}
                            </Link>
                            {product.brandName && (
                              <p className="text-xs text-muted-foreground truncate mt-0.5">
                                {product.brandName}
                              </p>
                            )}
                          </div>
                          <Badge
                            variant={product.isActive ? "outline" : "secondary"}
                            className={
                              product.isActive
                                ? "shrink-0 border-emerald-600/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                : "shrink-0 text-muted-foreground"
                            }
                          >
                            {product.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          {product.category && (
                            <span className="px-2 py-0.5 rounded bg-muted font-medium">
                              {product.category.name}
                            </span>
                          )}
                        </div>

                        <div className="text-xs space-y-1 bg-muted/30 p-2 rounded">
                          {product.units.map((u) => {
                            const price = u.branchPrices?.[0]?.price ?? u.defaultPrice;
                            return (
                              <div key={u.id} className="flex justify-between items-center gap-2">
                                <span className="text-muted-foreground">
                                  {u.name} (x{u.factor})
                                </span>
                                <span className="font-semibold text-primary">
                                  {formatETB(price as string)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 border-t px-4 py-2.5">
                      <Link href={`/products/${product.id}`} className="flex-1">
                        <Button variant="outline" size="sm" className="w-full gap-1.5 h-8 text-xs">
                          <Eye className="size-3.5" />
                          {"Details"}
                        </Button>
                      </Link>
                      {canCreateProduct && (
                        <Link href={`/products/${product.id}/edit`} className="flex-1">
                          <Button variant="secondary" size="sm" className="w-full gap-1.5 h-8 text-xs">
                            <Pencil className="size-3.5" />
                            {"Edit"}
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block bg-card border rounded-lg overflow-x-auto shadow-xs">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-muted/40 text-xs font-semibold text-muted-foreground border-b">
                    <tr>
                      <th className="py-3 px-4 text-left">
                        <TableSortHeader
                          field="name"
                          title={"Product Name & Brand"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left">Size / Storage</th>
                      <th className="py-3 px-4 text-left">
                        <TableSortHeader
                          field="category"
                          title={"Categories"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-left">{"Packaging & Retail Prices"}</th>
                      <th className="py-3 px-4 text-center">
                        <TableSortHeader
                          field="isActive"
                          title={"Status"}
                          activeField={sortBy}
                          direction={sortDirection}
                          onSort={changeSort}
                        />
                      </th>
                      <th className="py-3 px-4 text-right">{"Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {products.map((product) => {
                      const primaryImage = product.images?.[0]?.url;
                      return (
                        <tr key={product.id} className="hover:bg-muted/20">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="bg-muted/40 relative size-12 shrink-0 overflow-hidden rounded-md">
                                {primaryImage ? (
                                  <Image
                                    src={primaryImage}
                                    alt={
                                      product.images?.[0]?.altText ||
                                      product.name
                                    }
                                    fill
                                    unoptimized
                                    sizes="48px"
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                                    <Package className="size-5 opacity-40" />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-foreground flex items-center gap-2">
                                  <Link
                                    href={`/products/${product.id}`}
                                    className="hover:text-primary transition-colors"
                                  >
                                    {product.name}
                                  </Link>
                                  {product.size && (
                                    <span className="text-xs text-muted-foreground font-normal">
                                      ({product.size})
                                    </span>
                                  )}
                                </div>
                                {product.brandName && (
                                  <div className="text-xs text-muted-foreground">
                                    Brand:{" "}
                                    <span className="font-medium text-foreground">
                                      {product.brandName}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-4 text-xs font-medium">
                            {product.size || (
                              <span className="text-muted-foreground italic">—</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-xs">
                            {product.category?.name || (
                              <span className="text-muted-foreground italic">—</span>
                            )}
                          </td>

                          <td className="py-3 px-4 text-xs space-y-1">
                            {product.units.map((u) => {
                              const price = u.branchPrices?.[0]?.price ?? u.defaultPrice;
                              return (
                                <div key={u.id} className="flex items-center gap-2">
                                  <span className="font-medium">{u.name}:</span>
                                  <span className="font-semibold text-primary">
                                    {formatETB(price as string)}
                                  </span>
                                  {u.barcode && (
                                    <span className="text-[10px] font-mono text-muted-foreground">
                                      [{u.barcode}]
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </td>

                          <td className="py-3 px-4 text-center">
                            <Badge
                              variant={product.isActive ? "outline" : "secondary"}
                              className={
                                product.isActive
                                  ? "border-emerald-600/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                  : "text-muted-foreground"
                              }
                            >
                              {product.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <TableRowActions>
                              <DropdownMenuItem
                                render={<Link href={`/products/${product.id}`} />}
                              >
                                <Eye />
                                {"View"}
                              </DropdownMenuItem>
                              {canCreateProduct && (
                                <DropdownMenuItem
                                  render={<Link href={`/products/${product.id}/edit`} />}
                                >
                                  <Pencil />
                                  {"Edit"}
                                </DropdownMenuItem>
                              )}
                            </TableRowActions>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card View (down to 360px) */}
              <div className="md:hidden space-y-3">
                {products.map((product) => {
                  const primaryImage = product.images?.[0]?.url;
                  return (
                    <div
                      key={product.id}
                      className="bg-card border rounded-lg overflow-hidden shadow-xs"
                    >
                      <Link
                        href={`/products/${product.id}`}
                        className="relative block aspect-[4/3] w-full overflow-hidden border-b bg-muted/40"
                      >
                        {primaryImage ? (
                          <Image
                            src={primaryImage}
                            alt={product.images?.[0]?.altText || product.name}
                            fill
                            unoptimized
                            sizes="(max-width: 768px) 100vw, 33vw"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                            <Package className="h-10 w-10 opacity-40" />
                          </div>
                        )}
                      </Link>

                      <div className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/products/${product.id}`}
                              className="font-bold text-base hover:text-primary transition-colors block"
                            >
                              {product.name}{" "}
                              {product.size && (
                                <span className="text-xs text-muted-foreground font-normal">
                                  ({product.size})
                                </span>
                              )}
                            </Link>
                            {product.brandName && (
                              <div className="text-xs text-muted-foreground">
                                Brand:{" "}
                                <span className="font-medium text-foreground">
                                  {product.brandName}
                                </span>
                              </div>
                            )}
                          </div>
                          <Badge
                            variant={product.isActive ? "outline" : "secondary"}
                            className={
                              product.isActive
                                ? "border-emerald-600/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                                : "text-muted-foreground"
                            }
                          >
                            {product.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>

                      <div className="flex gap-2 text-xs flex-wrap">
                        {product.category && (
                          <span className="px-2 py-0.5 rounded bg-muted font-medium">
                            {product.category.name}
                          </span>
                        )}
                      </div>

                      <div className="text-xs space-y-1 bg-muted/30 p-2 rounded">
                        <div className="font-semibold text-muted-foreground text-[10px]">
                          {"Packaging & Retail Prices".toUpperCase()}
                        </div>
                        {product.units.map((u) => {
                          const price = u.branchPrices?.[0]?.price ?? u.defaultPrice;
                          return (
                            <div key={u.id} className="flex justify-between items-center">
                              <span>
                                {u.name} (x{u.factor})
                              </span>
                              <span className="font-bold text-primary">
                                {formatETB(price as string)}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-col gap-2 border-t pt-2 sm:flex-row">
                        <Link href={`/products/${product.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full gap-2">
                            <Eye className="size-4" />
                            {"Details"}
                          </Button>
                        </Link>
                        {canCreateProduct && (
                          <Link href={`/products/${product.id}/edit`} className="flex-1">
                            <Button variant="secondary" size="sm" className="w-full gap-2">
                              <Pencil className="size-4" />
                              {"Edit"}
                            </Button>
                          </Link>
                        )}
                      </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <TablePagination
            page={page}
            pageSize={pageSize}
            totalCount={total}
            isLoading={isPending}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </div>
      )}
    </div>
  );
}
