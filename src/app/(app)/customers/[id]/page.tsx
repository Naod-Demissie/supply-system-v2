import { notFound } from "next/navigation";
import { Metadata } from "next";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getCreditAccountById } from "@/features/customers/queries";
import { CreditAccountDetailView } from "@/components/customers/CreditAccountDetailView";
import { CustomerCreditSettingsCard } from "@/components/customers/CustomerCreditSettingsCard";
import { can } from "@/lib/rbac/permissions";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface CreditAccountDetailPageProps {
  params: Promise<{
    locale: "en" | "am";
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: CreditAccountDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  try {
    const account = await getCreditAccountById(id);
    if (!account) return { title: "Customer Account" };
    return {
      title: `${account.name} — Customer Account`,
    };
  } catch {
    return { title: "Customer Account" };
  }
}

export default async function CreditAccountDetailPage({
  params,
}: CreditAccountDetailPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "customer:read");

  const { locale, id } = await params;
  const [account, bankAccounts] = await Promise.all([
    getCreditAccountById(id),
    db.bankAccount.findMany({
      where: { isActive: true, type: "BANK" },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
      select: { id: true, name: true, bankName: true, accountNumber: true },
    }),
  ]);

  if (!account) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <CreditAccountDetailView
        account={{
          ...account,
          balance: account.balance.toString(),
          sales: account.sales.map((s) => ({
            ...s,
            total: s.total.toString(),
            amountPaid: s.amountPaid.toString(),
            amountDue: s.amountDue.toString(),
          })),
          payments: account.payments.map((p) => ({
            ...p,
            amount: p.amount.toString(),
          })),
        }}
        bankAccounts={bankAccounts}
        locale={locale}
      />
      <CustomerCreditSettingsCard
        customerId={account.id}
        initialEnabled={account.creditEnabled}
        initialLimit={Number(account.creditLimit)}
        initialTermsDays={account.creditTermsDays}
        canEdit={can(user.role, "customer:creditSettings")}
      />
    </div>
  );
}
