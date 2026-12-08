"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import type { AttendanceHeatmap, HeatmapCell } from "@/lib/staff/attendance";

interface StaffAttendanceHeatmapProps {
  employeeId: string;
  year: number;
  calendar: "ETHIOPIAN" | "GREGORIAN";
  locale: "en" | "am";
  heatmap: AttendanceHeatmap;
  leaveTypes: Array<{
    id: string;
    name: string;
    shortCode: string;
    color: string;
  }>;
}

const DAYS_ORDER = [
  { key: "SUN", label: "Sun", visible: false },
  { key: "MON", label: "Mon", visible: true },
  { key: "TUE", label: "Tue", visible: false },
  { key: "WED", label: "Wed", visible: true },
  { key: "THU", label: "Thu", visible: false },
  { key: "FRI", label: "Fri", visible: true },
  { key: "SAT", label: "Sat", visible: false },
] as const;

export function StaffAttendanceHeatmap({
  employeeId,
  year,
  calendar,
  locale,
  heatmap,
  leaveTypes,
}: StaffAttendanceHeatmapProps) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
  const router = useRouter();
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);

  function chooseYear(value: string) {
    router.push(`/staff/${employeeId}?year=${value}&tab=attendance`);
  }

  const show = (el: HTMLElement, text: string) => {
    const r = el.getBoundingClientRect();
    setTip({ x: r.left + r.width / 2, y: r.top - 6, text });
  };

  const describeCell = (cell: HeatmapCell) => {
    const greg = formatDateOnly(cell.date, { calendar: "GREGORIAN" });
    const eth = formatDateOnly(cell.date, { calendar: "ETHIOPIAN" });

    if (cell.status === "ON_LEAVE") {
      const typeName = cell.leaveType
        ? getLocalizedLeaveTypeName(cell.leaveType, t)
        : "Leave Tab";
      return `${greg} (${eth}) · ${"On Leave"}: ${typeName}`;
    }

    return `${greg} (${eth}) · ${t(`attendanceStatus.${cell.status}`)}`;
  };

  // Total number of weeks in the heatmap grid
  const totalWeeks = Math.max(1, heatmap.weeks.length);

  // Month headers with horizontal percentage offset to scale with full card width
  const monthLabels = useMemo(() => {
    return heatmap.months.map((m) => {
      const raw = m.label;
      const short = raw.length > 4 ? raw.slice(0, 3) : raw;
      return {
        label: short,
        weekIndex: m.weekIndex,
        leftPct: (m.weekIndex / totalWeeks) * 100,
      };
    });
  }, [heatmap.months, totalWeeks]);

  return (
    <div className="space-y-5 font-sans">
      {/* Top Bar: Year selector and quick metric status dots */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Label htmlFor="attendance-year" className="text-xs font-medium text-muted-foreground">
            {"Calendar Year"}
          </Label>
          <Select
            value={String(year)}
            onValueChange={(val) => {
              if (val) chooseYear(val);
            }}
          >
            <SelectTrigger
              id="attendance-year"
              className="h-9 min-w-[120px] text-xs font-medium"
            >
              <SelectValue>{year}</SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {Array.from({ length: 8 }, (_, index) => year - index).map(
                (value) => (
                  <SelectItem key={value} value={String(value)} className="text-xs">
                    {value}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <LegendDot color="#39d353" label={"PRESENT"} />
          <LegendDot color="#f85149" label={"ABSENT"} />
          {leaveTypes.map((type) => (
            <LegendDot
              key={type.id}
              color={type.color || "#38bdf8"}
              label={getLocalizedLeaveTypeName(type, t)}
            />
          ))}
          <LegendDot color="#484f58" label={"DAY OFF"} />
          <LegendDot color="#21262d" border label={"NO RECORD"} />
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <MetricCard
          label={"PRESENT"}
          value={heatmap.summary.present}
        />
        <MetricCard
          label={"ABSENT"}
          value={heatmap.summary.absent}
        />
        <MetricCard
          label={"Leave Tab"}
          value={heatmap.summary.leave}
        />
        <MetricCard
          label={"DAY OFF"}
          value={heatmap.summary.dayOff}
        />
        <MetricCard
          label={"Attendance Percent"}
          value={`${heatmap.summary.attendancePercent}%`}
        />
      </div>

      {/* GitHub-style Contribution Graph Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-[#30363d] dark:bg-[#0d1117]">
        {/* Graph Heading */}
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-normal tracking-tight text-zinc-900 dark:text-[#e6edf3]">
            {`Present Days In Year (${heatmap.summary.present} ${year})`}
          </h2>
          <span className="text-xs text-zinc-500 dark:text-[#7d8590]">
            {heatmap.startDate} – {heatmap.endDate}
          </span>
        </div>

        {/* Responsive Full-Width Graph Area */}
        <div className="w-full overflow-x-auto pb-3 pt-1">
          <div className="w-full min-w-[700px] flex flex-col select-none">
            {/* Month Headers Row (aligned with weeks grid) */}
            <div
              className="grid gap-[2px] sm:gap-[3px] mb-1.5 items-end"
              style={{
                gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))`,
              }}
            >
              <div />
              <div
                className="relative h-4 text-[10px] font-normal text-zinc-500 dark:text-[#7d8590]"
                style={{ gridColumn: `2 / span ${totalWeeks}` }}
              >
                {monthLabels.map((m, idx) => (
                  <span
                    key={idx}
                    className="absolute top-0 whitespace-nowrap"
                    style={{ left: `${m.leftPct}%` }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Main Heatmap Grid: Day labels (col 1) + Week Columns (cols 2..totalWeeks+1) sharing the exact same 7 row tracks */}
            <div
              className="grid grid-flow-col grid-rows-7 gap-[2px] sm:gap-[3px] w-full items-center"
              style={{
                gridTemplateColumns: `28px repeat(${totalWeeks}, minmax(0, 1fr))`,
              }}
              role="grid"
              aria-readonly="true"
            >
              {/* Column 1: Day of Week Labels */}
              {DAYS_ORDER.map((d) => (
                <div
                  key={d.key}
                  className="flex items-center justify-start pr-1 text-[10px] leading-none text-zinc-500 dark:text-[#7d8590]"
                  style={{ visibility: d.visible ? "visible" : "hidden" }}
                >
                  {t(`weekdayShort.${d.key}`)}
                </div>
              ))}

              {/* Columns 2..totalWeeks+1: Week Cells */}
              {heatmap.weeks.map((week, wIdx) =>
                week.map((cell, dIdx) => {
                  if (!cell) {
                    return (
                      <div
                        key={`empty-${wIdx}-${dIdx}`}
                        className="w-full aspect-square rounded-[2px] opacity-0 pointer-events-none"
                        aria-hidden="true"
                      />
                    );
                  }

                  const text = describeCell(cell);
                  const isLeave = cell.status === "ON_LEAVE";
                  const customBg = isLeave && cell.leaveType?.color ? cell.leaveType.color : undefined;

                  // Visual styling matching GitHub contribution graph
                  let cellBgClass =
                    "bg-[#ebedf0] border border-black/5 dark:bg-[#161b22] dark:border-[#30363d]/60";
                  if (cell.status === "PRESENT") {
                    cellBgClass =
                      "bg-[#2da44e] border border-[#2da44e] dark:bg-[#39d353] dark:border-[#39d353]";
                  } else if (cell.status === "ABSENT") {
                    cellBgClass =
                      "bg-[#cf222e] border border-[#cf222e] dark:bg-[#f85149] dark:border-[#f85149]";
                  } else if (cell.status === "DAY_OFF") {
                    cellBgClass =
                      "bg-[#d0d7de] border border-black/5 dark:bg-[#21262d] dark:border-[#30363d]/40";
                  } else if (cell.status === "ON_LEAVE") {
                    cellBgClass =
                      "bg-[#0969da] border border-[#0969da] dark:bg-[#38bdf8] dark:border-[#38bdf8]";
                  }

                  return (
                    <div
                      key={cell.date}
                      role="gridcell"
                      tabIndex={0}
                      aria-label={text}
                      style={customBg ? { backgroundColor: customBg, borderColor: customBg } : undefined}
                      className={`w-full aspect-square rounded-[2px] cursor-pointer transition-transform duration-75 hover:scale-125 hover:z-20 ${cellBgClass}`}
                      onMouseEnter={(e) => show(e.currentTarget, text)}
                      onMouseLeave={() => setTip(null)}
                      onFocus={(e) => show(e.currentTarget, text)}
                      onBlur={() => setTip(null)}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer: Learn more / details & status legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-[#21262d] dark:text-[#7d8590]">
          <div className="flex items-center gap-2">
            <span>{"Attendance Percent"}:</span>
            <span className="font-medium text-zinc-900 dark:text-[#e6edf3]">
              {heatmap.summary.attendancePercent}%
            </span>
            <span className="text-zinc-300 dark:text-[#30363d]">·</span>
            <span>
              {heatmap.summary.present + heatmap.summary.absent} {"Days"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px]">Less</span>
            <div className="flex items-center gap-1">
              <span
                className="size-[10px] rounded-[2px] bg-[#ebedf0] border border-black/5 dark:bg-[#161b22] dark:border-[#30363d]/60"
                title={"NO RECORD"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#d0d7de] border border-black/5 dark:bg-[#21262d] dark:border-[#30363d]/40"
                title={"DAY OFF"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#0969da] border border-[#0969da] dark:bg-[#38bdf8] dark:border-[#38bdf8]"
                title={"Leave Tab"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#cf222e] border border-[#cf222e] dark:bg-[#f85149] dark:border-[#f85149]"
                title={"ABSENT"}
              />
              <span
                className="size-[10px] rounded-[2px] bg-[#2da44e] border border-[#2da44e] dark:bg-[#39d353] dark:border-[#39d353]"
                title={"PRESENT"}
              />
            </div>
            <span className="text-[11px]">More</span>
          </div>
        </div>
      </div>

      {/* Floating Tooltip */}
      {tip && (
        <div
          className="fixed z-50 pointer-events-none -translate-x-1/2 -translate-y-full rounded-md bg-[#1f2328] px-2.5 py-1.5 text-[11px] font-medium text-white shadow-xl whitespace-nowrap dark:bg-[#6e7681]"
          style={{ left: tip.x, top: tip.y }}
          role="tooltip"
        >
          {tip.text}
          <div className="absolute left-1/2 top-full -ml-1 border-4 border-transparent border-t-[#1f2328] dark:border-t-[#6e7681]" />
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-card p-4 shadow-2xs dark:border-[#30363d]">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function LegendDot({
  color,
  label,
  border = false,
}: {
  color: string;
  label: string;
  border?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium">
      <span
        className={`size-2.5 rounded-[2px] shrink-0 ${
          border ? "border border-zinc-300 dark:border-zinc-600" : ""
        }`}
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
