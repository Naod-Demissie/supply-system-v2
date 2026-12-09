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
  xs: "size-7",
  sm: "size-8",
  md: "size-9",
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
      <AvatarFallback className="text-[10px] font-medium leading-none">
        {getInitials(name) || "?"}
      </AvatarFallback>
    </Avatar>
  );
}
