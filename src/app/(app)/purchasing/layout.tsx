import React from "react";
import { requireActiveUser } from "@/lib/auth/session";
import { PurchasingNavLayout } from "@/components/purchasing/PurchasingNavLayout";

export default async function PurchasingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireActiveUser();
  return <PurchasingNavLayout>{children}</PurchasingNavLayout>;
}
