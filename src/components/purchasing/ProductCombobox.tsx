"use client";

import React, { useState, useMemo } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, ChevronsUpDown, Search, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { FormProduct } from "./PurchaseOrderForm";

interface ProductComboboxProps {
  products: FormProduct[];
  value: string;
  onChange: (productId: string) => void;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  noProductsText?: string;
}

export function ProductCombobox({
  products,
  value,
  onChange,
  disabled = false,
  className,
  placeholder,
  searchPlaceholder,
  noProductsText,
}: ProductComboboxProps) {
  const defaultPlaceholder = placeholder || "Product";
  const defaultSearchPlaceholder = searchPlaceholder || "Search...";
  const defaultNoProductsText = noProductsText || "No matching results found.";

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === value),
    [products, value]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const name = (p.name || "").toLowerCase();
      const generic = (p.genericName || "").toLowerCase();
      const brand = (p.brandName || "").toLowerCase();
      return name.includes(q) || generic.includes(q) || brand.includes(q);
    });
  }, [products, search]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "h-9 w-full justify-between px-2 text-left text-xs sm:text-sm font-normal",
              !selectedProduct && "text-muted-foreground",
              className
            )}
          >
            <span className="truncate">
              {selectedProduct ? (
                <span>
                  <strong className="font-medium text-foreground">
                    {selectedProduct.name || selectedProduct.genericName}
                  </strong>
                  {selectedProduct.brandName && (
                    <span className="text-muted-foreground ml-1">
                      ({selectedProduct.brandName})
                    </span>
                  )}
                </span>
              ) : (
                defaultPlaceholder
              )}
            </span>
            <ChevronsUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        }
      />

      <PopoverContent
        align="start"
        className="w-[calc(100vw-2rem)] sm:w-80 p-0 shadow-md"
      >
        <div className="flex items-center border-b px-2.5 py-2">
          <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={defaultSearchPlaceholder}
            className="h-8 border-none bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
            autoFocus
          />
        </div>

        <div className="max-h-60 overflow-y-auto p-1 text-xs">
          {filteredProducts.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {defaultNoProductsText}
            </div>
          ) : (
            filteredProducts.map((p) => {
              const isSelected = p.id === value;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-muted cursor-pointer",
                    isSelected && "bg-muted font-medium text-primary"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {p.name || p.genericName}
                      </div>
                      {p.brandName && (
                        <div className="truncate text-[11px] text-muted-foreground">
                          {p.brandName}
                        </div>
                      )}
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="ml-2 h-3.5 w-3.5 shrink-0 text-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
