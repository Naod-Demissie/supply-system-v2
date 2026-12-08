import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface ExpiryBadgeProps {
  expiryDate: Date | string;
  alertDays?: number;
  label?: string;
  className?: string;
}

export function ExpiryBadge({
  expiryDate,
  alertDays = 90,
  label,
  className,
}: ExpiryBadgeProps) {
  const date = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  const now = new Date();

  // Difference in whole days
  const diffTime = date.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return (
      <Badge
        variant="destructive"
        className={cn("bg-red-600 text-white dark:bg-red-700", className)}
      >
        {label || "Expired"}
      </Badge>
    );
  }

  if (diffDays <= alertDays) {
    return (
      <Badge
        variant="outline"
        className={cn(
          "border-amber-500/40 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
          className
        )}
      >
        {label || "Expiring Soon"} ({diffDays}d)
      </Badge>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(
        "border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400",
        className
      )}
    >
      {label || `${diffDays}d`}
    </Badge>
  );
}
