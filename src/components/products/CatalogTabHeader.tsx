"use client";
import { PageHeader } from "@/components/shared/PageHeader";

type CatalogTabKey = "productCatalog";

export function CatalogTabHeader({ tabKey: _tabKey }: { tabKey: CatalogTabKey }) {

  return (
    <PageHeader
      title={"Title"}
      description={"Description"}
      className="w-full"
    />
  );
}
