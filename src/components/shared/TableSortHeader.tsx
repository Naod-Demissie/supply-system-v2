"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SortDirection } from "@/lib/table-sorting";
import { cn } from "@/lib/utils";

interface TableSortHeaderProps {
  field: string;
  title: ReactNode;
  activeField?: string;
  direction?: SortDirection;
  onSort: (field: string) => void;
  className?: string;
}

export function TableSortHeader({
  field,
  title,
  activeField,
  direction,
  onSort,
  className,
}: TableSortHeaderProps) {
  const isActive = activeField === field;

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={
        isActive && direction === "desc"
          ? `Sort Descending (${typeof title === "string" ? title : "column"})`
          : `Sort Ascending (${typeof title === "string" ? title : "column"})`
      }
      aria-pressed={isActive}
      onClick={() => onSort(field)}
      className={cn("-ml-2 h-8 gap-1.5 px-2 font-semibold", className)}
    >
      <span>{title}</span>
      {isActive && direction === "asc" ? (
        <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
      ) : isActive && direction === "desc" ? (
        <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
      ) : (
        <ArrowUpDown aria-hidden="true" className="h-3.5 w-3.5 opacity-60" />
      )}
    </Button>
  );
}
