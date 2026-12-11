import { db } from "@/lib/db";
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
    todaySalesAgg,
    trackingSettings,
  ] = await Promise.all([
    db.fieldDay.findUnique({
      where: { userId_date: { userId, date: today } },
      include: {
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
      where: { salesUserId: userId, status: "PENDING_APPROVAL" },
    }),
    db.stockReturn.count({
      where: { salesUserId: userId, status: "DISCREPANCY" },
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
    db.setting.findUnique({
      where: { id: "singleton" },
      select: { pingIntervalSeconds: true },
    }),
  ]);

  return {
    fieldDay,
    van,
    pendingIssues,
    pendingReturns,
    todaySalesTotal: (todaySalesAgg._sum.total ?? 0).toFixed(2),
    todaySalesCount: todaySalesAgg._count.id,
    pingIntervalSeconds: trackingSettings?.pingIntervalSeconds ?? 20,
  };
}

export async function getFieldVanData(userId: string) {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  if (user.id !== userId) {
    throw new Error("Cannot read another user's van inventory");
  }

  const [van, issues, returns, warehouses, dispatchedOrders] = await Promise.all([
    db.warehouse.findFirst({
      where: { kind: "VAN", ownerUserId: userId, isActive: true },
      include: {
        stockBatches: {
          where: { quantityOnHand: { gt: 0 } },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                baseUnitName: true,
                imageUrl: true,
                brandName: true,
                size: true,
                category: { select: { name: true } },
              },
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
    db.salesOrder.findMany({
      where: {
        assignedSalesUserId: userId,
        status: "DISPATCHED",
      },
      orderBy: { dispatchedAt: "desc" },
      select: {
        id: true,
        number: true,
        customer: { select: { businessName: true } },
        stockIssue: { select: { id: true, number: true } },
        items: {
          select: {
            id: true,
            quantity: true,
            confirmedQuantity: true,
            product: { select: { id: true, name: true } },
            productUnit: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  return { van, issues, returns, warehouses, dispatchedOrders };
}
