"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Shapes } from "lucide-react";
import { Can } from "@/components/shared/Can";
import { cn } from "@/lib/utils";

export function CatalogNavTabs() {
const tMessages: Record<string, string> = {"navigationLabel":"Catalog sections","productCatalog":"Product Catalog","shortProductCatalog":"Products","categories":"Categories"};
const t = (key: string) => tMessages[key] ?? key;
  const pathname = usePathname();

  const tabs = [
    {
      key: "productCatalog",
      shortKey: "shortProductCatalog",
      href: "/products",
      icon: Boxes,
      permission: "product:read" as const,
      active:
        pathname.endsWith("/products") ||
        (pathname.includes("/products/") && !pathname.includes("/products/categories")),
    },
    {
      key: "categories",
      shortKey: "categories",
      href: "/products/categories",
      icon: Shapes,
      permission: "category:manage" as const,
      active: pathname.includes("/products/categories"),
    },
  ];

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <nav
        aria-label={"Catalog sections"}
        className="flex w-full min-w-0 gap-2 border-b border-stone-200 px-1 dark:border-zinc-800 sm:gap-8"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Can key={tab.key} permission={tab.permission}>
              <Link
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "relative inline-flex shrink-0 items-center gap-1.5 sm:gap-2 whitespace-nowrap px-1.5 sm:px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 dark:after:bg-stone-100 sm:text-sm",
                  tab.active
                    ? "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100"
                    : "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200"
                )}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="sm:hidden">{t(tab.shortKey)}</span>
                <span className="hidden sm:inline">{t(tab.key)}</span>
              </Link>
            </Can>
          );
        })}
      </nav>
    </div>
  );
}
