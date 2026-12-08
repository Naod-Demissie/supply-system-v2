"use client";
import { PageHeader } from "@/components/shared/PageHeader";

export type InventoryTabKey =
  | "branchInventory"
  | "vanStock"
  | "expiryMonitor"
  | "lowStockMonitor"
  | "physicalStockCount"
  | "issuesReturns";

export function InventoryTabHeader({ tabKey }: { tabKey: InventoryTabKey }) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

  return (
    <PageHeader
      title={
        tabKey === "issuesReturns"
          ? "Title"
          : tabKey === "vanStock"
            ? "Title"
            : t(`tabs.${tabKey}`)
      }
      className="w-full"
      description={
        tabKey === "branchInventory"
          ? "Description"
          : tabKey === "issuesReturns"
            ? "Description"
            : tabKey === "vanStock"
              ? "Description"
              : t(`tabDescriptions.${tabKey}`)
      }
    />
  );
}
