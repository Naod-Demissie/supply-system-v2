"use client";

import React, { useState, type FocusEventHandler } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  toEthiopian,
  fromEthiopian,
  isEthiopianLeapYear,
  formatEthiopian,
  ETHIOPIAN_MONTHS,
} from "@/lib/calendar/ethiopian";
import { getAddisAbabaToday } from "@/lib/calendar/date-utils";

export interface EthiopianDateRangeValue {
  from?: Date | null;
  to?: Date | null;
}

export interface EthiopianDateRangePickerProps {
  id?: string;
  ariaLabel?: string;
  value?: EthiopianDateRangeValue;
  onChange: (range: { from: Date; to: Date } | null) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  minDate?: Date;
  maxDate?: Date;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  className?: string;
  triggerClassName?: string;
}

export function EthiopianDateRangePicker({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  disabled = false,
  required = false,
  minDate,
  maxDate,
  onBlur,
  className,
  triggerClassName,
}: EthiopianDateRangePickerProps) {
  const currentLocale = "en" as "en" | "am";

  const [open, setOpen] = useState(false);
  const todayDate = getAddisAbabaToday();
  const todayParts = toEthiopian(todayDate);

  const initialDate = value?.from ?? todayDate;
  const initialParts = toEthiopian(initialDate);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);

  // Temporary selection state while user is clicking range
  const [rangeStart, setRangeStart] = useState<Date | null>(value?.from ?? null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(value?.to ?? null);

  const monthNames = ETHIOPIAN_MONTHS[currentLocale] || ETHIOPIAN_MONTHS.en;
  const localeTag = currentLocale === "am" ? "am-ET" : "en-US";

  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(localeTag, {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2023, 0, index + 1)))
  );

  function isWithinBounds(date: Date): boolean {
    const dateTime = date.getTime();
    return (
      (!minDate || dateTime >= minDate.getTime()) &&
      (!maxDate || dateTime <= maxDate.getTime())
    );
  }

  function handleSelectDay(date: Date) {
    if (!isWithinBounds(date)) return;

    if (!rangeStart || (rangeStart && rangeEnd)) {
      // Starting a new selection
      setRangeStart(date);
      setRangeEnd(null);
    } else {
      // Range end selection
      if (date < rangeStart) {
        setRangeStart(date);
        setRangeEnd(rangeStart);
        onChange({ from: date, to: rangeStart });
      } else {
        setRangeEnd(date);
        onChange({ from: rangeStart, to: date });
      }
      setOpen(false);
    }
  }

  function handleToday() {
    if (!isWithinBounds(todayDate)) return;
    setRangeStart(todayDate);
    setRangeEnd(todayDate);
    onChange({ from: todayDate, to: todayDate });
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setOpen(false);
  }

  function handleClear() {
    setRangeStart(null);
    setRangeEnd(null);
    onChange(null);
    setOpen(false);
  }

  function handleSelectPreset(type: "today" | "week" | "month") {
    if (type === "today") {
      handleToday();
      return;
    }

    if (type === "week") {
      const dayOfWeek = (todayDate.getUTCDay() + 6) % 7; // Monday = 0
      let start = new Date(todayDate.getTime() - dayOfWeek * 86400000);
      let end = new Date(start.getTime() + 6 * 86400000);
      if (minDate && start < minDate) start = minDate;
      if (maxDate && end > maxDate) end = maxDate;
      if (start <= end) {
        setRangeStart(start);
        setRangeEnd(end);
        onChange({ from: start, to: end });
        const parts = toEthiopian(start);
        setViewYear(parts.year);
        setViewMonth(parts.month);
        setOpen(false);
      }
      return;
    }

    if (type === "month") {
      const ethToday = toEthiopian(todayDate);
      let start = fromEthiopian({
        year: ethToday.year,
        month: ethToday.month,
        day: 1,
      });
      const maxDays =
        ethToday.month === 13
          ? isEthiopianLeapYear(ethToday.year)
            ? 6
            : 5
          : 30;
      let end = fromEthiopian({
        year: ethToday.year,
        month: ethToday.month,
        day: maxDays,
      });
      if (minDate && start < minDate) start = minDate;
      if (maxDate && end > maxDate) end = maxDate;
      if (start <= end) {
        setRangeStart(start);
        setRangeEnd(end);
        onChange({ from: start, to: end });
        setViewYear(ethToday.year);
        setViewMonth(ethToday.month);
        setOpen(false);
      }
      return;
    }
  }

  function navigateMonth(direction: -1 | 1) {
    let nextYear = viewYear;
    let nextMonth = viewMonth + direction;
    if (nextMonth < 1) {
      nextYear -= 1;
      nextMonth = 13;
    } else if (nextMonth > 13) {
      nextYear += 1;
      nextMonth = 1;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
  }

  // Calculate next month for 2-month side-by-side view
  const nextMonthNum = viewMonth === 13 ? 1 : viewMonth + 1;
  const nextMonthYear = viewMonth === 13 ? viewYear + 1 : viewYear;

  // Render an Ethiopian month grid
  function renderMonthCalendar(year: number, month: number) {
    const maxDays =
      month === 13 ? (isEthiopianLeapYear(year) ? 6 : 5) : 30;

    const firstDayDate = fromEthiopian({ year, month, day: 1 });
    const firstDayOffset = (firstDayDate.getUTCDay() + 6) % 7;
    const monthName = monthNames[month - 1];

    return (
      <div className="w-[260px] p-2">
        <div className="mb-2 text-center text-xs font-semibold">
          {monthName} {year} E.C.
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdayNames.map((name, index) => (
            <span
              key={`wk-${index}`}
              className="text-[10px] font-medium text-muted-foreground py-1"
            >
              {name}
            </span>
          ))}
          {Array.from({ length: firstDayOffset }, (_, index) => (
            <span key={`off-${index}`} aria-hidden="true" />
          ))}
          {Array.from({ length: maxDays }, (_, i) => i + 1).map((day) => {
            const dayDate = fromEthiopian({ year, month, day });
            const dayTime = dayDate.getTime();
            const isStart = rangeStart && dayTime === rangeStart.getTime();
            const isEnd = rangeEnd && dayTime === rangeEnd.getTime();
            const isInRange =
              rangeStart &&
              rangeEnd &&
              dayTime > rangeStart.getTime() &&
              dayTime < rangeEnd.getTime();
            const isToday =
              todayParts.year === year &&
              todayParts.month === month &&
              todayParts.day === day;

            return (
              <button
                key={day}
                type="button"
                onClick={() => handleSelectDay(dayDate)}
                disabled={!isWithinBounds(dayDate)}
                className={cn(
                  "relative flex h-8 w-8 items-center justify-center text-xs font-normal transition-colors",
                  "disabled:pointer-events-none disabled:opacity-40",
                  isInRange && "bg-primary/15 text-primary rounded-none",
                  isStart &&
                    isEnd &&
                    "bg-primary text-primary-foreground font-semibold rounded-md",
                  isStart &&
                    !isEnd &&
                    "bg-primary text-primary-foreground font-semibold rounded-l-md",
                  isEnd &&
                    !isStart &&
                    "bg-primary text-primary-foreground font-semibold rounded-r-md",
                  !isStart &&
                    !isEnd &&
                    !isInRange &&
                    "hover:bg-muted rounded-md",
                  isToday &&
                    !isStart &&
                    !isEnd &&
                    !isInRange &&
                    "bg-primary/10 font-semibold text-primary"
                )}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Display text in button
  let displayText = placeholder || "Select date";
  if (value?.from) {
    const fromStr = formatEthiopian(value.from, currentLocale, "short");
    if (value.to && value.to.getTime() !== value.from.getTime()) {
      const toStr = formatEthiopian(value.to, currentLocale, "short");
      displayText = `${fromStr} - ${toStr}`;
    } else {
      displayText = fromStr;
    }
  }

  const hasValue = Boolean(value?.from);

  return (
    <div className={cn("relative flex w-full items-center gap-1", className)}>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) {
            const parts = toEthiopian(value?.from ?? todayDate);
            setViewYear(parts.year);
            setViewMonth(parts.month);
            setRangeStart(value?.from ?? null);
            setRangeEnd(value?.to ?? null);
          }
        }}
      >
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
              <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold">
                EC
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

          {/* Header Month Navigation */}
          <div className="flex items-center justify-between py-2 border-b">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => navigateMonth(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-semibold text-muted-foreground">
              Ethiopian Calendar (E.C.)
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => navigateMonth(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* 2-Month Side-by-Side Calendar View */}
          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            {renderMonthCalendar(viewYear, viewMonth)}
            <div className="hidden sm:block border-l pl-2">
              {renderMonthCalendar(nextMonthYear, nextMonthNum)}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
