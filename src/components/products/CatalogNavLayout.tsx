"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CatalogNavTabs } from "@/components/products/CatalogNavTabs";
import { CatalogTabHeader } from "@/components/products/CatalogTabHeader";

export function CatalogNavLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isCategoriesPage = pathname.endsWith("/products/categories");
  const isStandalonePage =
    /\/products\/(new|labels|[^/]+(?:\/edit)?)$/.test(pathname) &&
    !pathname.endsWith("/products/categories");
  const tabKey = pathname.endsWith("/products") ? "productCatalog" : null;

  return (
    <div className="w-full space-y-6">
      {!isStandalonePage && tabKey && <CatalogTabHeader tabKey={tabKey} />}
      {!isStandalonePage && !isCategoriesPage && <CatalogNavTabs />}
      {children}
    </div>
  );
}
