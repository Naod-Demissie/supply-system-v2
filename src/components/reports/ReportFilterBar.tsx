"use client";

import { useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { FileSpreadsheet, FileText } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";

interface WarehouseOption {
  id: string;
  name: string;
  code: string;
}

interface ReportFilterBarProps {
  reportType: string;
  warehouses: WarehouseOption[];
  currentBranchId?: string;
  canSelectAllWarehouses: boolean;
  date?: string;
  dateFrom?: string;
  dateTo?: string;
  alertDays?: number;
  showDateFilter?: boolean;
  showAlertDaysFilter?: boolean;
}

export function ReportFilterBar({
  reportType,
  warehouses,
  currentBranchId = "ALL",
  canSelectAllWarehouses,
  date = "",
  dateFrom = "",
  dateTo = "",
  alertDays = 90,
  showDateFilter = false,
  showAlertDaysFilter = false,
}: ReportFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const updateFilters = (updates: Record<string, string | null | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    ["warehouseId", "date", "dateFrom", "dateTo", "alertDays"].forEach((key) =>
      params.delete(key)
    );
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname);
    });
  };

  const hasFilters = [
    "warehouseId",
    "date",
    "dateFrom",
    "dateTo",
    "alertDays",
  ].some((key) => Boolean(searchParams.get(key)));

  const getExportUrl = (format: "excel" | "pdf") => {
    const params = new URLSearchParams();
    params.set("format", format);
    if (currentBranchId) params.set("warehouseId", currentBranchId);
    if (date) params.set("date", date);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    if (showAlertDaysFilter && alertDays) {
      params.set("alertDays", String(alertDays));
    }
    return `/api/export/${reportType}?${params.toString()}`;
  };

  const matchedWarehouse = warehouses.find(
    (b) => b.id === currentBranchId || b.code === currentBranchId
  );
  const activeBranchValue = matchedWarehouse
    ? matchedWarehouse.id
    : currentBranchId === "ALL"
      ? "ALL"
      : currentBranchId;

  return (
    <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
        {/* Warehouse Select (hidden when only 1 warehouse) */}
        {warehouses.length > 1 && (
          <div className="w-full sm:w-60">
            <Select
              value={activeBranchValue}
              onValueChange={(val) => updateFilters({ warehouseId: val ?? undefined })}
              disabled={isPending}
            >
              <SelectTrigger className="h-9 w-full text-xs border border-input bg-card shadow-2xs">
                <SelectValue placeholder={"Select Warehouse"}>
                  {activeBranchValue === "ALL"
                    ? "All Warehouses"
                    : matchedWarehouse
                      ? `${matchedWarehouse.name} (${matchedWarehouse.code})`
                      : "Select Warehouse"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {canSelectAllWarehouses && (
                  <SelectItem value="ALL" className="text-xs font-semibold">
                    {"All Warehouses"}
                  </SelectItem>
                )}
                {warehouses.map((b) => (
                  <SelectItem key={b.id} value={b.id} className="text-xs">
                    {b.name} ({b.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Date Filter (Range & Date Picker) */}
        {showDateFilter && (
          <div className="w-full sm:w-auto">
            <DateFilterDropdown
              date={date}
              dateFrom={dateFrom}
              dateTo={dateTo}
              onChange={(updates) => updateFilters(updates)}
              selectClassName="h-9"
              pickerClassName="h-9"
              disabled={isPending}
            />
          </div>
        )}

        {/* Alert Window Filter */}
        {showAlertDaysFilter && (
          <div className="w-full sm:w-40">
            <Select
              value={String(alertDays)}
              onValueChange={(val) =>
                updateFilters({ alertDays: val ?? undefined })
              }
              disabled={isPending}
            >
              <SelectTrigger className="h-9 w-full border border-input bg-card text-xs shadow-2xs">
                <SelectValue placeholder={"Alert Window"}>
                  {String(alertDays) === "30"
                    ? "30 Days"
                    : String(alertDays) === "60"
                      ? "60 Days"
                      : String(alertDays) === "180"
                        ? "180 Days (6 mos)"
                        : String(alertDays) === "365"
                          ? "365 Days (1 yr)"
                          : "90 Days (Default)"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30" className="text-xs">
                  {"30 Days"}
                </SelectItem>
                <SelectItem value="60" className="text-xs">
                  {"60 Days"}
                </SelectItem>
                <SelectItem value="90" className="text-xs">
                  {"90 Days (Default)"}
                </SelectItem>
                <SelectItem value="180" className="text-xs">
                  {"180 Days (6 mos)"}
                </SelectItem>
                <SelectItem value="365" className="text-xs">
                  {"365 Days (1 yr)"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full sm:w-auto"
            onClick={clearFilters}
            disabled={isPending}
          >
            {"Clear filters"}
          </Button>
        )}
      </div>

      {/* Export Buttons */}
      <div className="grid grid-cols-1 gap-2 w-full sm:flex sm:w-auto sm:items-center sm:shrink-0 sm:ml-auto">
        <a
          href={getExportUrl("excel")}
          download
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
          })}
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
          <span>{"Export Excel"}</span>
        </a>

        <a
          href={getExportUrl("pdf")}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({
            variant: "outline",
            size: "sm",
            className:
              "flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 text-xs font-semibold border-primary/60 bg-card hover:border-primary hover:bg-primary/10 shadow-xs text-foreground",
          })}
        >
          <FileText className="h-4 w-4 text-rose-600" />
          <span>{"Export PDF"}</span>
        </a>
      </div>
    </div>
  );
}
