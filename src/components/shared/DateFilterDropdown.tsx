"use client";

import React, { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/DatePicker";
import { DateRangePicker } from "@/components/shared/DateRangePicker";
import { cn } from "@/lib/utils";

export interface DateFilterDropdownProps {
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  onChange: (updates: {
    date: string | null;
    dateFrom: string | null;
    dateTo: string | null;
  }) => void;
  className?: string;
  selectClassName?: string;
  pickerClassName?: string;
  disabled?: boolean;
}

export function DateFilterDropdown({
  date = "",
  dateFrom = "",
  dateTo = "",
  onChange,
  className,
  selectClassName,
  pickerClassName,
  disabled = false,
}: DateFilterDropdownProps) {

  // Determine mode from props or internal user selection
  const [internalMode, setInternalMode] = useState<"range" | "single">(() => {
    if (date && !dateFrom && !dateTo) return "single";
    return "range";
  });

  const dateMode =
    date && !dateFrom && !dateTo
      ? "single"
      : dateFrom || dateTo
      ? "range"
      : internalMode;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 flex-wrap sm:flex-nowrap w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto",
        className
      )}
    >
      <Select
        value={dateMode}
        disabled={disabled}
        onValueChange={(val) => {
          if (!val) return;
          const nextMode = val as "range" | "single";
          setInternalMode(nextMode);
          if (nextMode === "single" && (dateFrom || dateTo)) {
            onChange({ date: null, dateFrom: null, dateTo: null });
          } else if (nextMode === "range" && date) {
            onChange({ date: null, dateFrom: null, dateTo: null });
          }
        }}
      >
        <SelectTrigger
          className={cn(
            "h-8 w-[115px] border border-dashed border-input bg-card font-sans text-xs shrink-0 shadow-2xs hover:bg-muted/50",
            selectClassName
          )}
        >
          <SelectValue>
            {dateMode === "range" ? "Date Range" : "Single Date"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="start" className="font-sans">
          <SelectItem value="range" className="text-xs">
            {"Date Range"}
          </SelectItem>
          <SelectItem value="single" className="text-xs">
            {"Single Date"}
          </SelectItem>
        </SelectContent>
      </Select>

      {dateMode === "range" ? (
        <DateRangePicker
          value={{ from: dateFrom, to: dateTo }}
          disabled={disabled}
          onChange={(range) =>
            onChange({
              date: null,
              dateFrom: range?.from || null,
              dateTo: range?.to || null,
            })
          }
          placeholder={"Pick date range"}
          triggerClassName={cn(
            "h-8 text-xs font-sans min-w-[200px]",
            pickerClassName
          )}
        />
      ) : (
        <DatePicker
          value={date}
          disabled={disabled}
          onChange={(val) =>
            onChange({
              date: val || null,
              dateFrom: null,
              dateTo: null,
            })
          }
          placeholder={"Pick a date"}
          triggerClassName={cn(
            "h-8 text-xs font-sans min-w-[150px]",
            pickerClassName
          )}
        />
      )}
    </div>
  );
}
