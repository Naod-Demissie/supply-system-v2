import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { SalesRemittanceSubmitClient } from "@/components/sales/SalesRemittanceSubmitClient";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";

export default async function SalesRemittanceSubmitPage() {
  const user = await requireActiveUser();
  requirePermission(user, "remittance:submit");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [bankAccounts, remittances, fieldDay] = await Promise.all([
    db.bankAccount.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, bankName: true },
    }),
    db.cashRemittance.findMany({
      where: { submittedById: user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    db.fieldDay.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      select: { id: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Submit Remittance"}
        description={"Submit a bank deposit and review your recent remittances."}
      />
      <SalesNavTabs />
      <SalesRemittanceSubmitClient
        bankAccounts={bankAccounts}
        remittances={remittances.map((r) => ({
          id: r.id,
          number: r.number,
          amount: r.amount.toString(),
          status: r.status,
          depositedAt: r.depositedAt.toISOString(),
        }))}
        fieldDayId={fieldDay?.id}
      />
    </div>
  );
}
