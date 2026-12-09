"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Receipt,
  DollarSign,
  ClipboardCheck,
  Landmark,
  Wallet,
} from "lucide-react";
import { Can } from "@/components/shared/Can";
import { useCurrentUser } from "@/components/shared/CurrentUserContext";
import { cn } from "@/lib/utils";
import { isSalesRegisterPath } from "@/lib/sales-navigation";
import type { Permission } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";

interface SalesTab {
  key: string;
  labelKey: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  roles?: Role[];
}

const TABS: SalesTab[] = [
  {
    key: "sales",
    labelKey: "sales",
    href: "/sales",
    icon: Receipt,
    permission: "sale:readOwn",
  },
  {
    key: "collections",
    labelKey: "salesCollections",
    href: "/sales/collections",
    icon: DollarSign,
    permission: "customer:read",
  },
  {
    key: "dayCloses",
    labelKey: "salesDayCloses",
    href: "/sales/day-closes",
    icon: ClipboardCheck,
    permission: "dayClose:read",
  },
  {
    key: "remittances",
    labelKey: "salesRemittances",
    href: "/sales/remittances",
    icon: Landmark,
    permission: "remittance:read",
  },
  {
    key: "collectPayment",
    labelKey: "collectPayment",
    href: "/sales/collections/new",
    icon: DollarSign,
    permission: "customer:collect",
  },
  {
    key: "submitRemittance",
    labelKey: "submitRemittance",
    href: "/sales/remittances/submit",
    icon: Wallet,
    permission: "remittance:submit",
    roles: [Role.SALES],
  },
  {
    key: "submitDayClose",
    labelKey: "submitDayClose",
    href: "/sales/day-close",
    icon: ClipboardCheck,
    permission: "dayClose:submit",
    roles: [Role.SALES],
  },
];

export function SalesNavTabs({
  deferOnPaths = [],
}: {
  deferOnPaths?: string[];
}) {
  const pathname = usePathname();
  const currentUser = useCurrentUser();
const tMessages: Record<string, string> = {"dashboard":"Dashboard","pos":"Point of Sale","sales":"Sales","inventory":"Inventory","catalog":"Products","purchasing":"Purchasing","reports":"Reports","expenses":"Expenses","staff":"Staff","creditAccounts":"Credit Accounts","warehouses":"Warehouses","users":"Users","settings":"Settings","import":"Import","collapseSidebar":"Collapse sidebar","expandSidebar":"Expand sidebar","orders":"Orders","products":"Products","customers":"Customers","tracking":"Live Tracking","salesCollections":"Collections","salesDayCloses":"Day Closes","salesRemittances":"Remittances","vanStock":"Inventory","vanSale":"Van Sale","routeCustomers":"Route Customers","collectPayment":"Collect Payment","submitRemittance":"Submit Remittance","submitDayClose":"Day Close","myLeave":"My Leave","salesProfile":"Sales Profile","salesNavigation":"Sales navigation"};
const t = (key: string) => tMessages[key] ?? key;
  const isSaleDetailPage =
    pathname.startsWith("/sales/") &&
    pathname.split("/").length === 3 &&
    isSalesRegisterPath(pathname);

  if (deferOnPaths.includes(pathname) || isSaleDetailPage) return null;

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Sales navigation"}
        className="flex w-full min-w-max gap-3 border-b border-stone-200 px-1 sm:gap-8 dark:border-zinc-800"
      >
        {TABS.filter(
          (tab) => !tab.roles || (currentUser && tab.roles.includes(currentUser.role))
        ).map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.key === "sales"
              ? isSalesRegisterPath(pathname)
              : (pathname === tab.href ||
                  pathname.startsWith(`${tab.href}/`)) &&
                !(
                  tab.key === "collections" &&
                  pathname === "/sales/collections/new"
                ) &&
                !(
                  tab.key === "remittances" &&
                  pathname === "/sales/remittances/submit"
                );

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
                <span>{t(tab.labelKey)}</span>
              </Link>
            </Can>
          );
        })}
      </nav>
    </div>
  );
}
