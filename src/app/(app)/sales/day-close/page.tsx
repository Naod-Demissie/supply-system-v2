import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { SalesDayCloseClient } from "@/components/sales/SalesDayCloseClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";

export default async function SalesDayClosePage() {
  const user = await requireActiveUser();
  requirePermission(user, "dayClose:submit");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const fieldDay = await db.fieldDay.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
    include: { dayClose: true },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Day Close"}
        description={"Reconcile and submit the closing report for today's field day."}
      />
      <SalesNavTabs />
      <SalesDayCloseClient
        fieldDayId={fieldDay?.id ?? null}
        existing={
          fieldDay?.dayClose
            ? {
                status: fieldDay.dayClose.status,
                expectedCash: fieldDay.dayClose.expectedCash.toString(),
                remittedCash: fieldDay.dayClose.remittedCash.toString(),
                cashVariance: fieldDay.dayClose.cashVariance.toString(),
              }
            : null
        }
      />
    </div>
  );
}
