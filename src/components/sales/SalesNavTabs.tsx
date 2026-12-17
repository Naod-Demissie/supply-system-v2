"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardCheck, FileText, Receipt } from "lucide-react";
import { Can } from "@/components/shared/Can";
import { useCurrentUser } from "@/components/shared/CurrentUserContext";
import { cn } from "@/lib/utils";
import { isSalesRegisterPath } from "@/lib/sales-navigation";
import type { Permission } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";

interface SalesTab {
  key: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  roles?: Role[];
}

const TABS: SalesTab[] = [
  {
    key: "sales",
    label: "Sales",
    href: "/sales",
    icon: Receipt,
    permission: "sale:readOwn",
  },
  {
    key: "invoices",
    label: "Credit Invoices",
    href: "/sales/invoices",
    icon: FileText,
    permission: "sale:readOwn",
  },
  {
    key: "summary",
    label: "Sales Summary",
    href: "/sales/summary",
    icon: BarChart3,
    permission: "sale:read",
  },
  {
    key: "reconciliation",
    label: "Cash Reconciliation",
    href: "/sales/reconciliation",
    icon: ClipboardCheck,
    permission: "reconciliation:read",
  },
];

export function SalesNavTabs({
  deferOnPaths = [],
}: {
  deferOnPaths?: string[];
}) {
  const pathname = usePathname();
  const currentUser = useCurrentUser();

  const isSaleDetailPage =
    pathname.startsWith("/sales/") &&
    pathname.split("/").length === 3 &&
    pathname !== "/sales/invoices" &&
    pathname !== "/sales/summary" &&
    pathname !== "/sales/reconciliation" &&
    isSalesRegisterPath(pathname);

  if (deferOnPaths.includes(pathname) || isSaleDetailPage) return null;

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label="Sales navigation"
        className="flex w-full min-w-max gap-3 border-b border-stone-200 px-1 sm:gap-8 dark:border-zinc-800"
      >
        {TABS.filter(
          (tab) => !tab.roles || (currentUser && tab.roles.includes(currentUser.role))
        ).map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.key === "sales"
              ? pathname === "/sales" || pathname === "/sales/new"
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

          return (
            <Can key={tab.key} permission={tab.permission}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 px-2 pb-3 text-xs font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:outline-none sm:text-sm dark:after:bg-stone-100",
                  active
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>{tab.label}</span>
              </Link>
            </Can>
          );
        })}
      </nav>
    </div>
  );
}
