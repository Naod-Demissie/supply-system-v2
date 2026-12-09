"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Role } from "@prisma/client";
import { cn } from "@/lib/utils";
import {
  TrendingUp,
  DollarSign,
  Package,
  AlertTriangle,
  Clock,
  FileText,
  CreditCard,
} from "lucide-react";

interface ReportsNavTabsProps {
  userRole: Role;
  locale: string;
}

interface TabItem {
  id: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

export function ReportsNavTabs({ userRole, locale }: ReportsNavTabsProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.toString();

  const allTabs: TabItem[] = [
    {
      id: "sales",
      href: `/${locale}/reports/sales`,
      label: "Sales",
      icon: TrendingUp,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT],
    },
    {
      id: "profit",
      href: `/${locale}/reports/profit`,
      label: "Profit & Loss",
      icon: DollarSign,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT],
    },
    {
      id: "valuation",
      href: `/${locale}/reports/valuation`,
      label: "Stock Valuation",
      icon: Package,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT, Role.STORE_KEEPER],
    },
    {
      id: "expiry",
      href: `/${locale}/reports/expiry`,
      label: "Expiry Risk",
      icon: Clock,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.STORE_KEEPER],
    },
    {
      id: "low-stock",
      href: `/${locale}/reports/low-stock`,
      label: "Low Stock",
      icon: AlertTriangle,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.STORE_KEEPER],
    },
    {
      id: "payables",
      href: `/${locale}/reports/payables`,
      label: "Supplier Payables",
      icon: FileText,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT],
    },
    {
      id: "credit",
      href: `/${locale}/reports/credit`,
      label: "Credit Receivables",
      icon: CreditCard,
      roles: [Role.SYSTEM_ADMIN, Role.ADMIN, Role.ACCOUNTANT],
    },
  ];

  const visibleTabs = allTabs.filter((tab) => tab.roles.includes(userRole));

  return (
    <div className="mb-6 overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Reports & Analytics"}
        className="flex min-w-max gap-3 border-b border-stone-200 px-1 sm:gap-8 dark:border-zinc-800"
      >
        {visibleTabs.map((tab) => {
          const isActive = pathname.endsWith(`/reports/${tab.id}`);
          const Icon = tab.icon;
          const href = currentQuery ? `${tab.href}?${currentQuery}` : tab.href;
          return (
            <Link
              key={tab.id}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-2 px-2 pb-3 text-xs font-medium whitespace-nowrap transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:outline-none sm:text-sm dark:after:bg-stone-100",
                isActive
                  ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                  : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
