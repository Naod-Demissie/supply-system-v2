"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  ClipboardList,
  UsersRound,
  WalletCards,
} from "lucide-react";

const staffTabs = [
  { key: "staffTab", href: "/staff", icon: UsersRound },
  { key: "attendanceTab", href: "/staff/attendance", icon: CalendarDays },
  { key: "leaveTab", href: "/staff/leave", icon: ClipboardList },
  { key: "payrollTab", href: "/staff/payroll", icon: WalletCards },
] as const;

export function StaffNavigation({
  showPayroll,
}: {
  showPayroll: boolean;
}) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
  const pathname = usePathname();

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Area Navigation"}
        className="flex min-w-max gap-3 border-b border-stone-200 px-1 dark:border-zinc-800 sm:gap-8"
      >
        {staffTabs
          .filter((tab) => tab.key !== "payrollTab" || showPayroll)
          .map((tab) => {
            const Icon = tab.icon;
            const active =
              pathname === tab.href ||
              (tab.href !== "/staff" && pathname.startsWith(tab.href));

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 dark:after:bg-stone-100 sm:text-sm",
                  active
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{t(tab.key)}</span>
              </Link>
            );
          })}
      </nav>
    </div>
  );
}
