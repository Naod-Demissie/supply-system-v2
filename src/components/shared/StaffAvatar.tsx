"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

const SIZE_CLASSES = {
  xs: "size-5 text-[9px]",
  sm: "size-6 text-[10px]",
  md: "size-7 text-xs",
} as const;

export function StaffAvatar({
  name,
  photoUrl,
  size = "sm",
  className,
}: {
  name: string;
  photoUrl?: string | null;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  return (
    <Avatar className={cn(SIZE_CLASSES[size], "shrink-0", className)}>
      <AvatarImage src={photoUrl ?? undefined} alt={name} />
      <AvatarFallback className="font-medium">
        {getInitials(name) || "?"}
      </AvatarFallback>
    </Avatar>
  );
}
