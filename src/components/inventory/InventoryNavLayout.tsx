"use client";

import type { ReactNode } from "react";

export function InventoryNavLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}
