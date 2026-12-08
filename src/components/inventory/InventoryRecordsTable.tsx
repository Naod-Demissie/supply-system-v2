"use client";

import { useMemo, useState, type ReactNode } from "react";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TablePagination } from "@/components/shared/TablePagination";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export interface TableSortState {
  sortBy: string;
  sortDirection: "asc" | "desc";
  changeSort: (field: string) => void;
}

interface InventoryRecordsTableProps<T> {
  rows: T[];
  searchPlaceholder: string;
  getSearchText: (row: T) => string;
  filterLabel?: string;
  filterOptions?: { label: string; value: string }[];
  getFilterValue?: (row: T) => string;
  emptyMessage: string;
  noMatchMessage: string;
  resetLabel: string;
  actionComponent?: ReactNode;
  notice?: ReactNode;
  sortResolvers?: Record<
    string,
    (row: T) => string | number | Date | null | undefined
  >;
  renderTable: (rows: T[], sortState: TableSortState) => ReactNode;
}

export function InventoryRecordsTable<T>({
  rows,
  searchPlaceholder,
  getSearchText,
  filterLabel,
  filterOptions,
  getFilterValue,
  emptyMessage,
  noMatchMessage,
  resetLabel,
  actionComponent,
  notice,
  sortResolvers,
  renderTable,
}: InventoryRecordsTableProps<T>) {
  const [search, setSearch] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const changeSort = (field: string) => {
    if (sortBy === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDirection("asc");
    }
    setPage(1);
  };

  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return rows.filter((row) => {
      const matchesSearch =
        !query || getSearchText(row).toLocaleLowerCase().includes(query);
      const matchesFilter =
        selectedFilter === "ALL" ||
        !getFilterValue ||
        getFilterValue(row) === selectedFilter;
      return matchesSearch && matchesFilter;
    });
  }, [getFilterValue, getSearchText, rows, search, selectedFilter]);

  const sortedRows = useMemo(() => {
    if (!sortBy) return filteredRows;

    return [...filteredRows].sort((a, b) => {
      let valA: unknown;
      let valB: unknown;

      if (sortResolvers && sortResolvers[sortBy]) {
        valA = sortResolvers[sortBy](a);
        valB = sortResolvers[sortBy](b);
      } else {
        valA = (a as Record<string, unknown>)[sortBy];
        valB = (b as Record<string, unknown>)[sortBy];
      }

      if (valA == null && valB == null) return 0;
      if (valA == null) return sortDirection === "asc" ? 1 : -1;
      if (valB == null) return sortDirection === "asc" ? -1 : 1;

      if (valA instanceof Date && valB instanceof Date) {
        return sortDirection === "asc"
          ? valA.getTime() - valB.getTime()
          : valB.getTime() - valA.getTime();
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();
      const cmp = strA.localeCompare(strB);
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [filteredRows, sortBy, sortDirection, sortResolvers]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = sortedRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const reset = () => {
    setSearch("");
    setSelectedFilter("ALL");
    setPage(1);
    setSortBy("");
  };

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={searchPlaceholder}
        isFiltered={Boolean(search || selectedFilter !== "ALL")}
        resetLabel={resetLabel}
        onReset={reset}
        actionComponent={actionComponent}
      >
        {filterLabel && filterOptions && filterOptions.length > 0 && (
          <TableSelectFilter
            label={filterLabel}
            value={selectedFilter}
            options={filterOptions}
            onValueChange={(value) => {
              setSelectedFilter(value);
              setPage(1);
            }}
          />
        )}
      </TableFilterToolbar>

      {notice && <p className="text-muted-foreground text-xs">{notice}</p>}

      {filteredRows.length === 0 ? (
        <TableEmptyState
          description={rows.length === 0 ? emptyMessage : noMatchMessage}
          className="bg-card rounded-lg border"
        />
      ) : (
        <>
          {renderTable(pageRows, { sortBy, sortDirection, changeSort })}
          <TablePagination
            page={currentPage}
            pageSize={pageSize}
            totalCount={filteredRows.length}
            onPageChange={setPage}
            onPageSizeChange={(nextPageSize) => {
              setPageSize(nextPageSize);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}
