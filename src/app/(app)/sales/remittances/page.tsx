import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { listCashRemittances } from "@/features/field-workflow/queries";
import { RemittancesClient } from "@/components/field-workflow/RemittancesClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { serializeForClient } from "@/lib/serialize";

export default async function SalesRemittancesPage() {
  const user = await requireActiveUser();
  requirePermission(user, "remittance:read");

  const remittances = await listCashRemittances();

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Cash Remittances"}
        description={"Bank deposits submitted by field sales representatives."}
      />
      <SalesNavTabs />
      <RemittancesClient
        remittances={serializeForClient(
          remittances.map((r) => ({
            ...r,
            amount: r.amount.toString(),
            depositedAt: r.depositedAt.toISOString(),
          }))
        )}
        canVerify={can(user.role, "remittance:verify")}
      />
    </div>
  );
}
