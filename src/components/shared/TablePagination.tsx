"use client";

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50];

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  isLoading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function TablePagination({
  page,
  pageSize,
  totalCount,
  isLoading = false,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (totalCount === 0) return null;

  return (
    <div className="flex flex-col items-center justify-between gap-3 px-2 py-1 font-sans sm:flex-row">
      <div className="order-2 text-center text-xs text-muted-foreground sm:order-1 sm:text-left sm:text-sm">
        {`Total Rows (${totalCount})`}
      </div>
      <div className="order-1 flex w-full flex-wrap items-center justify-center gap-2.5 font-sans sm:w-auto sm:justify-end sm:gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium sm:text-sm">{"Rows"}</span>
          <Select
            value={`${pageSize}`}
            onValueChange={(value) => {
              if (value) onPageSizeChange(Number(value));
            }}
          >
            <SelectTrigger aria-label={"Rows Per Page"} className="h-8 w-[70px] font-sans text-xs border border-input bg-card shadow-2xs">
              <SelectValue placeholder={pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="font-sans">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={`${size}`} className="font-sans text-xs">
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-center text-xs font-medium sm:text-sm">
          {"Page"} {page} {"Of"} {totalPages}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            aria-label={"Go To First Page"}
            className="hidden h-8 w-8 p-0 lg:flex"
            onClick={() => onPageChange(1)}
            disabled={page <= 1 || isLoading}
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label={"Previous"}
            className="h-8 w-8 p-0"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1 || isLoading}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label={"Next"}
            className="h-8 w-8 p-0"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages || isLoading}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label={"Go To Last Page"}
            className="hidden h-8 w-8 p-0 lg:flex"
            onClick={() => onPageChange(totalPages)}
            disabled={page >= totalPages || isLoading}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
