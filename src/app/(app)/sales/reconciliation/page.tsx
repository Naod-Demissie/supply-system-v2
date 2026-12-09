import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { getSalesFilterOptions } from "@/features/sales/queries";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import { EndOfDayReconciliationClient } from "@/components/sales/EndOfDayReconciliationClient";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "End-of-Day Reconciliation",
};

interface ReconciliationPageProps {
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

export default async function EndOfDayReconciliationPage({
  searchParams,
}: ReconciliationPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:readOwn");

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

  const canSwitchRep = can(user.role, "sale:read");
  const [{ salesReps }, setting] = await Promise.all([
    getSalesFilterOptions(),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { companyName: true },
    }),
  ]);

  const selectedDate =
    queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)
      ? queryParams.date
      : getTodayDateString();

  const repOptions =
    salesReps.length > 0
      ? salesReps.map((r) => ({ id: r.id, name: r.name }))
      : [{ id: user.id, name: user.name }];

  const selectedRepId = canSwitchRep
    ? queryParams.soldById && repOptions.some((r) => r.id === queryParams.soldById)
      ? queryParams.soldById
      : repOptions[0].id
    : user.id;

  const selectedRepName =
    repOptions.find((r) => r.id === selectedRepId)?.name ?? user.name;

  // Addis Ababa UTC+3 day window
  const startUtc = new Date(`${selectedDate}T00:00:00.000+03:00`);
  const endUtc = new Date(`${selectedDate}T23:59:59.999+03:00`);

  const [sales, allDaySales] = await Promise.all([
    db.sale.findMany({
      where: {
        soldById: selectedRepId,
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startUtc, lte: endUtc },
        ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
      },
      include: {
        customer: { select: { businessName: true, phone: true } },
        bankAccount: { select: { bankName: true, accountNumber: true, name: true } },
      },
      orderBy: [{ soldAt: "asc" }],
    }),
    canSwitchRep
      ? db.sale.findMany({
          where: {
            status: SaleStatus.COMPLETED,
            soldAt: { gte: startUtc, lte: endUtc },
            ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
          },
          select: {
            soldById: true,
            paymentMethod: true,
            total: true,
            amountPaid: true,
            amountDue: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const repSummaryRows = canSwitchRep
    ? repOptions.map((rep) => {
        const repSales = allDaySales.filter((s) => s.soldById === rep.id);
        let cash = 0;
        let bank = 0;
        let credit = 0;
        let total = 0;
        for (const s of repSales) {
          total += Number(s.total);
          if (s.paymentMethod === PaymentMethod.CASH) cash += Number(s.amountPaid);
          else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) bank += Number(s.amountPaid);
          else if (s.paymentMethod === PaymentMethod.CREDIT) credit += Number(s.amountDue);
        }
        return {
          id: rep.id,
          name: rep.name,
          count: repSales.length,
          cash,
          bank,
          credit,
          total,
        };
      })
    : [];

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
      bankName: s.bankAccount?.bankName || s.bankAccount?.name || "Bank Transfer",
      accountNumber: s.bankAccount?.accountNumber || "—",
      reference: s.reference || "",
      customerName: s.customer.businessName,
      amount: Number(s.amountPaid),
    }));

  const creditRows = sales
    .filter((s) => s.paymentMethod === PaymentMethod.CREDIT)
    .map((s) => ({
      id: s.id,
      number: s.number,
      customerName: s.customer.businessName,
      customerPhone: s.customer.phone || "",
      amount: Number(s.amountDue),
    }));

  const totalSalesValue = sales.reduce((sum, s) => sum + Number(s.total), 0);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="End-of-Day Reconciliation"
          description="Daily sales and cash reconciliation form per sales representative"
        />
        <div className="mt-4">
          <SalesNavTabs />
        </div>
      </div>

      <EndOfDayReconciliationClient
        companyName={setting?.companyName || BRAND.name}
        selectedDate={selectedDate}
        selectedRepId={selectedRepId}
        selectedRepName={selectedRepName}
        salesReps={repOptions}
        canSwitchRep={canSwitchRep}
        cashRows={cashRows}
        bankRows={bankRows}
        creditRows={creditRows}
        totalSalesValue={totalSalesValue}
        repSummaryRows={repSummaryRows}
      />
    </div>
  );
}
