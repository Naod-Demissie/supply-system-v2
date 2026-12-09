import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { SalesCollectionsTable } from "@/components/sales/SalesCollectionsTable";

export default async function SalesCollectionsPage() {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const payments = await db.customerPayment.findMany({
    orderBy: { receivedAt: "desc" },
    take: 50,
    include: {
      customer: { select: { id: true, businessName: true, code: true } },
      receivedBy: { select: { name: true } },
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Customer Collections"}
        description={"Credit invoice payments collected across office and field sales."}
      />
      <SalesNavTabs />
      <SalesCollectionsTable
        rows={payments.map((payment) => ({
          id: payment.id,
          number: payment.number,
          receivedAt: payment.receivedAt.toISOString(),
          customer: payment.customer,
          method: payment.method,
          receivedBy: payment.receivedBy,
          amount: payment.amount.toString(),
        }))}
      />
    </div>
  );
}
