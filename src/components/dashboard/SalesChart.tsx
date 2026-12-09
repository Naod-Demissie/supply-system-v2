"use client";

import React, { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { toEthiopian } from "@/lib/calendar/ethiopian";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import type { SalesTrendPoint } from "@/features/dashboard/queries";

interface SalesChartProps {
  data: SalesTrendPoint[];
}

export function SalesChart({ data }: SalesChartProps) {
  const calendarPref = useCalendarPreference();
  const isEthiopian = calendarPref === "ETHIOPIAN";

  const chartData = useMemo(() => {
    return (data || []).map((d) => {
      let displayDate = d.date;
      let displayFullDate = d.fullDate;

      if (isEthiopian && d.fullDate) {
        try {
          const parts = d.fullDate.split("-").map(Number);
          if (parts.length === 3) {
            const gDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
            const eth = toEthiopian(gDate);
            displayDate = `${eth.month}-${eth.day}`;
            displayFullDate = `${eth.day}/${eth.month}/${eth.year} (E.C.)`;
          }
        } catch {
          // Keep default date strings on error
        }
      }

      return {
        ...d,
        displayDate,
        displayFullDate,
      };
    });
  }, [data, isEthiopian]);

  const hasSales = chartData && chartData.some((d) => d.sales > 0);

  if (!hasSales) {
    return (
      <TableEmptyState
        title={"No sales recorded in this period"}
        className="h-[240px] w-full rounded-md border border-dashed bg-muted/20 p-6"
        description={"Completed transactions for the selected period will be visualized here."}
      />
    );
  }

  return (
    <div className="h-[240px] w-full pt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 5, right: 10, left: 10, bottom: 0 }}
        >
          <defs>
            <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.35} />
              <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
          <XAxis
            dataKey="displayDate"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickFormatter={(val) => `ETB ${val}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--popover)",
              color: "var(--popover-foreground)",
              borderRadius: "8px",
              border: "1px solid var(--border)",
              boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
              fontSize: "12px",
            }}
            formatter={(value) => [`ETB ${Number(value ?? 0).toLocaleString()}`, "Sales"]}
            labelFormatter={(_, payload) => {
              const item = payload?.[0]?.payload;
              return `${"Date"}: ${item?.displayFullDate || item?.displayDate || ""}`;
            }}
          />
          <Area
            type="monotone"
            dataKey="sales"
            stroke="var(--primary)"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#salesGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
