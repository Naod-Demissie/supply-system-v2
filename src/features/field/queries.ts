import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";

export async function getFieldHomeData(userId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");
  if (user.id !== userId) {
    throw new Error("Cannot read another user's field dashboard");
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const [
    fieldDay,
    van,
    pendingIssues,
    pendingReturns,
    rejectedRemittances,
    pendingRemittances,
    todaySalesAgg,
    cashSalesAgg,
    cashCollectionsAgg,
    verifiedRemittancesAgg,
    trackingSettings,
  ] = await Promise.all([
    db.fieldDay.findUnique({
      where: { userId_date: { userId, date: today } },
      include: {
        dayClose: { select: { status: true } },
        visits: {
          orderBy: { checkInAt: "desc" },
          include: {
            customer: { select: { id: true, businessName: true, phone: true } },
          },
        },
      },
    }),
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: userId, isActive: true },
      include: {
        _count: {
          select: { stockBatches: { where: { quantityOnHand: { gt: 0 } } } },
        },
      },
    }),
    db.stockIssue.count({
      where: { salesUserId: userId, status: "PENDING_RECEIPT" },
    }),
    db.stockReturn.count({
      where: { salesUserId: userId, status: "DISCREPANCY" },
    }),
    db.cashRemittance.count({
      where: { submittedById: userId, status: "REJECTED" },
    }),
    db.cashRemittance.count({
      where: { submittedById: userId, status: "PENDING" },
    }),
    db.sale.aggregate({
      where: {
        soldById: userId,
        status: "COMPLETED",
        soldAt: { gte: today },
      },
      _sum: { total: true },
      _count: { id: true },
    }),
    db.sale.aggregate({
      where: {
        soldById: userId,
        status: "COMPLETED",
        paymentMethod: "CASH",
      },
      _sum: { amountPaid: true },
    }),
    db.customerPayment.aggregate({
      where: {
        receivedById: userId,
        method: "CASH",
      },
      _sum: { amount: true },
    }),
    db.cashRemittance.aggregate({
      where: {
        submittedById: userId,
        status: "VERIFIED",
      },
      _sum: { amount: true },
    }),
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { pingIntervalSeconds: true },
    }),
  ]);

  const cashHeld = new Prisma.Decimal(cashSalesAgg._sum.amountPaid ?? 0)
    .add(cashCollectionsAgg._sum.amount ?? 0)
    .sub(verifiedRemittancesAgg._sum.amount ?? 0);

  return {
    fieldDay,
    van,
    pendingIssues,
    pendingReturns,
    rejectedRemittances,
    pendingRemittances,
    todaySalesTotal: (todaySalesAgg._sum.total ?? 0).toFixed(2),
    todaySalesCount: todaySalesAgg._count.id,
    cashHeld: cashHeld.toFixed(2),
    pingIntervalSeconds: trackingSettings?.pingIntervalSeconds ?? 20,
  };
}

export async function getFieldVanData(userId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  if (user.id !== userId) {
    throw new Error("Cannot read another user's van inventory");
  }

  const [van, issues, returns, warehouses] = await Promise.all([
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: userId, isActive: true },
      include: {
        stockBatches: {
          where: { quantityOnHand: { gt: 0 } },
          include: {
            product: {
              select: { id: true, name: true, sku: true, baseUnitName: true },
            },
          },
          orderBy: { expiryDate: "asc" },
        },
      },
    }),
    db.stockIssue.findMany({
      where: { salesUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        warehouse: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    db.stockReturn.findMany({
      where: { salesUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        warehouse: { select: { name: true } },
        _count: { select: { items: true } },
      },
    }),
    db.warehouse.findMany({
      where: { kind: "WAREHOUSE", isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true },
    }),
  ]);

  return { van, issues, returns, warehouses };
}
