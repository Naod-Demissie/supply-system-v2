import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { BankAccountType, PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { PageHeader } from "@/components/shared/PageHeader";
import { SalesNavTabs } from "@/components/sales/SalesNavTabs";
import {
  SalesSummaryClient,
  type DailySummaryRow,
  type DaySaleItem,
} from "@/components/sales/SalesSummaryClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sales Summary",
};

interface SalesSummaryPageProps {
  searchParams: Promise<{
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    view?: string;
  }>;
}

function toEatDateString(d: Date) {
  const eatMs = d.getTime() + 3 * 60 * 60 * 1000;
  return new Date(eatMs).toISOString().slice(0, 10);
}

export default async function SalesSummaryPage({
  searchParams,
}: SalesSummaryPageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "sale:read");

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

  let dateFrom: Date | undefined;
  let dateTo: Date | undefined;
  if (queryParams.date && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.date)) {
    dateFrom = new Date(`${queryParams.date}T00:00:00.000+03:00`);
    dateTo = new Date(`${queryParams.date}T23:59:59.999+03:00`);
  } else {
    if (queryParams.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateFrom)) {
      dateFrom = new Date(`${queryParams.dateFrom}T00:00:00.000+03:00`);
    }
    if (queryParams.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(queryParams.dateTo)) {
      dateTo = new Date(`${queryParams.dateTo}T23:59:59.999+03:00`);
    }
  }

  const rawSales = await db.sale.findMany({
    where: {
      status: SaleStatus.COMPLETED,
      ...(targetWarehouseId ? { warehouseId: targetWarehouseId } : {}),
      ...(dateFrom || dateTo
        ? {
            soldAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    },
    include: {
      soldBy: { select: { id: true, name: true, image: true } },
      bankAccount: {
        select: { id: true, bankName: true, accountNumber: true, name: true },
      },
      customer: { select: { id: true, businessName: true, phone: true } },
      bankAccount: {
        select: { id: true, bankName: true, accountNumber: true, name: true },
      },
    },
    orderBy: [{ soldAt: "desc" }],
    take: 500,
  });

  const dailyMap = new Map<string, DailySummaryRow>();
  const sales: DaySaleItem[] = [];

  for (const s of rawSales) {
    const dateKey = toEatDateString(s.soldAt);
    const t = Number(s.total);
    const paid = Number(s.amountPaid);
    const due = Number(s.amountDue);

    let dayRow = dailyMap.get(dateKey);
    if (!dayRow) {
      dayRow = {
        date: dateKey,
        invoiceCount: 0,
        cash: 0,
        bank: 0,
        credit: 0,
        total: 0,
      };
      dailyMap.set(dateKey, dayRow);
    }
    dayRow.invoiceCount += 1;
    dayRow.total += t;
    if (s.paymentMethod === PaymentMethod.CASH) dayRow.cash += paid;
    else if (s.paymentMethod === PaymentMethod.BANK_TRANSFER) dayRow.bank += paid;
    else if (s.paymentMethod === PaymentMethod.CREDIT) dayRow.credit += due;

    sales.push({
      id: s.id,
      date: dateKey,
      number: s.number,
      soldAtIso: s.soldAt.toISOString(),
      soldById: s.soldBy.id,
      soldByName: s.soldBy.name,
      customerId: s.customer.id,
      customerName: s.customer.businessName,
      customerPhone: s.customer.phone ?? "",
      paymentMethod: s.paymentMethod,
      total: t,
      amountPaid: paid,
      amountDue: due,
      dueDateIso: s.dueDate ? s.dueDate.toISOString() : null,
      bankAccountId: s.bankAccount?.id ?? null,
      bankName: s.bankAccount?.bankName || s.bankAccount?.name || "Bank Transfer",
      accountNumber: s.bankAccount?.accountNumber || "—",
      accountHolder: s.bankAccount?.name || "—",
      reference: s.reference || "",
    });
  }

  const dailyRows = Array.from(dailyMap.values()).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  const initialSelectedDate =
    dailyRows.find((row) => row.date === queryParams.date)?.date ??
    dailyRows[0]?.date ??
    "";
  const bankAccounts = await db.bankAccount.findMany({
    where: { isActive: true, type: BankAccountType.BANK },
    select: { id: true, name: true, bankName: true, accountNumber: true },
    orderBy: [{ bankName: "asc" }, { name: "asc" }],
  });
  soldByImage: s.soldBy.image,

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Summary"
        description="Daily sales summary with cash, bank transfers, credit invoices, and sales representative breakdown"
      />
      <SalesNavTabs />
      <SalesSummaryClient
        dailyRows={dailyRows}
        sales={sales}
        initialSelectedDate={initialSelectedDate}
        detailView={queryParams.view === "details"}
        bankAccounts={bankAccounts}
      />
    </div>
  );
}
