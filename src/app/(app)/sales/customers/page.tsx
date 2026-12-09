import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getFieldCustomerWhere } from "@/features/field/customer-scope";
import { SalesRouteCustomersClient } from "@/components/sales/SalesRouteCustomersClient";
import { PageHeader } from "@/components/shared/PageHeader";

export default async function SalesCustomersPage() {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  const customers = await db.customer.findMany({
    where: await getFieldCustomerWhere(user.id),
    orderBy: { businessName: "asc" },
    select: {
      id: true,
      code: true,
      businessName: true,
      phone: true,
      balance: true,
    },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Route Customers"}
        description={"Start a customer visit or register a new route customer."}
      />
      <SalesRouteCustomersClient
        customers={customers.map((c) => ({
          ...c,
          balance: c.balance.toString(),
        }))}
      />
    </div>
  );
}
