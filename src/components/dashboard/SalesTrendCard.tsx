"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { useAction } from "next-safe-action/hooks";
import { Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSalesTrendAction } from "@/features/dashboard/actions";
import type {
  SalesTrendPeriod,
  SalesTrendPoint,
} from "@/features/dashboard/queries";

const SalesChart = dynamic(
  () => import("./SalesChart").then((m) => m.SalesChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[260px] w-full animate-pulse rounded-md bg-muted/40" />
    ),
  }
);

interface SalesTrendCardProps {
  initialData: SalesTrendPoint[];
  selectedWarehouseId?: string;
  scope: "system" | "branch";
}

export function SalesTrendCard({
  initialData,
  selectedWarehouseId,
  scope,
}: SalesTrendCardProps) {
  const [period, setPeriod] = useState<SalesTrendPeriod>("week");
  const [fetchedData, setFetchedData] = useState<SalesTrendPoint[] | null>(null);

  const { execute, isPending } = useAction(getSalesTrendAction, {
    onSuccess: ({ data }) => {
      if (data) {
        setFetchedData(data);
      }
    },
  });

  const handlePeriodChange = (value: string | null) => {
    if (!value) return;
    const nextPeriod = value as SalesTrendPeriod;
    setPeriod(nextPeriod);
    if (nextPeriod === "week") {
      setFetchedData(null);
    }
    execute({
      period: nextPeriod,
      warehouseId: selectedWarehouseId,
    });
  };

  const trendData = period === "week" && fetchedData === null ? initialData : (fetchedData ?? initialData);

  const periodLabels: Record<SalesTrendPeriod, string> = {
    week: "This Week",
    month: "This Month",
    quarter: "This Quarter",
  };

  const descriptionByScopeAndPeriod: Record<
    "system" | "branch",
    Record<SalesTrendPeriod, string>
  > = {
    system: {
      week: "Gross revenue generated this week across warehouses",
      month: "Gross revenue generated this month across warehouses",
      quarter: "Gross revenue generated this quarter across warehouses",
    },
    branch: {
      week: "Gross sales trend this week for this warehouse",
      month: "Gross sales trend this month for this warehouse",
      quarter: "Gross sales trend this quarter for this warehouse",
    },
  };

  return (
    <Card className="shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold">
            {"Sales Trend"}
          </CardTitle>
          <CardDescription>
            {descriptionByScopeAndPeriod[scope][period]}
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isPending && (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
          <Select value={period} onValueChange={handlePeriodChange}>
            <SelectTrigger className="h-8 w-[148px] text-xs">
              <SelectValue>{periodLabels[period]}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="week">{"This Week"}</SelectItem>
              <SelectItem value="month">{"This Month"}</SelectItem>
              <SelectItem value="quarter">{"This Quarter"}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className={isPending ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <SalesChart data={trendData} />
        </div>
      </CardContent>
    </Card>
  );
}
