import React from "react";
import { SupplierForm } from "@/components/purchasing/SupplierForm";
import { getSupplierById } from "@/features/purchasing/queries";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Edit Supplier",
};

interface EditSupplierPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditSupplierPage({
  params,
}: EditSupplierPageProps) {
  const { id } = await params;
  const user = await requireActiveUser();
  requirePermission(user, "supplier:manage");

  const supplier = await getSupplierById(id);
  if (!supplier) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
        <SupplierForm
          isEdit
          initialData={{
            id: supplier.id,
            name: supplier.name,
            contactPerson: supplier.contactPerson,
            phone: supplier.phone,
            email: supplier.email,
            tin: supplier.tin,
            address: supplier.address,
            paymentTermsDays: supplier.paymentTermsDays,
            isActive: supplier.isActive,
          }}
        />
      </div>
    </div>
  );
}

