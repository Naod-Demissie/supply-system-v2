import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getSaleById } from "@/features/sales/queries";
import { db } from "@/lib/db";
import { SaleDetailView } from "@/components/sales/SaleDetailView";
import { serializeForClient } from "@/lib/serialize";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

interface SaleDetailPageProps {
  params: Promise<{
    locale: "en" | "am";
    id: string;
  }>;
}

export async function generateMetadata({
  params,
}: SaleDetailPageProps) {
  const { id } = await params;
  const sale = await db.sale.findUnique({
    where: { id },
    select: { number: true },
  });
  return {
    title: sale ? `Sale ${sale.number}` : "Sale Details",
  };
}

export default async function SaleDetailPage({ params }: SaleDetailPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

  const { locale, id } = await params;
  const sale = await getSaleById(id);

  if (!sale) {
    notFound();
  }

  const [setting, bankAccounts] = await Promise.all([
    db.setting.findFirst({
      select: {
        companyName: true,
        tin: true,
        vatRegistrationNo: true,
        receiptFooter: true,
        vatRate: true,
      },
    }),
    sale.status === "PENDING"
      ? db.bankAccount.findMany({
          where: { isActive: true, type: "BANK" },
          orderBy: [{ bankName: "asc" }, { name: "asc" }],
          select: { id: true, name: true, bankName: true, accountNumber: true },
        })
      : Promise.resolve([]),
  ]);

  const canViewCost = can(user.role, "stock:read") && (user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN);
  const canCompletePendingSale =
    sale.status === "PENDING" &&
    can(user.role, "sale:create") &&
    (user.role !== Role.SALES || sale.soldById === user.id);

  return (
    <SaleDetailView
      sale={serializeForClient({
        ...sale,
        subtotal: sale.subtotal.toString(),
        vatAmount: sale.vatAmount.toString(),
        total: sale.total.toString(),
        amountPaid: sale.amountPaid.toString(),
        amountDue: sale.amountDue.toString(),
        payments: sale.payments.map((p) => ({
          ...p,
          amount: p.amount.toString(),
        })),
        items: sale.items.map((i) => ({
          ...i,
          unitPrice: i.unitPrice.toString(),
          vatAmount: i.vatAmount.toString(),
          lineTotal: i.lineTotal.toString(),
          unitCostSnapshot: i.unitCostSnapshot.toString(),
        })),
      })}
      companySetting={
        setting
          ? {
              companyName: setting.companyName,
              tin: setting.tin,
              vatRegistrationNo: setting.vatRegistrationNo,
              receiptFooter: setting.receiptFooter,
              vatRate: setting.vatRate?.toString() || "15",
            }
          : null
      }
      locale={locale}
      canViewCost={canViewCost}
      canCompletePendingSale={canCompletePendingSale}
      bankAccounts={bankAccounts}
    />
  );
}
