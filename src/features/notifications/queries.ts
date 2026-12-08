import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { AppUser } from "@/lib/auth/session";
import { Role, SupplierInvoiceStatus } from "@prisma/client";

export interface InAppAlertItem {
  id: string;
  type: "EXPIRY" | "LOW_STOCK" | "OVERDUE_INVOICE";
  title: string;
  description: string;
  severity: "destructive" | "warning" | "info";
  href: string;
  timestamp: Date;
}

const getCachedLiveInAppAlerts = unstable_cache(
  async (
    canSeeInventoryAlerts: boolean,
    canSeeFinancialAlerts: boolean,
    warehouseId: string | null,
    locale: string
  ): Promise<{ alerts: InAppAlertItem[]; totalCount: number }> => {
    const alerts: InAppAlertItem[] = [];
    const now = new Date();

    const thresholdDate = new Date(now);
    thresholdDate.setDate(now.getDate() + 90);

    const warehouseFilter =
      warehouseId && warehouseId !== "ALL" ? { warehouseId } : {};

    // Run all independent alert queries concurrently in a single round trip
    const [expiringBatches, warehouseProducts, liveBatchTotals, overdueInvoices] =
      await Promise.all([
        canSeeInventoryAlerts
          ? db.stockBatch.findMany({
              where: {
                ...warehouseFilter,
                quantityOnHand: { gt: 0 },
                expiryDate: { lte: thresholdDate },
                product: { trackExpiry: true },
              },
              include: {
                product: { select: { brandName: true, name: true } },
                warehouse: { select: { name: true } },
              },
              orderBy: { expiryDate: "asc" },
              take: 6,
            })
          : Promise.resolve([]),
        canSeeInventoryAlerts
          ? db.warehouseProduct.findMany({
              where: {
                ...warehouseFilter,
                isListed: true,
              },
              include: {
                product: { select: { brandName: true, name: true } },
                warehouse: { select: { name: true } },
              },
              take: 20,
            })
          : Promise.resolve([]),
        canSeeInventoryAlerts
          ? db.stockBatch.groupBy({
              by: ["warehouseId", "productId"],
              where: {
                ...warehouseFilter,
                quantityOnHand: { gt: 0 },
                expiryDate: { gt: now },
              },
              _sum: { quantityOnHand: true },
            })
          : Promise.resolve([]),
        canSeeFinancialAlerts
          ? db.supplierInvoice.findMany({
              where: {
                ...warehouseFilter,
                status: {
                  in: [
                    SupplierInvoiceStatus.UNPAID,
                    SupplierInvoiceStatus.PARTIALLY_PAID,
                  ],
                },
                dueDate: { lt: now },
              },
              include: {
                supplier: { select: { name: true } },
                warehouse: { select: { name: true } },
              },
              orderBy: { dueDate: "asc" },
              take: 4,
            })
          : Promise.resolve([]),
      ]);

    // 1. Expiry alerts
    if (canSeeInventoryAlerts) {
      for (const b of expiringBatches) {
        const isExpired = b.expiryDate < now;
        const diffMs = b.expiryDate.getTime() - now.getTime();
        const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        const prodName = b.product.name;

        const isAm = locale === "am";
        const isOm = locale === "om";

        let title = isExpired ? `Expired: ${prodName}` : `Expiring Soon: ${prodName}`;
        let description = isExpired
          ? `Batch ${b.batchNumber} expired (${b.quantityOnHand} units at ${b.warehouse.name})`
          : `Batch ${b.batchNumber} expires in ${daysLeft} days (${b.quantityOnHand} units at ${b.warehouse.name})`;

        if (isAm) {
          title = isExpired ? `ጊዜው ያለፈበት፦ ${prodName}` : `በቅርቡ የሚያበቃ፦ ${prodName}`;
          description = isExpired
            ? `ባች ${b.batchNumber} ጊዜው አልፏል (${b.quantityOnHand} ፍሬ በ${b.warehouse.name})`
            : `ባች ${b.batchNumber} በ${daysLeft} ቀናት ውስጥ ያበቃል (${b.quantityOnHand} ፍሬ በ${b.warehouse.name})`;
        } else if (isOm) {
          title = isExpired ? `Yeroon kan darbe: ${prodName}` : `Dhiyootti kan darbu: ${prodName}`;
          description = isExpired
            ? `Baajiin ${b.batchNumber} yeroon darbeera (${b.quantityOnHand} ${b.warehouse.name} irratti)`
            : `Baajiin ${b.batchNumber} guyyaa ${daysLeft} keessatti darba (${b.quantityOnHand} ${b.warehouse.name} irratti)`;
        }

        alerts.push({
          id: `exp-${b.id}`,
          type: "EXPIRY",
          title,
          description,
          severity: isExpired ? "destructive" : "warning",
          href: `/${locale}/inventory/${b.productId}`,
          timestamp: b.expiryDate,
        });
      }

      // 2. Low Stock Alerts
      const onHandMap = new Map<string, number>();
      for (const b of liveBatchTotals) {
        onHandMap.set(
          `${b.warehouseId}:${b.productId}`,
          b._sum.quantityOnHand ?? 0
        );
      }

      let lowCount = 0;
      for (const bp of warehouseProducts) {
        if (lowCount >= 5) break;
        const onHand = onHandMap.get(`${bp.warehouseId}:${bp.productId}`) || 0;
        if (onHand <= bp.reorderLevel) {
          lowCount++;
          const prodName = bp.product.name;

          const isAm = locale === "am";
          const isOm = locale === "om";

          let title = onHand === 0 ? `Out of Stock: ${prodName}` : `Low Stock: ${prodName}`;
          let description = `${onHand} units on hand vs ${bp.reorderLevel} reorder level at ${bp.warehouse.name}`;

          if (isAm) {
            title = onHand === 0 ? `ከክምችት ያለቀ፦ ${prodName}` : `ዝቅተኛ ክምችት፦ ${prodName}`;
            description = `${onHand} ፍሬ ክምችት vs ${bp.reorderLevel} የድጋሚ ማዘዣ መጠን በ${bp.warehouse.name}`;
          } else if (isOm) {
            title = onHand === 0 ? `Kuusaa kan dhumate: ${prodName}` : `Kuusaa gadi aanaa: ${prodName}`;
            description = `${onHand} kuusaa jiru vs ${bp.reorderLevel} sadarkaa ajaja lammataa ${bp.warehouse.name} irratti`;
          }

          alerts.push({
            id: `low-${bp.id}`,
            type: "LOW_STOCK",
            title,
            description,
            severity: onHand === 0 ? "destructive" : "warning",
            href: `/${locale}/inventory/${bp.productId}`,
            timestamp: bp.updatedAt,
          });
        }
      }
    }

    // 3. Overdue supplier invoices (Admin and System Admin only)
    if (canSeeFinancialAlerts) {
      for (const inv of overdueInvoices) {
        const balanceDue = inv.amount.minus(inv.paidAmount).toFixed(2);
        const isAm = locale === "am";
        const isOm = locale === "om";

        let title = `Overdue Invoice: ${inv.invoiceNo}`;
        let description = `ETB ${balanceDue} due to ${inv.supplier.name} at ${inv.warehouse.name}`;

        if (isAm) {
          title = `የዘገየ ደረሰኝ፦ ${inv.invoiceNo}`;
          description = `ETB ${balanceDue} ለ${inv.supplier.name} በ${inv.warehouse.name} ያልተከፈለ`;
        } else if (isOm) {
          title = `Nagahee yeroon darbe: ${inv.invoiceNo}`;
          description = `ETB ${balanceDue} ${inv.supplier.name}f ${inv.warehouse.name} irratti kan kaffalamuu qabu`;
        }

        alerts.push({
          id: `inv-${inv.id}`,
          type: "OVERDUE_INVOICE",
          title,
          description,
          severity: "destructive",
          href: `/${locale}/reports/payables?warehouse=${inv.warehouseId}`,
          timestamp: inv.dueDate || inv.invoiceDate,
        });
      }
    }

    return {
      alerts,
      totalCount: alerts.length,
    };
  },
  ["live-in-app-alerts"],
  { revalidate: 60 }
);

export async function getLiveInAppAlerts(
  user: AppUser,
  warehouseId?: string | null,
  locale = "en"
): Promise<{ alerts: InAppAlertItem[]; totalCount: number }> {
  const canSeeInventoryAlerts = user.role !== Role.SALES;
  const canSeeFinancialAlerts =
    user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN;

  const result = await getCachedLiveInAppAlerts(
    canSeeInventoryAlerts,
    canSeeFinancialAlerts,
    warehouseId ?? null,
    locale
  );

  return {
    alerts: result.alerts.map((a) => ({
      ...a,
      timestamp: new Date(a.timestamp),
    })),
    totalCount: result.totalCount,
  };
}
