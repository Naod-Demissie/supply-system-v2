"use client";
import { PageHeader } from "@/components/shared/PageHeader";

type CatalogTabKey = "productCatalog";

export function CatalogTabHeader({ tabKey: _tabKey }: { tabKey: CatalogTabKey }) {

  return (
    <PageHeader
      title={"Product Catalog"}
      description={"Manage food products, multi-unit packaging, pricing, barcodes, and storage details"}
      className="w-full"
    />
  );
}
