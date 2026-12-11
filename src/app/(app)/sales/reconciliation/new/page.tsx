import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BankAccountType, PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { can } from "@/lib/rbac/permissions";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { ReconciliationDetailClient } from "@/components/sales/ReconciliationDetailClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "New Cash Reconciliation",
};

interface NewReconciliationPageProps {
  searchParams: Promise<{
    date?: string;
    soldById?: string;
  }>;
}

function getTodayDateString() {
  const now = new Date();
  const eatMs = now.getTime() + 3 * 60 * 60 * 1000;
  return new Date(eatMs).toISOString().slice(0, 10);
}

export default async function NewCashReconciliationPage({
  searchParams,
}: NewReconciliationPageProps) {
  const user = await requireActiveUser();
  if (user.role !== Role.ADMIN && user.role !== Role.SYSTEM_ADMIN) {
    requirePermission(user, "sale:create");
  }

  const cookieStore = await cookies();
  const headerWarehouseCookie = cookieStore.get("active_warehouse")?.value;
  const queryParams = await searchParams;

  let targetWarehouseId: string | undefined = undefined;
  if (headerWarehouseCookie) {
    targetWarehouseId = headerWarehouseCookie;
  } else if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT
  ) {
    targetWarehouseId = await getActiveWarehouseId(user);
    if (!targetWarehouseId) redirect("/dashboard");
  }

  const canSwitchRep =
    user.role === Role.ADMIN ||
    user.role === Role.SYSTEM_ADMIN ||
    user.role === Role.ACCOUNTANT;

  const selectedDate =
    queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)
      ? queryParams.date
      : getTodayDateString();

  const [salesRepsRaw, storeKeepersRaw, bankAccounts] = await Promise.all([
    canSwitchRep
      ? db.user.findMany({
          where: { isActive: true, role: Role.SALES },
          select: { id: true, name: true, image: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([{ id: user.id, name: user.name, image: user.image ?? null }]),
    db.user.findMany({
      where: { isActive: true, role: Role.STORE_KEEPER },
      select: { id: true, name: true, image: true },
      orderBy: { name: "asc" },
    }),
    db.bankAccount.findMany({
      where: { isActive: true, type: BankAccountType.BANK },
      select: { id: true, name: true, bankName: true, accountNumber: true },
      orderBy: [{ bankName: "asc" }, { name: "asc" }],
    }),
  ]);

  const storeKeepers = storeKeepersRaw.map((k) => ({
    id: k.id,
    name: k.name,
    image: k.image ?? null,
  }));

  const salesReps = salesRepsRaw.map((r) => ({
    id: r.id,
    name: r.name,
    image: r.image ?? null,
  }));

  const selectedRepId = canSwitchRep
    ? queryParams.soldById && salesReps.some((r) => r.id === queryParams.soldById)
      ? queryParams.soldById
      : (salesReps[0]?.id ?? user.id)
    : user.id;

  const selectedRep =
    salesReps.find((r) => r.id === selectedRepId) ?? {
      id: user.id,
      name: user.name,
      image: user.image ?? null,
    };

  const startUtc = new Date(`${selectedDate}T00:00:00.000+03:00`);
  const endUtc = new Date(`${selectedDate}T23:59:59.999+03:00`);

  const sales = await db.sale.findMany({
    where: {
      soldById: selectedRep.id,
      status: SaleStatus.COMPLETED,
      soldAt: { gte: startUtc, lte: endUtc },
      ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
    },
    include: {
      customer: { select: { id: true, businessName: true, phone: true } },
      bankAccount: {
        select: { id: true, bankName: true, accountNumber: true, name: true },
      },
    },
    orderBy: [{ soldAt: "asc" }],
  });

  const cashRows = sales
    .filter((s) => s.paymentMethod === PaymentMethod.CASH)
    .map((s) => ({
      id: s.id,
      number: s.number,
      customerName: s.customer.businessName,
      amount: Number(s.amountPaid),
    }));

  const bankRows = sales
    .filter((s) => s.paymentMethod === PaymentMethod.BANK_TRANSFER)
    .map((s) => ({
      id: s.id,
      number: s.number,
      bankAccountId: s.bankAccount?.id ?? null,
      bankName: s.bankAccount?.bankName || s.bankAccount?.name || "Bank Transfer",
      accountNumber: s.bankAccount?.accountNumber || "—",
      accountHolder: s.bankAccount?.name || "—",
      reference: s.reference || "",
      customerName: s.customer.businessName,
      amount: Number(s.amountPaid),
    }));

  const creditRows = sales
    .filter((s) => s.paymentMethod === PaymentMethod.CREDIT)
    .map((s) => ({
      id: s.id,
      number: s.number,
      customerId: s.customer.id,
      customerName: s.customer.businessName,
      customerPhone: s.customer.phone || "",
      amount: Number(s.amountDue),
    }));

  const cashCollected = cashRows.reduce((sum, r) => sum + r.amount, 0);
  const creditCollected = creditRows.reduce((sum, r) => sum + r.amount, 0);
  const totalSales = sales.reduce((sum, s) => sum + Number(s.total), 0);

  const bankTotals = new Map<string, number>();
  for (const r of bankRows) {
    const key = r.bankAccountId ?? "unassigned";
    bankTotals.set(key, (bankTotals.get(key) ?? 0) + r.amount);
  }
  const bankSummary = bankAccounts.map((acc) => ({
    bankAccountId: acc.id,
    bankName: acc.bankName || acc.name,
    accountNumber: acc.accountNumber || "—",
    amount: bankTotals.get(acc.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/sales/reconciliation"
        backLabel="Back to Reconciliation"
      >
        <div>
          <h1 className="text-2xl font-bold">New Cash Reconciliation</h1>
          <p className="text-muted-foreground text-sm">
            Select date and sales representative to populate daily cash, bank transfer, and credit totals.
          </p>
        </div>
      </RecordPageHeader>

      <ReconciliationDetailClient
        mode="create"
        selectedDate={selectedDate}
        salesRepId={selectedRep.id}
        salesRepName={selectedRep.name}
        salesRepImage={selectedRep.image}
        salesReps={salesReps}
        storeKeepers={storeKeepers}
        canSwitchRep={canSwitchRep}
        cashCollected={cashCollected}
        creditCollected={creditCollected}
        totalSales={totalSales}
        cashRows={cashRows}
        bankRows={bankRows}
        bankSummary={bankSummary}
        creditRows={creditRows}
      />
    </div>
  );
}
