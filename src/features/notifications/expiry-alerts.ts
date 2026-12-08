import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { sendExpiryAlertEmail, ExpiryAlertItem } from "@/lib/email/templates";
import { logger } from "@/lib/logger";

function getAddisDateString(date: Date = new Date()): string {
  // Africa/Addis_Ababa is UTC+3 with no DST
  const addisTime = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  return addisTime.toISOString().slice(0, 10);
}

export async function processExpiryAlerts() {
  const setting = await db.setting.findFirst({
    select: {
      expiryEmailEnabled: true,
      defaultExpiryAlertDays: true,
    },
  });

  if (!setting || !setting.expiryEmailEnabled) {
    return {
      success: true,
      message: "Expiry email alerts are disabled in settings",
      sentCount: 0,
      skippedCount: 0,
    };
  }

  const alertDays = setting.defaultExpiryAlertDays ?? 90;
  const now = new Date();
  const thresholdDate = new Date();
  thresholdDate.setDate(now.getDate() + alertDays);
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
      // Find expiring or expired batches with positive inventory (only where trackExpiry is true)
      const batches = await db.stockBatch.findMany({
        where: {
          warehouseId: warehouse.id,
          quantityOnHand: { gt: 0 },
          expiryDate: { lte: thresholdDate },
          product: { trackExpiry: true },
        },
        include: {
          product: { select: { name: true, brandName: true } },
        },
        orderBy: { expiryDate: "asc" },
      });

      if (batches.length === 0) {
        continue;
      }

      const alertItems: ExpiryAlertItem[] = batches.map((b) => {
        const isExpired = b.expiryDate < now;
        const diffMs = b.expiryDate.getTime() - now.getTime();
        const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        const productName = b.product.name;

        return {
          productName,
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate.toISOString().slice(0, 10),
          daysRemaining,
          isExpired,
          quantity: b.quantityOnHand,
        };
      });

      // Find recipients: Owner + Warehouse Managers + Pharmacists
      const owners = await db.user.findMany({
        where: {
          role: Role.SYSTEM_ADMIN,
          isActive: true,
          notifyExpiry: true,
        },
        select: { id: true, name: true, email: true, locale: true },
      });

      const branchStaff = await db.userWarehouse.findMany({
        where: {
          warehouseId: warehouse.id,
          user: {
            isActive: true,
            notifyExpiry: true,
            role: { in: [Role.ADMIN, Role.STORE_KEEPER] },
          },
        },
        include: {
          user: { select: { id: true, name: true, email: true, locale: true } },
        },
      });

      // Deduplicate recipients by email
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
        const dedupeKey = `EXPIRY_ALERT:${warehouse.id}:${todayStr}:${recipient.email}`;

        // Check dedupe log
        const existingLog = await db.notificationLog.findUnique({
          where: { dedupeKey },
        });

        if (existingLog && existingLog.status === "SENT") {
          skippedCount++;
          continue;
        }

        const reportUrl = `${baseUrl}/${recipient.locale || "en"}/reports/expiry?warehouseId=${warehouse.id}`;

        try {
          const emailResult = await sendExpiryAlertEmail({
            to: recipient.email,
            name: recipient.name,
            warehouseName: warehouse.name,
            alertDays,
            items: alertItems,
            url: reportUrl,
            locale: recipient.locale,
          });

          if (emailResult.success) {
            await db.notificationLog.upsert({
              where: { dedupeKey },
              create: {
                type: "EXPIRY_ALERT",
                toEmail: recipient.email,
                subject: `Expiry Alert: ${alertItems.length} Batches at ${warehouse.name}`,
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
                type: "EXPIRY_ALERT",
                toEmail: recipient.email,
                subject: `Expiry Alert: ${alertItems.length} Batches at ${warehouse.name}`,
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
          logger.error({ err, dedupeKey }, "Failed to send expiry alert to recipient");
          failedCount++;
        }
      }
    } catch (branchError) {
      logger.error({ branchError, warehouseId: warehouse.id }, "Error processing expiry alerts for warehouse");
    }
  }

  return {
    success: true,
    sentCount,
    skippedCount,
    failedCount,
  };
}
