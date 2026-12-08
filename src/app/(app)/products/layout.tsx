import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { CatalogNavLayout } from "@/components/products/CatalogNavLayout";

export default async function CatalogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireActiveUser();

  return <CatalogNavLayout>{children}</CatalogNavLayout>;
}
