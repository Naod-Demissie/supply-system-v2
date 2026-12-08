"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ReactNode } from "react";

interface TableFilterToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  isFiltered?: boolean;
  resetLabel?: string;
  onReset?: () => void;
  isLoading?: boolean;
  children?: ReactNode;
  actionComponent?: ReactNode;
}

export function TableFilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder,
  isFiltered = false,
  resetLabel,
  onReset,
  isLoading = false,
  children,
  actionComponent,
}: TableFilterToolbarProps) {
  const [localSearch, setLocalSearch] = useState(search);
  const [prevSearch, setPrevSearch] = useState(search);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (search !== prevSearch) {
    setPrevSearch(search);
    setLocalSearch(search);
  }

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (document.activeElement?.tagName || "").toUpperCase()
        )
      ) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleChange = (value: string) => {
    setLocalSearch(value);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      onSearchChange(value);
    }, 300);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      onSearchChange(localSearch);
    }
  };

  const handleReset = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    setLocalSearch("");
    onReset?.();
  };

  return (
    <div className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center [&>*]:w-full sm:[&>*]:w-auto">
        <div className="relative w-full shrink-0 sm:w-[280px] md:w-[320px]">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="search"
            value={localSearch}
            onChange={(event) => handleChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={searchPlaceholder}
            className="h-9 w-full pl-9 pr-3 text-sm leading-5 max-sm:h-11 max-sm:text-sm border border-input bg-card shadow-2xs"
          />
        </div>

        {children}

        {isFiltered && onReset && resetLabel && (
          <Button
            type="button"
            variant="ghost"
            onClick={handleReset}
            disabled={isLoading}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            {resetLabel}
            <X className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {actionComponent && (
        <div className="flex w-full shrink-0 flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:w-auto justify-start sm:justify-end [&>*]:w-full sm:[&>*]:w-auto [&_a]:w-full sm:[&_a]:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          {actionComponent}
        </div>
      )}
    </div>
  );
}
