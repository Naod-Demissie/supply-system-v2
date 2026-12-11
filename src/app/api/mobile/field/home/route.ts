import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireMobileSalesUser } from "@/lib/auth/mobile";

export async function GET() {
  const authResult = await requireMobileSalesUser("dashboard:view");
  if (authResult.errorResponse) return authResult.errorResponse;
  const { user } = authResult;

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
      where: { userId_date: { userId: user.id, date: today } },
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
      where: { kind: "VAN", ownerUserId: user.id, isActive: true },
      include: {
        _count: {
          select: { stockBatches: { where: { quantityOnHand: { gt: 0 } } } },
        },
      },
    }),
    db.stockIssue.count({
      where: { salesUserId: user.id, status: "PENDING_APPROVAL" },
    }),
    db.stockReturn.count({
      where: { salesUserId: user.id, status: "DISCREPANCY" },
    }),
    db.cashRemittance.count({
      where: { submittedById: user.id, status: "REJECTED" },
    }),
    db.cashRemittance.count({
      where: { submittedById: user.id, status: "PENDING" },
    }),
    db.sale.aggregate({
      where: {
        soldById: user.id,
        status: "COMPLETED",
        soldAt: { gte: today },
      },
      _sum: { total: true },
      _count: { id: true },
    }),
    db.sale.aggregate({
      where: {
        soldById: user.id,
        status: "COMPLETED",
        paymentMethod: "CASH",
      },
      _sum: { amountPaid: true },
    }),
    db.customerPayment.aggregate({
      where: {
        receivedById: user.id,
        method: "CASH",
      },
      _sum: { amount: true },
    }),
    db.cashRemittance.aggregate({
      where: {
        submittedById: user.id,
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

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      locale: user.locale,
      calendarPref: user.calendarPref,
      image: user.image ?? null,
    },
    fieldDay: fieldDay
      ? {
          id: fieldDay.id,
          date: fieldDay.date.toISOString(),
          status: fieldDay.status,
          checkInAt: fieldDay.checkInAt.toISOString(),
          checkInLat: fieldDay.checkInLat,
          checkInLng: fieldDay.checkInLng,
          checkOutAt: fieldDay.checkOutAt?.toISOString() ?? null,
          checkOutLat: fieldDay.checkOutLat,
          checkOutLng: fieldDay.checkOutLng,
          distanceMeters: fieldDay.distanceMeters,
          notes: fieldDay.notes,
          dayCloseStatus: fieldDay.dayClose?.status ?? null,
          visits: fieldDay.visits.map((v) => ({
            id: v.id,
            customerId: v.customerId,
            customerName: v.customer.businessName,
            customerPhone: v.customer.phone,
            outcome: v.outcome,
            lat: v.lat,
            lng: v.lng,
            checkInAt: v.checkInAt.toISOString(),
            checkOutAt: v.checkOutAt?.toISOString() ?? null,
          })),
        }
      : null,
    van: van
      ? {
          id: van.id,
          name: van.name,
          code: van.code,
          activeBatchCount: van._count.stockBatches,
        }
      : null,
    pendingIssues,
    pendingReturns,
    rejectedRemittances,
    pendingRemittances,
    todaySalesTotal: (todaySalesAgg._sum.total ?? 0).toFixed(2),
    todaySalesCount: todaySalesAgg._count.id,
    cashHeld: cashHeld.toFixed(2),
    pingIntervalSeconds: trackingSettings?.pingIntervalSeconds ?? 20,
  });
}
