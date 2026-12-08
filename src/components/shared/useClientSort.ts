"use client";

import { useMemo, useState } from "react";
import type { SortDirection } from "@/lib/table-sorting";

export function useClientSort<T>(
  items: T[],
  initialField: string = "",
  initialDirection: SortDirection = "asc",
  customResolvers?: Record<
    string,
    (item: T) => string | number | Date | null | undefined
  >
) {
  const [sortBy, setSortBy] = useState<string>(initialField);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialDirection);

  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDirection("asc");
    }
  };

  const sortedItems = useMemo(() => {
    if (!sortBy) return items;

    return [...items].sort((a, b) => {
      let valA: unknown;
      let valB: unknown;

      if (customResolvers && customResolvers[sortBy]) {
        valA = customResolvers[sortBy](a);
        valB = customResolvers[sortBy](b);
      } else {
        valA = (a as Record<string, unknown>)[sortBy];
        valB = (b as Record<string, unknown>)[sortBy];
      }

      if (valA == null && valB == null) return 0;
      if (valA == null) return sortDirection === "asc" ? 1 : -1;
      if (valB == null) return sortDirection === "asc" ? -1 : 1;

      // Handle Date instances or ISO date strings
      const isDateA = valA instanceof Date;
      const isDateB = valB instanceof Date;
      if (isDateA && isDateB) {
        return sortDirection === "asc"
          ? (valA as Date).getTime() - (valB as Date).getTime()
          : (valB as Date).getTime() - (valA as Date).getTime();
      }

      // Handle numbers or numeric strings
      const numA = typeof valA === "number" ? valA : typeof valA === "string" && !isNaN(Number(valA)) ? Number(valA) : NaN;
      const numB = typeof valB === "number" ? valB : typeof valB === "string" && !isNaN(Number(valB)) ? Number(valB) : NaN;

      if (!isNaN(numA) && !isNaN(numB) && typeof valA !== "boolean" && typeof valB !== "boolean") {
        return sortDirection === "asc" ? numA - numB : numB - numA;
      }

      // Fallback to string comparison
      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      const cmp = strA.localeCompare(strB);
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [items, sortBy, sortDirection, customResolvers]);

  return {
    sortBy,
    sortDirection,
    setSortBy,
    setSortDirection,
    toggleSort,
    sortedItems,
  };
}
