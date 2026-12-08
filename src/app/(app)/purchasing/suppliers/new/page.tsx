import React from "react";
import { SupplierForm } from "@/components/purchasing/SupplierForm";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Add Supplier",
};

export default async function NewSupplierPage() {
  const user = await requireActiveUser();
  requirePermission(user, "supplier:manage");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
        <SupplierForm />
      </div>
    </div>
  );
}

