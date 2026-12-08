"use client";

import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, ChevronsUpDown, Loader2, Plus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  group?: string;
}

export interface ComboboxProps {
  id?: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  loading?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  onCreate?: (searchQuery: string) => void;
  createLabel?: string;
  className?: string;
  ariaInvalid?: boolean;
}

export function Combobox({
  id,
  options,
  value,
  onChange,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  emptyText = "No results found",
  loading = false,
  disabled = false,
  clearable = false,
  onCreate,
  createLabel,
  className,
  ariaInvalid = false,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const labelMatch = o.label.toLowerCase().includes(q);
      const descMatch = o.description?.toLowerCase().includes(q);
      const groupMatch = o.group?.toLowerCase().includes(q);
      return Boolean(labelMatch || descMatch || groupMatch);
    });
  }, [options, search]);

  useEffect(() => {
    setActiveIndex(0);
  }, [search, open]);

  const groupedSections = useMemo(() => {
    const hasGroups = filteredOptions.some((o) => o.group);
    if (!hasGroups) {
      return [{ group: undefined as string | undefined, items: filteredOptions }];
    }
    const map = new Map<string, ComboboxOption[]>();
    for (const opt of filteredOptions) {
      const g = opt.group || "";
      const existing = map.get(g) || [];
      existing.push(opt);
      map.set(g, existing);
    }
    return Array.from(map.entries()).map(([group, items]) => ({
      group: group || undefined,
      items,
    }));
  }, [filteredOptions]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
    setSearch("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0 ? 0 : (prev + 1) % filteredOptions.length
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredOptions.length === 0
          ? 0
          : (prev - 1 + filteredOptions.length) % filteredOptions.length
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target) {
        handleSelect(target.value);
      } else if (onCreate && search.trim()) {
        setOpen(false);
        onCreate(search.trim());
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-invalid={ariaInvalid || undefined}
            disabled={disabled}
            className={cn(
              "h-9 w-full justify-between px-3 text-left text-sm font-normal",
              !selectedOption && "text-muted-foreground",
              ariaInvalid && "border-destructive ring-destructive",
              className
            )}
          >
            <span className="truncate">
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <span className="ml-2 flex shrink-0 items-center gap-1">
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin opacity-60" />}
              {clearable && selectedOption && !disabled && (
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label="Clear selection"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange("");
                  }}
                  className="hover:text-foreground text-muted-foreground rounded p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
            </span>
          </Button>
        }
      />

      <PopoverContent
        align="start"
        className="w-[var(--anchor-width,280px)] min-w-[240px] max-w-[calc(100vw-2rem)] p-0 shadow-md"
      >
        <div className="flex items-center border-b px-2.5 py-2">
          <Search className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={searchPlaceholder}
            className="h-7 border-none bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
            autoFocus
          />
        </div>

        <div
          ref={listRef}
          role="listbox"
          className="max-h-60 overflow-y-auto p-1 text-xs"
        >
          {loading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              <span>Loading...</span>
            </div>
          ) : filteredOptions.length === 0 ? (
            <div className="py-5 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            groupedSections.map((section) => (
              <div key={section.group || "__default__"}>
                {section.group && (
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {section.group}
                  </div>
                )}
                {section.items.map((opt) => {
                  const flatIdx = filteredOptions.indexOf(opt);
                  const isSelected = opt.value === value;
                  const isHighlighted = flatIdx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={() => handleSelect(opt.value)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left transition-colors",
                        isHighlighted && "bg-primary/10 text-primary",
                        isSelected && "font-medium"
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && (
                          <div className="truncate text-[10px] text-muted-foreground">
                            {opt.description}
                          </div>
                        )}
                      </div>
                      <Check
                        className={cn(
                          "ml-2 h-3.5 w-3.5 shrink-0",
                          isSelected ? "opacity-100 text-primary" : "opacity-0"
                        )}
                      />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {onCreate && (
          <div className="border-t p-1">
            <button
              type="button"
              onClick={() => {
                const q = search.trim();
                setOpen(false);
                onCreate(q);
              }}
              className="flex w-full items-center gap-1.5 rounded-sm px-2 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{createLabel || "Add new"}</span>
              {search.trim() && (
                <span className="truncate text-muted-foreground">
                  &ldquo;{search.trim()}&rdquo;
                </span>
              )}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
