import React from "react";
import { Badge } from "@/components/ui/badge";
import { Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";

export type StockStatusType =
  | "inStock"
  | "lowStock"
  | "outOfStock"
  | "expired"
  | "expiringSoon"
  | "coldChain";

export interface StatusBadgeProps {
  status: StockStatusType;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {

  switch (status) {
    case "inStock":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-transparent bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300",
            className
          )}
        >
          {label || "In Stock"}
        </Badge>
      );
    case "lowStock":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-transparent bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300",
            className
          )}
        >
          {label || "Low Stock"}
        </Badge>
      );
    case "outOfStock":
      return (
        <Badge
          variant="secondary"
          className={cn(
            "border-transparent bg-stone-500/15 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300",
            className
          )}
        >
          {label || "Out Of Stock"}
        </Badge>
      );
    case "expired":
      return (
        <Badge
          variant="destructive"
          className={cn("border-transparent", className)}
        >
          {label || "Expired"}
        </Badge>
      );
    case "expiringSoon":
      return (
        <Badge
          variant="outline"
          className={cn(
            "border-transparent bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300",
            className
          )}
        >
          {label || "Expiring Soon"}
        </Badge>
      );
    case "coldChain":
      return (
        <Badge
          variant="outline"
          className={cn(
            "inline-flex items-center gap-1 border-transparent bg-sky-500/15 text-sky-800 dark:bg-sky-500/25 dark:text-sky-300",
            className
          )}
        >
          <Snowflake className="h-3 w-3" />
          {label || "Cold Chain"}
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className={className}>
          {label}
        </Badge>
      );
  }
}
