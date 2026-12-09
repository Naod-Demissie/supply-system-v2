"use client";

import { useState, type FocusEventHandler } from "react";
import {
  addMonths,
  addYears,
  format,
  isValid,
  parseISO,
  setMonth,
  setYear,
  startOfDay,
  startOfMonth,
} from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  formatDateOnly,
  getAddisAbabaToday,
} from "@/lib/calendar/date-utils";
import { getDecadeStart } from "@/lib/calendar/periods";
import {
  CalendarPeriodPicker,
  type CalendarPickerView,
} from "./CalendarPeriodPicker";
import { EthiopianDatePicker } from "./EthiopianDatePicker";
import { useCalendarPreference } from "./useCalendarPreference";

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  required?: boolean;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  className?: string;
  triggerClassName?: string;
}

export function DatePicker({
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
}: DatePickerProps) {
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const [open, setOpen] = useState(false);
  const selectedDate = value ? parseISO(value) : undefined;
  const selected =
    selectedDate && isValid(selectedDate) ? selectedDate : undefined;
  const lowerBound = minDate ? startOfDay(parseISO(minDate)) : undefined;
  const upperBound = maxDate ? startOfDay(parseISO(maxDate)) : undefined;
  const selectedUtc = selected
    ? new Date(`${value}T00:00:00.000Z`)
    : null;
  const [view, setView] = useState<CalendarPickerView>("days");
  const [viewMonth, setViewMonth] = useState(() =>
    startOfMonth(selected ?? lowerBound ?? new Date())
  );

  function handleSelect(date: Date | undefined) {
    if (!date) return;
    onChange(format(date, "yyyy-MM-dd"));
    setOpen(false);
  }

  if (calendarPreference === "ETHIOPIAN") {
    return (
      <EthiopianDatePicker
        key={value}
        id={id}
        ariaLabel={ariaLabel}
        value={selectedUtc}
        onChange={(date) => onChange(date ? date.toISOString().slice(0, 10) : "")}
        calendarMode={calendarPreference}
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

  const localeTag =
    locale === "am" ? "am-ET" : "en-US";
  const monthOptions = Array.from({ length: 12 }, (_, index) => {
    const monthStart = startOfMonth(setMonth(viewMonth, index));
    const monthEnd = addMonths(monthStart, 1);
    return {
      value: index + 1,
      label: new Intl.DateTimeFormat(localeTag, {
        month: "short",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(2020, index, 1))),
      disabled: Boolean(
        (lowerBound && monthEnd <= startOfMonth(lowerBound)) ||
        (upperBound && monthStart > startOfMonth(upperBound))
      ),
    };
  });
  const monthLabel = new Intl.DateTimeFormat(localeTag, {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(viewMonth.getFullYear(), viewMonth.getMonth(), 1)));
  const minYear = lowerBound?.getFullYear() ?? 1;
  const maxYear = upperBound?.getFullYear() ?? 9999;
  const canNavigate = (direction: -1 | 1) => {
    if (view === "years") {
      const nextDecadeStart =
        getDecadeStart(viewMonth.getFullYear()) + direction * 10;
      return nextDecadeStart + 9 >= minYear && nextDecadeStart <= maxYear;
    }

    const nextMonth =
      view === "months"
        ? addYears(viewMonth, direction)
        : addMonths(viewMonth, direction);
    return (
      (!lowerBound || nextMonth.getFullYear() >= minYear) &&
      (!upperBound || nextMonth.getFullYear() <= maxYear)
    );
  };
  const todayDate = getAddisAbabaToday();
  const today = new Date(
    todayDate.getUTCFullYear(),
    todayDate.getUTCMonth(),
    todayDate.getUTCDate()
  );
  const todayValue = todayDate.toISOString().slice(0, 10);
  const isTodayWithinBounds =
    (!lowerBound || today >= lowerBound) && (!upperBound || today <= upperBound);

  return (
    <div className={cn("flex w-full items-center gap-1", className)}>
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) {
            setView("days");
            setViewMonth(startOfMonth(selected ?? lowerBound ?? new Date()));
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
              data-empty={!selected}
              className={cn(
                "data-[empty=true]:text-muted-foreground w-full min-w-0 justify-between text-left font-normal border border-input bg-card shadow-2xs hover:bg-muted/50 dark:hover:bg-input/50",
                triggerClassName
              )}
            >
              <span className="truncate">
                {selected
                  ? formatDateOnly(value, {
                      calendar: calendarPreference,
                      locale,
                    })
                  : placeholder || "Select date"}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px] font-semibold">
                  GC
                </span>
                <ChevronDownIcon data-icon="inline-end" />
              </span>
            </Button>
          }
        />
        <PopoverContent
          className="w-[306px] min-w-[197px] p-2"
          align="start"
        >
          <CalendarPeriodPicker
            view={view}
            year={viewMonth.getFullYear()}
            yearLabel={String(viewMonth.getFullYear())}
            monthLabel={monthLabel}
            monthOptions={monthOptions}
            selectedMonth={viewMonth.getMonth() + 1}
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
            onNavigate={(direction) => {
              if (view === "years") {
                setViewMonth(addYears(viewMonth, direction * 10));
              } else if (view === "months") {
                setViewMonth(addYears(viewMonth, direction));
              } else {
                setViewMonth(addMonths(viewMonth, direction));
              }
            }}
            onOpenMonths={() => setView("months")}
            onOpenYears={() => setView("years")}
            onSelectYear={(year) => {
              setViewMonth(setYear(viewMonth, year));
              setView("months");
            }}
            onSelectMonth={(month) => {
              setViewMonth(setMonth(viewMonth, month - 1));
              setView("days");
            }}
          >
            <Calendar
              className="w-full"
              mode="single"
              month={viewMonth}
              selected={selected}
              onMonthChange={setViewMonth}
              onSelect={handleSelect}
              disabled={(date) =>
                Boolean(
                  (lowerBound && date < lowerBound) ||
                  (upperBound && date > upperBound)
                )
              }
              classNames={{ month_caption: "hidden", nav: "hidden" }}
            />
          </CalendarPeriodPicker>
          <div className="mt-2 flex items-center justify-between border-t pt-2">
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!isTodayWithinBounds}
              onClick={() => {
                onChange(todayValue);
                setViewMonth(startOfMonth(today));
                setView("days");
                setOpen(false);
              }}
            >
              {"Today"}
            </Button>
            {!required && (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                {"Clear"}
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
