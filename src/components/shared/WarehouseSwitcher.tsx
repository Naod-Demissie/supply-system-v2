"use client";

import React, { useState, useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Building2 } from "lucide-react";
import { useRouter } from "next/navigation";

export interface WarehouseOption {
  id: string;
  name: string;
  code?: string;
}

export interface WarehouseSwitcherProps {
  warehouses?: WarehouseOption[];
  canSelectAllWarehouses?: boolean;
  selectedWarehouseId?: string | null;
}

export function WarehouseSwitcher({
  warehouses = [],
  canSelectAllWarehouses = true,
  selectedWarehouseId: initialSelectedId,
}: WarehouseSwitcherProps) {
  const router = useRouter();

  // Robustly resolve whether initialSelectedId is warehouse ID or warehouse CODE
  const matchedWarehouse = warehouses.find(
    (b) => b.id === initialSelectedId || (b.code && b.code === initialSelectedId)
  );

  const activeId = matchedWarehouse
    ? matchedWarehouse.id
    : initialSelectedId === "ALL"
      ? "ALL"
      : canSelectAllWarehouses
        ? "ALL"
        : warehouses[0]?.id || "";

  const [prevActiveId, setPrevActiveId] = useState<string>(activeId);
  const [selectedId, setSelectedId] = useState<string>(activeId);
  if (prevActiveId !== activeId) {
    setPrevActiveId(activeId);
    setSelectedId(activeId);
  }
  const [isPending, startTransition] = useTransition();

  function handleSelect(id: string) {
    setSelectedId(id);
    const cookieValue = id === "ALL" ? "" : id;
    document.cookie = `active_warehouse=${cookieValue}; path=/; max-age=31536000; SameSite=Lax`;
    startTransition(() => {
      router.refresh();
    });
  }

  const currentDisplayWarehouse = warehouses.find((b) => b.id === selectedId);

  if (warehouses.length <= 1) {
    return null;
  }

  return (
    <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
      <Building2 className="hidden xs:inline-block h-4 w-4 text-muted-foreground shrink-0" />
      <Select
        value={selectedId}
        onValueChange={(val) => {
          if (val) handleSelect(val);
        }}
        disabled={isPending}
      >
        <SelectTrigger className="h-10 sm:h-8 min-h-[44px] sm:min-h-[32px] w-[105px] xs:w-[130px] sm:w-[170px] text-xs font-medium truncate">
          <SelectValue placeholder={"Select Warehouse"}>
            {selectedId === "ALL"
              ? `🌐 ${"All Warehouses"}`
              : currentDisplayWarehouse
                ? `${currentDisplayWarehouse.name} ${currentDisplayWarehouse.code ? `(${currentDisplayWarehouse.code})` : ""}`
                : "Select Warehouse"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent align="start" className="min-w-[max(var(--anchor-width,10rem),15rem)] max-w-[calc(100vw-2rem)]">
          {canSelectAllWarehouses && (
            <SelectItem value="ALL" className="text-xs font-medium">
              🌐 {"All Warehouses"}
            </SelectItem>
          )}
          {warehouses.map((b) => (
            <SelectItem key={b.id} value={b.id} className="text-xs">
              <span className="break-words">{b.name} {b.code ? `(${b.code})` : ""}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
