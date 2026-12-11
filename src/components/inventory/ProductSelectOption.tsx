"use client";

import Image from "next/image";
import { Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ProductSelectOptionProps {
  name: string;
  imageUrl?: string | null;
  brandName?: string | null;
  size?: string | null;
  suffix?: string;
  avatarSize?: "sm" | "md";
  className?: string;
}

/**
 * Shared product option row with thumbnail image, size, and brand badge
 * for inventory forms (opening stock, stock adjustment, stock write-off).
 */
export function ProductSelectOption({
  name,
  imageUrl,
  brandName,
  size,
  suffix,
  avatarSize = "sm",
  className,
}: ProductSelectOptionProps) {
  const boxClass = avatarSize === "md" ? "size-10" : "size-6";
  const iconClass = avatarSize === "md" ? "size-4" : "size-3.5";
  const imgSizes = avatarSize === "md" ? "40px" : "24px";

  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className={cn(
          "bg-muted/40 relative shrink-0 overflow-hidden rounded-md border",
          boxClass
        )}
      >
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            unoptimized
            sizes={imgSizes}
            className="object-cover"
          />
        ) : (
          <span className="text-muted-foreground flex h-full w-full items-center justify-center">
            <Package className={cn("opacity-40", iconClass)} />
          </span>
        )}
      </span>
      <span className="truncate font-medium">
        {name}
        {size ? ` (${size})` : ""}
        {suffix ? ` ${suffix}` : ""}
      </span>
      {brandName && (
        <Badge variant="secondary" className="shrink-0 text-[10px] font-medium">
          {brandName}
        </Badge>
      )}
    </span>
  );
}
