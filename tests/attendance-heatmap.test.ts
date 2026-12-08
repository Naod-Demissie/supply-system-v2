import { describe, expect, it } from "vitest";
import { fromEthiopian } from "@/lib/calendar/ethiopian";
import {
  buildAttendanceHeatmap,
  getAttendanceDayStatus,
  summarizeAttendance,
} from "@/lib/staff/attendance";

describe("staff attendance builder", () => {
  it("derives leave before stored attendance and applies weekly-off defaults", () => {
    const date = "2026-03-02";
    const status = getAttendanceDayStatus(
      date,
      new Map([[date, "ABSENT" as const]]),
      [
        {
          startDate: date,
          endDate: date,
          leaveType: {
            id: "leave-1",
            name: "Annual",
            shortCode: "A",
            color: "#16803c",
          },
        },
      ],
      ["SUNDAY"]
    );
    expect(status.status).toBe("ON_LEAVE");
    expect(status.leaveType?.shortCode).toBe("A");
    expect(
      getAttendanceDayStatus(
        "2026-03-08",
        new Map(),
        [],
        ["SUNDAY"]
      ).status
    ).toBe("DAY_OFF");
  });

  it("counts statuses and leaves unmarked dates out of attendance percentage", () => {
    const summary = summarizeAttendance([
      "PRESENT",
      "PRESENT",
      "ABSENT",
      "ON_LEAVE",
      "DAY_OFF",
      "NO_RECORD",
    ]);
    expect(summary).toEqual({
      present: 2,
      absent: 1,
      leave: 1,
      dayOff: 1,
      attendancePercent: 66.7,
      attendanceDenominator: 3,
    });
    expect(summarizeAttendance(["ON_LEAVE"]).attendancePercent).toBe(0);
  });

  it("uses Ethiopian year boundaries and includes leap-year Pagume 6", () => {
    const year2018 = buildAttendanceHeatmap({
      year: 2018,
      calendar: "ETHIOPIAN",
      locale: "en",
      records: [],
      approvedLeaves: [],
      weeklyOffDays: [],
      today: new Date("2026-11-14T00:00:00.000Z"),
    });
    expect(year2018.startDate).toBe("2025-09-11");
    expect(year2018.months).toHaveLength(13);

    const pagumeSix = fromEthiopian({ year: 2015, month: 13, day: 6 })
      .toISOString()
      .slice(0, 10);
    const leapYear = buildAttendanceHeatmap({
      year: 2015,
      calendar: "ETHIOPIAN",
      locale: "en",
      records: [{ date: pagumeSix, status: "PRESENT" }],
      approvedLeaves: [],
      weeklyOffDays: [],
      today: new Date("2026-11-14T00:00:00.000Z"),
    });
    const cell = leapYear.weeks.flat().find((item) => item?.date === pagumeSix);
    expect(cell?.status).toBe("PRESENT");
    expect(leapYear.months[12].label).toBe("Pagume");
  });

  it("shows future dates as empty regardless of marks", () => {
    const heatmap = buildAttendanceHeatmap({
      year: 2026,
      calendar: "GREGORIAN",
      locale: "en",
      records: [{ date: "2026-12-31", status: "PRESENT" }],
      approvedLeaves: [],
      weeklyOffDays: [],
      today: new Date("2026-11-14T00:00:00.000Z"),
    });
    expect(heatmap.weeks.flat().find((cell) => cell?.date === "2026-12-31")?.status)
      .toBe("NO_RECORD");
  });
});
