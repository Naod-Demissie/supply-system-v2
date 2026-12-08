import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { sendLowStockAlertEmail, LowStockAlertItem } from "@/lib/email/templates";
import { logger } from "@/lib/logger";

function getAddisDateString(date: Date = new Date()): string {
  const addisTime = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return addisTime.toISOString().slice(0, 10);
}

export async function processLowStockAlerts() {
  const setting = await db.setting.findFirst({
    select: {
      lowStockEmailEnabled: true,
    },
  });

  if (!setting || !setting.lowStockEmailEnabled) {
    return {
      success: true,
      message: "Low stock email alerts are disabled in settings",
      sentCount: 0,
      skippedCount: 0,
    };
  }

  const now = new Date();
  const todayStr = getAddisDateString(now);

  const warehouses = await db.warehouse.findMany({
    where: { isActive: true },
    select: { id: true, name: true, code: true },
  });

  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const warehouse of warehouses) {
    try {
      const warehouseProducts = await db.warehouseProduct.findMany({
        where: { warehouseId: warehouse.id, isListed: true },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brandName: true,
              category: { select: { name: true } },
            },
          },
        },
      });

      const batches = await db.stockBatch.findMany({
        where: {
          warehouseId: warehouse.id,
          quantityOnHand: { gt: 0 },
          expiryDate: { gt: now },
        },
        select: { productId: true, quantityOnHand: true },
      });

      const onHandMap = new Map<string, number>();
      for (const b of batches) {
        onHandMap.set(b.productId, (onHandMap.get(b.productId) || 0) + b.quantityOnHand);
      }

      const lowStockItems: LowStockAlertItem[] = [];

      for (const bp of warehouseProducts) {
        const onHand = onHandMap.get(bp.productId) || 0;
        if (onHand <= bp.reorderLevel) {
          const productName = bp.product.name;

          lowStockItems.push({
            productName,
            categoryName: bp.product.category?.name || "General",
            onHand,
            reorderLevel: bp.reorderLevel,
            deficit: Math.max(0, bp.reorderLevel - onHand),
          });
        }
      }

      if (lowStockItems.length === 0) {
        continue;
      }

      // Find recipients: Owner + Warehouse Managers + Pharmacists
      const owners = await db.user.findMany({
        where: {
          role: Role.SYSTEM_ADMIN,
          isActive: true,
          notifyLowStock: true,
        },
        select: { id: true, name: true, email: true, locale: true },
      });

      const branchStaff = await db.userWarehouse.findMany({
        where: {
          warehouseId: warehouse.id,
          user: {
            isActive: true,
            notifyLowStock: true,
            role: { in: [Role.ADMIN, Role.STORE_KEEPER] },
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
      for (const bs of branchStaff) {
        recipientMap.set(bs.user.email, bs.user);
      }

      const recipients = Array.from(recipientMap.values());
      const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

      for (const recipient of recipients) {
        const dedupeKey = `LOW_STOCK_ALERT:${warehouse.id}:${todayStr}:${recipient.email}`;

        const existingLog = await db.notificationLog.findUnique({
          where: { dedupeKey },
        });

        if (existingLog && existingLog.status === "SENT") {
          skippedCount++;
          continue;
        }

        const reportUrl = `${baseUrl}/${recipient.locale || "en"}/reports/low-stock?warehouseId=${warehouse.id}`;

        try {
          const emailResult = await sendLowStockAlertEmail({
            to: recipient.email,
            name: recipient.name,
            warehouseName: warehouse.name,
            items: lowStockItems,
            url: reportUrl,
            locale: recipient.locale,
          });

          if (emailResult.success) {
            await db.notificationLog.upsert({
              where: { dedupeKey },
              create: {
                type: "LOW_STOCK_ALERT",
                toEmail: recipient.email,
                subject: `Low Stock Alert: ${lowStockItems.length} Products at ${warehouse.name}`,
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
                type: "LOW_STOCK_ALERT",
                toEmail: recipient.email,
                subject: `Low Stock Alert: ${lowStockItems.length} Products at ${warehouse.name}`,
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
          logger.error({ err, dedupeKey }, "Failed to send low stock alert to recipient");
          failedCount++;
        }
      }
    } catch (branchError) {
      logger.error({ branchError, warehouseId: warehouse.id }, "Error processing low stock alerts for warehouse");
    }
  }

  return {
    success: true,
    sentCount,
    skippedCount,
    failedCount,
  };
}
