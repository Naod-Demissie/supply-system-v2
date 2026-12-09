"use client";

import React, { useState, type FocusEventHandler } from "react";
import {
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  endOfMonth,
} from "date-fns";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { type DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatDateOnly, getAddisAbabaToday } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "./useCalendarPreference";
import { EthiopianDateRangePicker } from "./EthiopianDateRangePicker";

export interface DateRangePickerValue {
  from?: string; // YYYY-MM-DD
  to?: string;   // YYYY-MM-DD
}

export interface DateRangePickerProps {
  id?: string;
  value?: DateRangePickerValue;
  onChange: (value?: DateRangePickerValue) => void;
  ariaLabel?: string;
  placeholder?: string;
  required?: boolean;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  className?: string;
  triggerClassName?: string;
  numberOfMonths?: number;
}

export function DateRangePicker({
  id,
  value,
  onChange,
  ariaLabel,
  placeholder,
  required = false,
  minDate,
  maxDate,
  disabled = false,
  onBlur,
  className,
  triggerClassName,
  numberOfMonths = 2,
}: DateRangePickerProps) {
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [open, setOpen] = useState(false);

  const parsedFrom = value?.from ? parseISO(value.from) : undefined;
  const parsedTo = value?.to ? parseISO(value.to) : undefined;

  const validFrom = parsedFrom && isValid(parsedFrom) ? parsedFrom : undefined;
  const validTo = parsedTo && isValid(parsedTo) ? parsedTo : undefined;

  const selectedRange: DateRange | undefined = validFrom
    ? { from: validFrom, to: validTo }
    : undefined;

  const [internalRange, setInternalRange] = useState<DateRange | undefined>(selectedRange);
  const [prevValueKey, setPrevValueKey] = useState(`${value?.from}-${value?.to}`);

  const currentValueKey = `${value?.from}-${value?.to}`;
  if (prevValueKey !== currentValueKey) {
    setPrevValueKey(currentValueKey);
    setInternalRange(selectedRange);
  }

  const lowerBound = minDate ? startOfDay(parseISO(minDate)) : undefined;
  const upperBound = maxDate ? startOfDay(parseISO(maxDate)) : undefined;

  // Delegate to EthiopianDateRangePicker when user preference is ETHIOPIAN
  if (calendarPreference === "ETHIOPIAN") {
    const ethiopianValue = {
      from: validFrom ? new Date(`${value?.from}T00:00:00.000Z`) : null,
      to: validTo ? new Date(`${value?.to}T00:00:00.000Z`) : null,
    };

    return (
      <EthiopianDateRangePicker
        id={id}
        ariaLabel={ariaLabel}
        value={ethiopianValue}
        onChange={(range) => {
          if (!range) {
            onChange(undefined);
          } else {
            onChange({
              from: range.from.toISOString().slice(0, 10),
              to: range.to.toISOString().slice(0, 10),
            });
          }
        }}
        placeholder={placeholder || "Select date"}
        disabled={disabled}
        required={required}
        minDate={minDate ? new Date(`${minDate}T00:00:00.000Z`) : undefined}
        maxDate={maxDate ? new Date(`${maxDate}T00:00:00.000Z`) : undefined}
        onBlur={onBlur}
        className={className}
        triggerClassName={triggerClassName}
      />
    );
  }

  // Handle Gregorian range selection
  function handleSelect(range: DateRange | undefined) {
    if (!range) {
      setInternalRange(undefined);
      onChange(undefined);
      return;
    }

    setInternalRange(range);

    // Only commit to parent onChange and close popover when both from and to are selected!
    if (range.from && range.to) {
      const nextFrom = format(range.from, "yyyy-MM-dd");
      const nextTo = format(range.to, "yyyy-MM-dd");

      onChange({
        from: nextFrom,
        to: nextTo,
      });
      setOpen(false);
    }
  }

  // Presets
  const today = getAddisAbabaToday();
  const todayValue = format(today, "yyyy-MM-dd");

  const handleSelectPreset = (type: "today" | "week" | "month") => {
    if (type === "today") {
      onChange({ from: todayValue, to: todayValue });
    } else if (type === "week") {
      const start = format(startOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd");
      const end = format(endOfWeek(today, { weekStartsOn: 1 }), "yyyy-MM-dd");
      onChange({ from: start, to: end });
    } else if (type === "month") {
      const start = format(startOfMonth(today), "yyyy-MM-dd");
      const end = format(endOfMonth(today), "yyyy-MM-dd");
      onChange({ from: start, to: end });
    }
    setOpen(false);
  };

  const handleClear = () => {
    onChange(undefined);
    setOpen(false);
  };

  // Display label on the trigger button
  let displayText = placeholder || "Select date";
  if (validFrom) {
    const fromFormatted = formatDateOnly(validFrom, {
      calendar: "GREGORIAN",
      locale,
    });
    if (validTo && value?.to !== value?.from) {
      const toFormatted = formatDateOnly(validTo, {
        calendar: "GREGORIAN",
        locale,
      });
      displayText = `${fromFormatted} - ${toFormatted}`;
    } else {
      displayText = fromFormatted;
    }
  }

  const hasValue = Boolean(validFrom);

  return (
    <div className={cn("relative flex w-full items-center gap-1", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              disabled={disabled}
              aria-label={ariaLabel}
              aria-required={required || undefined}
              onBlur={onBlur}
              data-empty={!hasValue}
              className={cn(
                "data-[empty=true]:text-muted-foreground w-full min-w-0 justify-between text-left font-normal border border-input bg-card shadow-2xs hover:bg-muted/50 dark:hover:bg-input/50",
                triggerClassName
              )}
            >
              <div className="flex items-center gap-2 truncate">
                <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{displayText}</span>
              </div>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px] font-semibold">
                  GC
                </span>
                <ChevronDownIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              </span>
            </Button>
          }
        />
        <PopoverContent
          className="w-auto p-3 shadow-lg"
          align="start"
        >
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b text-xs">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSelectPreset("today")}
            >
              {"Today"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSelectPreset("week")}
            >
              {"This Week"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="h-7 text-xs"
              onClick={() => handleSelectPreset("month")}
            >
              {"This Month"}
            </Button>
            {hasValue && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground ml-auto"
                onClick={handleClear}
              >
                {"Clear"}
              </Button>
            )}
          </div>

          {/* 2-Month Calendar */}
          <div className="pt-2">
            <Calendar
              mode="range"
              defaultMonth={validFrom ?? today}
              selected={internalRange}
              onSelect={handleSelect}
              numberOfMonths={numberOfMonths}
              disabled={(date) =>
                Boolean(
                  (lowerBound && date < lowerBound) ||
                  (upperBound && date > upperBound)
                )
              }
            />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
