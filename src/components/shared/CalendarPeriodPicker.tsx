"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDecadeStart, getDecadeYears } from "@/lib/calendar/periods";
import { cn } from "@/lib/utils";

export type CalendarPickerView = "days" | "months" | "years";

export interface CalendarMonthOption {
  value: number;
  label: string;
  disabled?: boolean;
}

interface CalendarPeriodPickerProps {
  view: CalendarPickerView;
  year: number;
  yearLabel: string;
  monthLabel: string;
  monthOptions: CalendarMonthOption[];
  selectedMonth: number;
  minYear: number;
  maxYear: number;
  canNavigatePrevious: boolean;
  canNavigateNext: boolean;
  labels: {
    previousMonth: string;
    nextMonth: string;
    previousYear: string;
    nextYear: string;
    previousDecade: string;
    nextDecade: string;
    chooseMonth: string;
    chooseYear: string;
  };
  onNavigate: (direction: -1 | 1) => void;
  onOpenMonths: () => void;
  onOpenYears: () => void;
  onSelectMonth: (month: number) => void;
  onSelectYear: (year: number) => void;
  children: ReactNode;
}

export function CalendarPeriodPicker({
  view,
  year,
  yearLabel,
  monthLabel,
  monthOptions,
  selectedMonth,
  minYear,
  maxYear,
  canNavigatePrevious,
  canNavigateNext,
  labels,
  onNavigate,
  onOpenMonths,
  onOpenYears,
  onSelectMonth,
  onSelectYear,
  children,
}: CalendarPeriodPickerProps) {
  const decadeStart = getDecadeStart(year);
  const decadeYears = getDecadeYears(year);
  const previousLabel =
    view === "days"
      ? labels.previousMonth
      : view === "months"
        ? labels.previousYear
        : labels.previousDecade;
  const nextLabel =
    view === "days"
      ? labels.nextMonth
      : view === "months"
        ? labels.nextYear
        : labels.nextDecade;

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between border-b pb-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={previousLabel}
          disabled={!canNavigatePrevious}
          onClick={() => onNavigate(-1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <div className="flex items-center justify-center gap-1">
          {view === "years" ? (
            <span className="px-2 text-sm font-medium">
              {decadeStart} - {decadeStart + 9}
            </span>
          ) : (
            <>
              {view === "days" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={labels.chooseMonth}
                  onClick={onOpenMonths}
                  className="h-7 px-1 text-sm font-medium"
                >
                  {monthLabel}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={labels.chooseYear}
                onClick={onOpenYears}
                className="h-7 px-1 text-sm font-medium"
              >
                {yearLabel}
              </Button>
            </>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={nextLabel}
          disabled={!canNavigateNext}
          onClick={() => onNavigate(1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {view === "years" ? (
        <div className="grid grid-cols-2 gap-1">
          {decadeYears.map((candidateYear) => (
            <Button
              key={candidateYear}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={candidateYear === year}
              disabled={candidateYear < minYear || candidateYear > maxYear}
              onClick={() => onSelectYear(candidateYear)}
              className={cn(
                "h-9",
                candidateYear === year && "bg-primary/10 text-primary"
              )}
            >
              {candidateYear}
            </Button>
          ))}
        </div>
      ) : view === "months" ? (
        <div className="grid grid-cols-3 gap-1">
          {monthOptions.map((month) => (
            <Button
              key={month.value}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={month.value === selectedMonth}
              disabled={month.disabled}
              onClick={() => onSelectMonth(month.value)}
              className={cn(
                "h-9 whitespace-normal break-words px-1 text-xs leading-tight",
                month.value === selectedMonth &&
                  "bg-primary/10 text-primary"
              )}
            >
              {month.label}
            </Button>
          ))}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
