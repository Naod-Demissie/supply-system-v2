import React from "react";
import { SupplierDetailView } from "@/components/purchasing/SupplierDetailView";
import { getSupplierDetailById } from "@/features/purchasing/queries";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Supplier Details",
};

interface SupplierDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function SupplierDetailPage({ params }: SupplierDetailPageProps) {
  const { id } = await params;
  const user = await requireActiveUser();
  requirePermission(user, "supplier:read");

  const supplier = await getSupplierDetailById(id);
  if (!supplier) {
    notFound();
  }

  return <SupplierDetailView supplier={supplier} />;
}
