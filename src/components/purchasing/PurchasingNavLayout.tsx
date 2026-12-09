"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PageHeader } from "@/components/shared/PageHeader";
import { PurchasingNavTabs } from "./PurchasingNavTabs";

export function PurchasingNavLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isStandalonePage =
    /\/purchasing\/(orders\/(new|[^/]+(?:\/edit)?)|receipts\/(new|[^/]+)|invoices\/[^/]+|suppliers\/(new|[^/]+(?:\/edit)?))$/.test(
      pathname
    );

  return (
    <div className="space-y-6">
      {!isStandalonePage && (
        <>
          <PageHeader title={"Purchasing & Suppliers"} description={"Manage suppliers, purchase orders, goods receipts, invoices, and payables"} />
          <PurchasingNavTabs />
        </>
      )}
      {children}
    </div>
  );
}
