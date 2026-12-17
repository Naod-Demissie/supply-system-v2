"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Boxes,
  ClipboardList,
  Clock,
  PackageCheck,
  RotateCcw,
  Truck,
} from "lucide-react";
import { Role } from "@prisma/client";
import { Can } from "@/components/shared/Can";
import { useCurrentUser } from "@/components/shared/CurrentUserContext";
import { cn } from "@/lib/utils";
import type { Permission } from "@/lib/rbac/permissions";

export function InventoryNavTabs() {
const tMessages: Record<string, string> = {"navigationLabel":"Inventory sections","branchInventory":"Warehouse Inventory","adjustments":"Adjustments","transfers":"Transfers","vanStock":"Van Stock","issues":"Issues","returns":"Returns","expiryMonitor":"Expiry Monitor","lowStockMonitor":"Low Stock Monitor","physicalStockCount":"Physical Stock Count"};
const t = (key: string) => tMessages[key] ?? key;
  const pathname = usePathname();
  const currentUser = useCurrentUser();
  const isSalesRep = currentUser?.role === Role.SALES;

  const tabs = [
    {
      key: "branchInventory",
      href: "/inventory",
      icon: Boxes,
      permission: "stock:read" as const,
      active:
        pathname.endsWith("/inventory") ||
        (pathname.includes("/inventory/") &&
          ![
            "/inventory/expiry",
            "/inventory/low-stock",
            "/inventory/counts",
            "/inventory/van-stock",
            "/inventory/issues",
            "/inventory/returns",
          ].some((path) => pathname.includes(path))),
    },
    ...(isSalesRep
      ? [
          {
            key: "vanStock",
            href: "/inventory/van-stock",
            icon: Truck,
            permission: "field:access" as const,
            active: pathname.includes("/inventory/van-stock"),
          },
        ]
      : []),
    {
      key: "issues",
      href: "/inventory/issues",
      icon: PackageCheck,
      permission: "issue:read" as const,
      active: pathname.includes("/inventory/issues"),
    },
    {
      key: "returns",
      href: "/inventory/returns",
      icon: RotateCcw,
      permission: ["issue:read", "return:create", "return:count", "return:acknowledge"] satisfies Permission[],
      active: pathname.includes("/inventory/returns"),
    },
    {
      key: "expiryMonitor",
      href: "/inventory/expiry",
      icon: Clock,
      permission: "stock:read" as const,
      active: pathname.includes("/inventory/expiry"),
    },
    {
      key: "lowStockMonitor",
      href: "/inventory/low-stock",
      icon: AlertTriangle,
      permission: "stock:read" as const,
      active: pathname.includes("/inventory/low-stock"),
    },
    {
      key: "physicalStockCount",
      href: "/inventory/counts",
      icon: ClipboardList,
      permission: "stock:count" as const,
      active: pathname.includes("/inventory/counts"),
    },
  ];

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Inventory sections"}
        className="flex w-full min-w-max gap-3 border-b border-stone-200 px-1 sm:gap-8 dark:border-zinc-800"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Can key={tab.key} permission={tab.permission}>
              <Link
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 px-2 pb-3 text-xs font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:outline-none sm:text-sm dark:after:bg-stone-100",
                  tab.active
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{t(tab.key)}</span>
              </Link>
            </Can>
          );
        })}
      </nav>
    </div>
  );
}
