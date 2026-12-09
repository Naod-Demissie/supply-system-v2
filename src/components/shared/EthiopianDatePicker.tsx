"use client";

import React, { useState, type FocusEventHandler } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { Calendar as CalendarIcon, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import {
  toEthiopian,
  fromEthiopian,
  isEthiopianLeapYear,
  formatEthiopian,
  ETHIOPIAN_MONTHS,
} from "@/lib/calendar/ethiopian";
import {
  formatDateOnly,
  getAddisAbabaToday,
} from "@/lib/calendar/date-utils";
import {
  CalendarPeriodPicker,
  type CalendarPickerView,
} from "./CalendarPeriodPicker";
import { getDecadeStart } from "@/lib/calendar/periods";

export interface EthiopianDatePickerProps {
  id?: string;
  ariaLabel?: string;
  value?: Date | null;
  onChange: (date: Date | null) => void;
  calendarMode: "ETHIOPIAN" | "GREGORIAN";
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  minDate?: Date;
  maxDate?: Date;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  className?: string;
  triggerClassName?: string;
}

export function EthiopianDatePicker({
  id,
  ariaLabel,
  value,
  onChange,
  calendarMode,
  placeholder,
  disabled = false,
  required = false,
  minDate,
  maxDate,
  onBlur,
  className,
  triggerClassName,
}: EthiopianDatePickerProps) {
  const currentLocale = "en" as "en" | "am";

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<CalendarPickerView>("days");
  const todayDate = getAddisAbabaToday();

  function getCalendarParts(date: Date) {
    if (calendarMode === "ETHIOPIAN") return toEthiopian(date);
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
    };
  }

  function dateFromParts(year: number, month: number, day: number): Date {
    if (calendarMode === "ETHIOPIAN") {
      return fromEthiopian({ year, month, day });
    }

    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return date;
  }

  const initialParts = getCalendarParts(value ?? todayDate);
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const currentSelected = value ? getCalendarParts(value) : null;
  const maxDays =
    calendarMode === "ETHIOPIAN"
      ? viewMonth === 13
        ? isEthiopianLeapYear(viewYear)
          ? 6
          : 5
        : 30
      : dateFromParts(viewYear, viewMonth + 1, 0).getUTCDate();

  function handleSelectDay(day: number) {
    const selected = dateFromParts(viewYear, viewMonth, day);
    if (!isWithinBounds(selected)) return;
    onChange(selected);
    setOpen(false);
  }

  function handleToday() {
    if (!isWithinBounds(todayDate)) return;
    onChange(todayDate);
    const todayParts = getCalendarParts(todayDate);
    setViewYear(todayParts.year);
    setViewMonth(todayParts.month);
    setView("days");
    setOpen(false);
  }

  function handleClear() {
    onChange(null);
    setOpen(false);
  }

  // Display text in button
  let displayText = placeholder || "Select date";
  if (value) {
    if (calendarMode === "ETHIOPIAN") {
      displayText = formatEthiopian(value, currentLocale, "long");
    } else {
      displayText = formatDateOnly(value, {
        calendar: "GREGORIAN",
        locale: currentLocale,
      });
    }
  }

  function isWithinBounds(date: Date): boolean {
    const dateTime = date.getTime();
    return (
      (!minDate || dateTime >= minDate.getTime()) &&
      (!maxDate || dateTime <= maxDate.getTime())
    );
  }

  const monthNames = ETHIOPIAN_MONTHS[currentLocale] || ETHIOPIAN_MONTHS.en;
  const localeTag = currentLocale === "am" ? "am-ET" : "en-US";
  const monthCount = calendarMode === "ETHIOPIAN" ? 13 : 12;
  const monthOptions = Array.from({ length: monthCount }, (_, index) => {
    const month = index + 1;
    const monthStart = dateFromParts(viewYear, month, 1);
    const monthEnd = dateFromParts(
      viewYear,
      month,
      calendarMode === "ETHIOPIAN"
        ? month === 13
          ? isEthiopianLeapYear(viewYear)
            ? 6
            : 5
          : 30
        : dateFromParts(viewYear, month + 1, 0).getUTCDate()
    );
    return {
      value: month,
      label:
        calendarMode === "ETHIOPIAN"
          ? monthNames[index]
          : new Intl.DateTimeFormat(localeTag, {
              month: "short",
              timeZone: "UTC",
            }).format(dateFromParts(2020, month, 1)),
      disabled: Boolean(
        (minDate && monthEnd < minDate) || (maxDate && monthStart > maxDate)
      ),
    };
  });
  const minYear = minDate ? getCalendarParts(minDate).year : 1;
  const maxYear = maxDate ? getCalendarParts(maxDate).year : 9999;
  const canNavigate = (direction: -1 | 1) => {
    if (view === "years") {
      const nextDecadeStart = getDecadeStart(viewYear) + direction * 10;
      return nextDecadeStart + 9 >= minYear && nextDecadeStart <= maxYear;
    }

    const nextYear = viewYear + direction;
    if (view === "months") return nextYear >= minYear && nextYear <= maxYear;

    if (calendarMode === "ETHIOPIAN") {
      const month = viewMonth + direction;
      const targetYear =
        month < 1 ? viewYear - 1 : month > 13 ? viewYear + 1 : viewYear;
      return targetYear >= minYear && targetYear <= maxYear;
    }

    const target = dateFromParts(viewYear, viewMonth + direction, 1);
    return (
      target.getUTCFullYear() >= minYear &&
      target.getUTCFullYear() <= maxYear
    );
  };
  const firstCalendarDay = dateFromParts(viewYear, viewMonth, 1).getUTCDay();
  const firstDayOffset =
    calendarMode === "ETHIOPIAN"
      ? (firstCalendarDay + 6) % 7
      : firstCalendarDay;
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(localeTag, {
      weekday: "short",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(2023, 0, index + 1)))
  );
  const currentMonthLabel =
    calendarMode === "ETHIOPIAN"
      ? monthNames[viewMonth - 1]
      : new Intl.DateTimeFormat(localeTag, {
          month: "long",
          timeZone: "UTC",
        }).format(dateFromParts(viewYear, viewMonth, 1));
  const todayParts = getCalendarParts(todayDate);

  function navigatePeriod(direction: -1 | 1) {
    if (view === "years") {
      setViewYear((year) => year + direction * 10);
      return;
    }
    if (view === "months") {
      setViewYear((year) => year + direction);
      return;
    }

    if (calendarMode === "ETHIOPIAN") {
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
      return;
    }

    const nextMonth = dateFromParts(viewYear, viewMonth + direction, 1);
    setViewYear(nextMonth.getUTCFullYear());
    setViewMonth(nextMonth.getUTCMonth() + 1);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          const parts = getCalendarParts(value ?? todayDate);
          setViewYear(parts.year);
          setViewMonth(parts.month);
          setView("days");
        }
      }}
    >
      <div className={cn("relative inline-block w-full", className)}>
        <PopoverTrigger
          disabled={disabled}
          id={id}
          onBlur={onBlur}
          aria-label={ariaLabel}
          aria-required={required || undefined}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "w-full cursor-pointer justify-between text-left font-normal border border-input bg-card shadow-2xs hover:bg-muted/50 dark:hover:bg-input/50",
            value && !disabled && !required && "pr-8",
            !value && "text-muted-foreground",
            triggerClassName
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <CalendarIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{displayText}</span>
          </span>
          <span className="bg-muted text-muted-foreground shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold">
            {calendarMode === "ETHIOPIAN" ? "EC" : "GC"}
          </span>
        </PopoverTrigger>

        {value && !disabled && !required && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground absolute top-1/2 right-1 h-7 w-7 -translate-y-1/2"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
          >
            <X className="h-3.5 w-3.5" />
            <span className="sr-only">{"Clear"}</span>
          </Button>
        )}
      </div>

      <PopoverContent
        className="w-[306px] min-w-[197px] p-3"
        align="start"
      >
        <CalendarPeriodPicker
          view={view}
          year={viewYear}
          yearLabel={`${viewYear}${calendarMode === "ETHIOPIAN" ? " EC" : ""}`}
          monthLabel={currentMonthLabel}
          monthOptions={monthOptions}
          selectedMonth={viewMonth}
          minYear={minYear}
          maxYear={maxYear}
          canNavigatePrevious={canNavigate(-1)}
          canNavigateNext={canNavigate(1)}
          labels={{
            previousMonth: "Previous month",
            nextMonth: "Next month",
            previousYear: "Previous year",
            nextYear: "Next year",
            previousDecade: "Previous decade",
            nextDecade: "Next decade",
            chooseMonth: "Choose month",
            chooseYear: "Choose year",
          }}
          onNavigate={navigatePeriod}
          onOpenMonths={() => setView("months")}
          onOpenYears={() => setView("years")}
          onSelectYear={(year) => {
            setViewYear(year);
            setView("months");
          }}
          onSelectMonth={(month) => {
            setViewMonth(month);
            setView("days");
          }}
        >
          {calendarMode === "ETHIOPIAN" ? (
            <div className="grid w-full grid-cols-7 gap-1 text-center">
              {weekdayNames.map((name, index) => (
                <span
                  key={`weekday-${index}`}
                  className="text-muted-foreground py-1 text-[10px]"
                >
                  {name}
                </span>
              ))}
              {Array.from({ length: firstDayOffset }, (_, index) => (
                <span key={`offset-${index}`} aria-hidden="true" />
              ))}
              {Array.from({ length: maxDays }, (_, i) => i + 1).map((day) => {
                const dayDate = dateFromParts(viewYear, viewMonth, day);
                const isSelected =
                  currentSelected?.year === viewYear &&
                  currentSelected.month === viewMonth &&
                  currentSelected.day === day;
                const isToday =
                  todayParts.year === viewYear &&
                  todayParts.month === viewMonth &&
                  todayParts.day === day;

                return (
                  <button
                    key={day}
                    type="button"
                    aria-label={
                      calendarMode === "ETHIOPIAN"
                        ? formatEthiopian(dayDate, currentLocale, "long")
                        : formatDateOnly(dayDate, {
                            calendar: "GREGORIAN",
                            locale: currentLocale,
                          })
                    }
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDay(day)}
                    disabled={!isWithinBounds(dayDate)}
                    className={cn(
                      "hover:bg-muted aspect-square h-8 w-8 rounded text-sm font-normal transition-colors disabled:pointer-events-none disabled:opacity-40",
                      isToday &&
                        !isSelected &&
                        "bg-primary/10 text-primary font-semibold",
                      isSelected &&
                        "bg-primary text-primary-foreground hover:bg-primary/90 font-semibold"
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          ) : (
            <Calendar
              className="w-full"
              mode="single"
              month={new Date(viewYear, viewMonth - 1, 1)}
              selected={value ?? undefined}
              onMonthChange={(date) => {
                setViewYear(date.getFullYear());
                setViewMonth(date.getMonth() + 1);
              }}
              onSelect={(date) => {
                if (date) {
                  const selectedDate = dateFromParts(
                    date.getFullYear(),
                    date.getMonth() + 1,
                    date.getDate()
                  );
                  if (!isWithinBounds(selectedDate)) return;
                  onChange(selectedDate);
                  setOpen(false);
                }
              }}
              disabled={(date) =>
                !isWithinBounds(
                  dateFromParts(
                    date.getFullYear(),
                    date.getMonth() + 1,
                    date.getDate()
                  )
                )
              }
              classNames={{ month_caption: "hidden", nav: "hidden" }}
            />
          )}
        </CalendarPeriodPicker>
        <div className="mt-2 flex items-center justify-between border-t pt-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={!isWithinBounds(todayDate)}
            onClick={handleToday}
          >
            {"Today"}
          </Button>
          {!required && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleClear}
            >
              {"Clear"}
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
