import { db } from "@/lib/db";
import { Role, SaleStatus, Prisma } from "@prisma/client";
import { sendDailySummaryEmail } from "@/lib/email/templates";
import { logger } from "@/lib/logger";

function getAddisDateString(date: Date = new Date()): string {
  const addisTime = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return addisTime.toISOString().slice(0, 10);
}

export async function processDailySummary() {
  const setting = await db.setting.findFirst({
    select: {
      dailySummaryEmailEnabled: true,
      defaultExpiryAlertDays: true,
    },
  });

  if (!setting || !setting.dailySummaryEmailEnabled) {
    return {
      success: true,
      message: "Daily summary email alerts are disabled in settings",
      sentCount: 0,
      skippedCount: 0,
    };
  }

  const now = new Date();
  const todayStr = getAddisDateString(now);

  // Yesterday window in UTC
  const yesterdayStart = new Date(now);
  yesterdayStart.setDate(now.getDate() - 1);
  yesterdayStart.setHours(0, 0, 0, 0);

  const yesterdayEnd = new Date(now);
  yesterdayEnd.setDate(now.getDate() - 1);
  yesterdayEnd.setHours(23, 59, 59, 999);

  const yesterdayStr = getAddisDateString(yesterdayStart);

  const warehouses = await db.warehouse.findMany({
    where: { isActive: true, kind: "WAREHOUSE" },
    select: { id: true, name: true, code: true },
  });

  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  const thresholdDate = new Date(now);
  thresholdDate.setDate(now.getDate() + (setting.defaultExpiryAlertDays ?? 90));

  for (const warehouse of warehouses) {
    try {
      // 1. Sales yesterday
      const sales = await db.sale.findMany({
        where: {
          warehouseId: warehouse.id,
          status: SaleStatus.COMPLETED,
          soldAt: { gte: yesterdayStart, lte: yesterdayEnd },
        },
        select: { total: true },
      });

      let grossSales = new Prisma.Decimal(0);
      for (const s of sales) {
        grossSales = grossSales.plus(s.total);
      }

      // 2. Approved field day closes yesterday
      const dayClosesCount = await db.dayClose.count({
        where: {
          date: { gte: yesterdayStart, lte: yesterdayEnd },
          status: "APPROVED",
        },
      });

      // 3. Low stock count
      const warehouseProducts = await db.warehouseProduct.findMany({
        where: { warehouseId: warehouse.id, isListed: true },
        select: { productId: true, reorderLevel: true },
      });

      const batches = await db.stockBatch.findMany({
        where: { warehouseId: warehouse.id, quantityOnHand: { gt: 0 }, expiryDate: { gt: now } },
        select: { productId: true, quantityOnHand: true },
      });

      const onHandMap = new Map<string, number>();
      for (const b of batches) {
        onHandMap.set(b.productId, (onHandMap.get(b.productId) || 0) + b.quantityOnHand);
      }

      let lowStockCount = 0;
      for (const bp of warehouseProducts) {
        const onHand = onHandMap.get(bp.productId) || 0;
        if (onHand <= bp.reorderLevel) lowStockCount++;
      }

      // 4. Expiring batches count
      const expiringCount = await db.stockBatch.count({
        where: {
          warehouseId: warehouse.id,
          quantityOnHand: { gt: 0 },
          expiryDate: { lte: thresholdDate },
        },
      });

      // Find recipients: Owner + Warehouse Managers
      const owners = await db.user.findMany({
        where: {
          role: Role.SYSTEM_ADMIN,
          isActive: true,
          notifyDailySummary: true,
        },
        select: { id: true, name: true, email: true, locale: true },
      });

      const branchManagers = await db.userWarehouse.findMany({
        where: {
          warehouseId: warehouse.id,
          user: {
            isActive: true,
            notifyDailySummary: true,
            role: Role.ADMIN,
          },
        },
        include: {
          user: { select: { id: true, name: true, email: true, locale: true } },
        },
      });

      const recipientMap = new Map<string, { name: string; email: string; locale: string }>();
      for (const o of owners) {
        recipientMap.set(o.email, o);
      }
      for (const bm of branchManagers) {
        recipientMap.set(bm.user.email, bm.user);
      }

      const recipients = Array.from(recipientMap.values());
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

      for (const recipient of recipients) {
        const dedupeKey = `DAILY_SUMMARY:${warehouse.id}:${todayStr}:${recipient.email}`;

        const existingLog = await db.notificationLog.findUnique({
          where: { dedupeKey },
        });

        if (existingLog && existingLog.status === "SENT") {
          skippedCount++;
          continue;
        }

        const dashboardUrl = `${baseUrl}/${recipient.locale || "en"}/dashboard`;

        try {
          const emailResult = await sendDailySummaryEmail({
            to: recipient.email,
            name: recipient.name,
            warehouseName: warehouse.name,
            summaryDate: yesterdayStr,
            grossSales: grossSales.toFixed(2),
            salesCount: sales.length,
            dayClosesCount,
            lowStockCount,
            expiringCount,
            url: dashboardUrl,
            locale: recipient.locale,
          });

          if (emailResult.success) {
            await db.notificationLog.upsert({
              where: { dedupeKey },
              create: {
                type: "DAILY_SUMMARY",
                toEmail: recipient.email,
                subject: `Daily Operations Summary (${yesterdayStr}) — ${warehouse.name}`,
                status: "SENT",
                dedupeKey,
              },
              update: {
                status: "SENT",
                error: null,
                sentAt: new Date(),
              },
            });
            sentCount++;
          } else {
            const errorMsg = String(emailResult.error || "Email delivery failed");
            await db.notificationLog.upsert({
              where: { dedupeKey },
              create: {
                type: "DAILY_SUMMARY",
                toEmail: recipient.email,
                subject: `Daily Operations Summary (${yesterdayStr}) — ${warehouse.name}`,
                status: "FAILED",
                error: errorMsg,
                dedupeKey,
              },
              update: {
                status: "FAILED",
                error: errorMsg,
              },
            });
            failedCount++;
          }
        } catch (err) {
          logger.error({ err, dedupeKey }, "Failed to send daily summary alert to recipient");
          failedCount++;
        }
      }
    } catch (branchError) {
      logger.error({ branchError, warehouseId: warehouse.id }, "Error processing daily summary for warehouse");
    }
  }

  return {
    success: true,
    sentCount,
    skippedCount,
    failedCount,
  };
}
