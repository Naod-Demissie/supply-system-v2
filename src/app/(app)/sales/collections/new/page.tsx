import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { SalesCollectionSubmitClient } from "@/components/sales/SalesCollectionSubmitClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";

export default async function SalesCollectionNewPage() {
  const user = await requireActiveUser();
  requirePermission(user, "customer:collect");
  const customers = await db.customer.findMany({
    where: { ...(await getFieldCustomerWhere(user.id)), balance: { gt: 0 } },
    orderBy: { businessName: "asc" },
    select: { id: true, businessName: true, balance: true },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Collect Customer Payment"}
        description={"Record payment for an outstanding customer balance."}
      />
      <SalesNavTabs />
      <SalesCollectionSubmitClient
        customers={customers.map((c) => ({
          id: c.id,
          businessName: c.businessName,
          balance: c.balance.toString(),
        }))}
      />
    </div>
  );
}
