"use client";

import { useSyncExternalStore } from "react";

export type CalendarPreference = "ETHIOPIAN" | "GREGORIAN";

function isCalendarPreference(value: string | undefined): value is CalendarPreference {
  return value === "ETHIOPIAN" || value === "GREGORIAN";
}

function readCalendarPreferenceCookie(): CalendarPreference | undefined {
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith("supply_calendar="))
    ?.slice("supply_calendar=".length);

  return isCalendarPreference(value) ? value : undefined;
}

export function setCalendarPreference(preference: CalendarPreference): void {
  document.cookie = `supply_calendar=${preference}; path=/; max-age=31536000; SameSite=Lax`;
  window.dispatchEvent(
    new CustomEvent<CalendarPreference>("calendar-pref-changed", {
      detail: preference,
    })
  );
}

function subscribeToCalendarPreference(onChange: () => void): () => void {
  window.addEventListener("calendar-pref-changed", onChange);
  return () =>
    window.removeEventListener("calendar-pref-changed", onChange);
}

function getCalendarPreferenceSnapshot(): CalendarPreference {
  return readCalendarPreferenceCookie() ?? "ETHIOPIAN";
}

export function useCalendarPreference(
  initialPreference: CalendarPreference = "ETHIOPIAN"
): CalendarPreference {
  return useSyncExternalStore(
    subscribeToCalendarPreference,
    getCalendarPreferenceSnapshot,
    () => initialPreference
  );
}
