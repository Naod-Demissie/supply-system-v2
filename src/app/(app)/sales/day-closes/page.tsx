import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { listDayCloses } from "@/features/field-workflow/queries";
import { DayClosesClient } from "@/components/field-workflow/DayClosesClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { serializeForClient } from "@/lib/serialize";

export default async function SalesDayClosesPage() {
  const user = await requireActiveUser();
  requirePermission(user, "dayClose:read");

  const dayCloses = await listDayCloses();

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Field Day Closes"}
        description={"End-of-day cash and stock reconciliation submitted by field sales reps."}
      />
      <SalesNavTabs />
      <DayClosesClient
        dayCloses={serializeForClient(
          dayCloses.map((dc) => ({
            ...dc,
            date: dc.date.toISOString(),
            cashSales: dc.cashSales.toString(),
            cashCollections: dc.cashCollections.toString(),
            expectedCash: dc.expectedCash.toString(),
            remittedCash: dc.remittedCash.toString(),
            cashVariance: dc.cashVariance.toString(),
          }))
        )}
        canApprove={can(user.role, "dayClose:approve")}
      />
    </div>
  );
}
