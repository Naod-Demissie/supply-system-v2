"use client";

import React, { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { MobileCardList } from "./MobileCardList";
import { TableEmptyState } from "./TableEmptyState";
import { TableSortHeader } from "./TableSortHeader";
import type { SortDirection } from "@/lib/table-sorting";
import { useRouter } from "next/navigation";

type SortValue = string | number | Date | null | undefined;

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  cell: (item: T) => React.ReactNode;
  sortValue?: (item: T) => SortValue;
  className?: string;
  align?: "left" | "center" | "right";
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T) => string;
  renderMobileCard?: (item: T) => React.ReactNode;
  pagination?: {
    page: number;
    pageSize: number;
    totalCount: number;
    onPageChange: (newPage: number) => void;
  };
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
  sorting?: { field: string; direction: SortDirection };
  onSort?: (field: string) => void;
  rowHref?: (item: T) => string;
  tableClassName?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  renderMobileCard,
  pagination,
  isLoading,
  emptyState,
  className,
  sorting,
  onSort,
  rowHref,
  tableClassName,
}: DataTableProps<T>) {
  const router = useRouter();
  const [localSorting, setLocalSorting] = useState<{
    field: string;
    direction: SortDirection;
  }>();
  const activeSorting = sorting ?? localSorting;
  const handleSort = onSort ?? ((field: string) => {
    setLocalSorting((current) => ({
      field,
      direction:
        current?.field === field && current.direction === "asc" ? "desc" : "asc",
    }));
  });
  const sortedData = useMemo(() => {
    const column = columns.find((item) => item.key === activeSorting?.field);
    if (!activeSorting || !column?.sortValue) return data;

    return [...data].sort((a, b) => {
      const left = column.sortValue?.(a);
      const right = column.sortValue?.(b);
      let result = 0;
      if (left instanceof Date && right instanceof Date) {
        result = left.getTime() - right.getTime();
      } else if (typeof left === "number" && typeof right === "number") {
        result = left - right;
      } else {
        result = String(left ?? "").localeCompare(String(right ?? ""), undefined, {
          numeric: true,
          sensitivity: "base",
        });
      }
      return activeSorting.direction === "asc" ? result : -result;
    });
  }, [activeSorting, columns, data]);
  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.totalCount / pagination.pageSize))
    : 1;

  const defaultEmptyState = emptyState || <TableEmptyState />;

  if (!isLoading && data.length === 0) {
    return <div className={className}>{defaultEmptyState}</div>;
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Mobile view if renderMobileCard is provided */}
      {renderMobileCard && (
        <div className="block sm:hidden">
          <MobileCardList
            data={sortedData}
            keyExtractor={keyExtractor}
            renderCard={renderMobileCard}
            itemHref={rowHref}
          />
        </div>
      )}

      {/* Desktop & default table view */}
      <div
        className={cn(
          "overflow-hidden rounded-md border border-border bg-card",
          renderMobileCard ? "hidden sm:block" : "block"
        )}
      >
        <div className="overflow-x-auto">
          <table className={cn("w-full text-left text-sm min-w-[650px]", tableClassName)}>
            <thead className="border-b border-border bg-muted/50 text-xs font-medium uppercase text-muted-foreground">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={cn(
                      "px-4 py-3 font-semibold",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className
                    )}
                    aria-sort={
                      activeSorting?.field === col.key
                        ? activeSorting.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                  >
                    {col.sortValue ? (
                      <TableSortHeader
                        field={col.key}
                        title={col.header}
                        activeField={activeSorting?.field}
                        direction={activeSorting?.direction}
                        onSort={handleSort}
                      />
                    ) : (
                      col.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="py-12 text-center text-muted-foreground"
                  >
                    Loading...
                  </td>
                </tr>
              ) : (
                sortedData.map((item) => (
                  <tr
                    key={keyExtractor(item)}
                    className={cn(
                      "transition-colors hover:bg-muted/40",
                      rowHref && "cursor-pointer"
                    )}
                    onClick={(event) => {
                      if (!rowHref) return;
                      const target = event.target;
                      if (
                        target instanceof Element &&
                        target.closest(
                          "a, button, input, select, textarea, [role='button'], [role='menuitem']"
                        )
                      ) {
                        return;
                      }
                      router.push(rowHref(item));
                    }}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "px-4 py-3 align-middle",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.className
                        )}
                      >
                        {col.cell(item)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Bar */}
      {pagination && totalPages > 1 && (
        <div className="flex flex-col items-center justify-between gap-3 px-2 py-1 text-sm sm:flex-row">
          <div className="text-muted-foreground text-xs sm:text-sm">
            {"Page"} <span className="font-medium text-foreground">{pagination.page}</span>{" "}
            {"Of"}{" "}
            <span className="font-medium text-foreground">{totalPages}</span> (
            {pagination.totalCount} items)
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              <ChevronLeft className="mr-1 h-4 w-4" />
              {"Previous"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page >= totalPages || isLoading}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              {"Next"}
              <ChevronRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
