import { describe, expect, it } from "vitest";
import {
  toEthiopian,
  fromEthiopian,
  isEthiopianLeapYear,
  formatEthiopian,
} from "@/lib/calendar/ethiopian";
import {
  formatDateOnly,
  formatEatDateTime,
} from "@/lib/calendar/date-utils";
import { getDecadeStart, getDecadeYears } from "@/lib/calendar/periods";

describe("Ethiopian Calendar Calculations", () => {
  it("verifies known date pairs", () => {
    // Meskerem 1, 2018 EC <-> 2025-09-11
    const d1 = new Date(Date.UTC(2025, 8, 11)); // Month is 0-indexed in JS Date: 8 = Sept
    const eth1 = toEthiopian(d1);
    expect(eth1).toEqual({ year: 2018, month: 1, day: 1 });
    expect(fromEthiopian({ year: 2018, month: 1, day: 1 }).toISOString().slice(0, 10)).toBe(
      "2025-09-11"
    );

    // Meskerem 1, 2016 EC <-> 2023-09-12 (after 2015 leap year)
    const d2 = new Date(Date.UTC(2023, 8, 12));
    const eth2 = toEthiopian(d2);
    expect(eth2).toEqual({ year: 2016, month: 1, day: 1 });
    expect(fromEthiopian({ year: 2016, month: 1, day: 1 }).toISOString().slice(0, 10)).toBe(
      "2023-09-12"
    );
  });

  it("handles Pagume 6 in leap years correctly", () => {
    // 2015 EC was a leap year (2015 % 4 === 3)
    expect(isEthiopianLeapYear(2015)).toBe(true);
    expect(isEthiopianLeapYear(2016)).toBe(false);
    expect(isEthiopianLeapYear(2017)).toBe(false);
    expect(isEthiopianLeapYear(2018)).toBe(false);
    expect(isEthiopianLeapYear(2019)).toBe(true);

    // Pagume 6, 2015 EC corresponds to 2023-09-11
    const pagume6 = new Date(Date.UTC(2023, 8, 11));
    const ethPagume6 = toEthiopian(pagume6);
    expect(ethPagume6).toEqual({ year: 2015, month: 13, day: 6 });
    expect(fromEthiopian({ year: 2015, month: 13, day: 6 }).toISOString().slice(0, 10)).toBe(
      "2023-09-11"
    );

    // Pagume 5, 2015 EC corresponds to 2023-09-10
    const pagume5 = new Date(Date.UTC(2023, 8, 10));
    expect(toEthiopian(pagume5)).toEqual({ year: 2015, month: 13, day: 5 });
  });

  it("handles non-leap year Pagume (5 days)", () => {
    // 2016 EC was non-leap: Pagume 5, 2016 <-> 2024-09-10
    const pagume5NonLeap = new Date(Date.UTC(2024, 8, 10));
    expect(toEthiopian(pagume5NonLeap)).toEqual({ year: 2016, month: 13, day: 5 });

    // Meskerem 1, 2017 <-> 2024-09-11
    const meskerem1Next = new Date(Date.UTC(2024, 8, 11));
    expect(toEthiopian(meskerem1Next)).toEqual({ year: 2017, month: 1, day: 1 });
  });

  it("converts correctly across Gregorian leap day and Ethiopian New Year", () => {
    const gregorianLeapDay = new Date(Date.UTC(2024, 1, 29));
    expect(toEthiopian(gregorianLeapDay)).toEqual({
      year: 2016,
      month: 6,
      day: 21,
    });
    expect(
      fromEthiopian({ year: 2016, month: 6, day: 21 }).toISOString().slice(0, 10)
    ).toBe("2024-02-29");

    const nextEthiopianNewYear = new Date(Date.UTC(2024, 8, 11));
    expect(toEthiopian(nextEthiopianNewYear)).toEqual({
      year: 2017,
      month: 1,
      day: 1,
    });
    expect(
      fromEthiopian({ year: 2017, month: 1, day: 1 }).toISOString().slice(0, 10)
    ).toBe("2024-09-11");
  });

  it("preserves round-trip consistency across 500 consecutive dates", () => {
    // Test from 2024-01-01 through ~mid 2025
    const base = new Date(Date.UTC(2024, 0, 1));
    for (let i = 0; i < 500; i++) {
      const current = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
      const eth = toEthiopian(current);
      const roundTrip = fromEthiopian(eth);
      expect(roundTrip.toISOString().slice(0, 10)).toBe(current.toISOString().slice(0, 10));
    }
  });

  it("formats dates with local month names (en, am)", () => {
    const d = new Date(Date.UTC(2025, 8, 11)); // Meskerem 1, 2018
    expect(formatEthiopian(d, "en", "long")).toBe("01 Meskerem 2018 EC");
    expect(formatEthiopian(d, "am", "long")).toBe("01 መስከረም 2018 EC");
    expect(formatEthiopian(d, "en", "short")).toBe("01/01/2018");
  });

  it("rejects invalid Ethiopian and Gregorian dates instead of rolling over", () => {
    expect(() =>
      fromEthiopian({ year: 2016, month: 13, day: 6 })
    ).toThrow(RangeError);
    expect(() => fromEthiopian({ year: 2018, month: 14, day: 1 })).toThrow(
      RangeError
    );
    expect(() => toEthiopian(new Date(Number.NaN))).toThrow(RangeError);
  });

  it("formats the same date and EAT instant in either selected calendar", () => {
    const date = new Date(Date.UTC(2025, 8, 11));
    expect(
      formatDateOnly(date, { calendar: "GREGORIAN", style: "short" })
    ).toBe("2025-09-11");
    expect(
      formatDateOnly(date, { calendar: "ETHIOPIAN", style: "short" })
    ).toBe("01/01/2018");

    const instant = new Date("2025-09-10T22:00:00.000Z");
    expect(
      formatEatDateTime(instant, false, {
        calendar: "ETHIOPIAN",
      })
    ).toBe("01/01/2018 01:00:00");
  });
});

describe("Calendar picker year navigation", () => {
  it("shows a ten-year range containing the selected year", () => {
    expect(getDecadeStart(2026)).toBe(2020);
    expect(getDecadeYears(2026)).toEqual([
      2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029,
    ]);

    expect(getDecadeStart(2018)).toBe(2010);
    expect(getDecadeYears(2018)).toEqual([
      2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019,
    ]);
  });
});
