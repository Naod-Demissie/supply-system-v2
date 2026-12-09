"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Can } from "@/components/shared/Can";
import {
  FileText,
  PackageCheck,
  Receipt,
  CreditCard,
  Building2,
} from "lucide-react";

export function PurchasingNavTabs() {
  const pathname = usePathname();

  const tabs = [
    {
      key: "orders",
      label: "Purchase Orders",
      href: "/purchasing/orders",
      icon: FileText,
      permission: "purchase:read" as const,
    },
    {
      key: "receipts",
      label: "Goods Receipts",
      href: "/purchasing/receipts",
      icon: PackageCheck,
      permission: "purchase:read" as const,
    },
    {
      key: "invoices",
      label: "Invoices",
      href: "/purchasing/invoices",
      icon: Receipt,
      permission: "supplierInvoice:read" as const,
    },
    {
      key: "payables",
      label: "Payables",
      href: "/purchasing/payables",
      icon: CreditCard,
      permission: "supplierInvoice:read" as const,
    },
    {
      key: "suppliers",
      label: "Suppliers",
      href: "/purchasing/suppliers",
      icon: Building2,
      permission: "supplier:read" as const,
    },
  ];

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Purchasing & Suppliers"}
        className="flex min-w-max gap-3 border-b border-stone-200 px-1 dark:border-zinc-800 sm:gap-8"
      >
        {tabs.map((tab) => {
          const isActive =
            pathname.includes(tab.href) ||
            (tab.key === "orders" && pathname.endsWith("/purchasing"));
          const Icon = tab.icon;

          return (
            <Can key={tab.key} permission={tab.permission}>
              <Link
                href={tab.href}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 dark:after:bg-stone-100 sm:text-sm",
                  isActive
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </Link>
            </Can>
          );
        })}
      </nav>
    </div>
  );
}
