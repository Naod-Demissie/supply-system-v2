import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { InventoryNavLayout } from "@/components/inventory/InventoryNavLayout";

export default async function InventoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireActiveUser();

  return (
    <InventoryNavLayout>{children}</InventoryNavLayout>
  );
}
