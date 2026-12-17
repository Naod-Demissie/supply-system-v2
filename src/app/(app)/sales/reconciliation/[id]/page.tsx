import { notFound } from "next/navigation";
import { PaymentMethod, Role, SaleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { ReconciliationDetailClient } from "@/components/sales/ReconciliationDetailClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cash Reconciliation Details",
};

export default async function CashReconciliationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "reconciliation:read");

  const { id } = await params;
  const rec = await db.salesCashReconciliation.findUnique({
    where: { id },
    include: {
      salesRep: { select: { id: true, name: true, image: true } },
      reconciledBy: { select: { name: true } },
    },
  });
  if (!rec) return notFound();

  const canViewAll =
    user.role === Role.ADMIN ||
    user.role === Role.SYSTEM_ADMIN ||
    user.role === Role.ACCOUNTANT ||
    user.role === Role.STORE_KEEPER;
  if (!canViewAll && rec.salesRepId !== user.id) {
    return notFound();
  }
  const canDeclareCash =
    user.role === Role.SALES &&
    rec.salesRepId === user.id &&
    rec.status !== "RECONCILED";
  const canVerify =
    can(user.role, "reconciliation:verify") && rec.status !== "RECONCILED";

  const dateStr = rec.date.toISOString().slice(0, 10);

  // Determine per-day sequence number REC-YYYY-MM-DD-001..N
  const sameDayRecs = await db.salesCashReconciliation.findMany({
    where: { date: rec.date },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const seqIdx = sameDayRecs.findIndex((r) => r.id === rec.id);
  const recNumber = `REC-${dateStr}-${String((seqIdx >= 0 ? seqIdx : 0) + 1).padStart(3, "0")}`;

  const startUtc = new Date(`${dateStr}T00:00:00.000+03:00`);
  const endUtc = new Date(`${dateStr}T23:59:59.999+03:00`);

  const [sales, storeKeepersRaw] = await Promise.all([
    db.sale.findMany({
      where: {
        soldById: rec.salesRepId,
        status: SaleStatus.COMPLETED,
        soldAt: { gte: startUtc, lte: endUtc },
        ...(rec.warehouseId ? { warehouseId: rec.warehouseId } : {}),
      },
      include: {
        customer: { select: { id: true, businessName: true, phone: true } },
        bankAccount: {
          select: { id: true, bankName: true, accountNumber: true, name: true },
        },
      },
      orderBy: [{ soldAt: "asc" }],
    }),
    db.user.findMany({
      where: { isActive: true, role: Role.STORE_KEEPER },
      select: { id: true, name: true, image: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const storeKeepers = storeKeepersRaw.map((k) => ({
    id: k.id,
    name: k.name,
    image: k.image ?? null,
  }));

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

  const rawBankSummary = Array.isArray(rec.bankTransfers)
    ? (rec.bankTransfers as Array<{
        bankAccountId?: string;
        bankName?: string;
        accountNumber?: string;
        amount?: string | number;
      }>)
    : [];

  const bankSummary = rawBankSummary.map((b, idx) => ({
    bankAccountId: b.bankAccountId || `bank-${idx}`,
    bankName: b.bankName || "Bank",
    accountNumber: b.accountNumber || "—",
    amount: Number(b.amount ?? 0) || 0,
  }));

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/sales/reconciliation"
        backLabel="Back to Reconciliation"
        actions={<PdfActions pdfHref={`/api/sales/reconciliation/${rec.id}/pdf`} />}
      >
        <div>
          <h1 className="text-2xl font-bold">{recNumber}</h1>
          <p className="text-muted-foreground text-sm">
            {rec.salesRep.name} · {dateStr}
          </p>
        </div>
      </RecordPageHeader>

      <ReconciliationDetailClient
        mode="view"
        reconciliationId={rec.id}
        status={rec.status}
        declaredCash={rec.declaredCash != null ? Number(rec.declaredCash) : null}
        submittedAtIso={rec.submittedAt ? rec.submittedAt.toISOString() : null}
        countedCash={rec.countedCash != null ? Number(rec.countedCash) : null}
        docRefNo={rec.docRefNo ?? ""}
        machineNo={rec.machineNo ?? ""}
        storeKeeperId={rec.storeKeeperId ?? ""}
        notes={rec.notes ?? ""}
        reconciledByName={rec.reconciledBy?.name ?? null}
        reconciledAtIso={rec.reconciledAt ? rec.reconciledAt.toISOString() : null}
        canDeclareCash={canDeclareCash}
        canVerify={canVerify}
        selectedDate={dateStr}
        salesRepId={rec.salesRep.id}
        salesRepName={rec.salesRep.name}
        salesRepImage={rec.salesRep.image ?? null}
        storeKeepers={storeKeepers}
        cashCollected={Number(rec.cashCollected)}
        creditCollected={Number(rec.creditCollected)}
        totalSales={Number(rec.totalSales)}
        cashRows={cashRows}
        bankRows={bankRows}
        bankSummary={bankSummary}
        creditRows={creditRows}
      />
    </div>
  );
}
