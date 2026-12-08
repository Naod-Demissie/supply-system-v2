"use client";

import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function TableRowActions({ children }: { children: ReactNode }) {

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={"Actions"}
        title={"Actions"}
        className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring mx-auto flex h-8 w-8 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuLabel>{"Actions"}</DropdownMenuLabel>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
