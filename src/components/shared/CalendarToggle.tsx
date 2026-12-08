"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "lucide-react";
import {
  setCalendarPreference,
  useCalendarPreference,
} from "./useCalendarPreference";

export interface CalendarToggleProps {
  initialPref?: "ETHIOPIAN" | "GREGORIAN";
}

export function CalendarToggle({ initialPref = "ETHIOPIAN" }: CalendarToggleProps) {
  const pref = useCalendarPreference(initialPref);

  function toggle() {
    const next = pref === "ETHIOPIAN" ? "GREGORIAN" : "ETHIOPIAN";
    setCalendarPreference(next);
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      className="h-10 sm:h-8 min-h-[44px] sm:min-h-[32px] gap-1.5 px-2.5 sm:px-2 text-xs font-medium"
      title={`Current: ${pref === "ETHIOPIAN" ? "Ethiopian" : "Gregorian"}. Click to toggle.`}
      aria-label="Toggle Ethiopian or Gregorian calendar display"
    >
      <Calendar className="h-4 w-4 text-muted-foreground" />
      <span className="hidden lg:inline">
        {pref === "ETHIOPIAN" ? "Ethiopian" : "Gregorian"}
      </span>
      <span className="rounded bg-muted px-1 py-0.5 text-[10px] font-semibold text-muted-foreground">
        {pref === "ETHIOPIAN" ? "EC" : "GC"}
      </span>
    </Button>
  );
}
