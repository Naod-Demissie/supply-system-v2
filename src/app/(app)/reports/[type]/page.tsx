import { notFound, redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/shared/PageHeader";
import { ReportsNavTabs } from "@/components/reports/ReportsNavTabs";
import { ReportFilterBar } from "@/components/reports/ReportFilterBar";
import { SalesReportView } from "@/components/reports/SalesReportView";
import { ProfitReportView } from "@/components/reports/ProfitReportView";
import { InventoryValuationReportView } from "@/components/reports/InventoryValuationReportView";
import { ExpiryReportView } from "@/components/reports/ExpiryReportView";
import { LowStockReportView } from "@/components/reports/LowStockReportView";
import { PayablesReportView } from "@/components/reports/PayablesReportView";
import { CreditReceivableReportView } from "@/components/reports/CreditReceivableReportView";
import { parseReportDateRange } from "@/lib/calendar/date-utils";
import { AlertCircle } from "lucide-react";
import {
  getSalesReport,
  getProfitReport,
  getInventoryValuationReport,
  getExpiryReport,
  getLowStockReport,
  getPayablesReport,
  getCreditReceivableReport,
} from "@/features/reports/queries";

export const dynamic = "force-dynamic";

const VALID_TYPES = [
  "sales",
  "profit",
  "valuation",
  "expiry",
  "low-stock",
  "payables",
  "credit",
] as const;

type ReportType = (typeof VALID_TYPES)[number];

interface ReportPageProps {
  params: Promise<{type: string }>;
  searchParams: Promise<{
    warehouseId?: string;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    alertDays?: string;
  }>;
}

export default async function ReportTypePage({ params, searchParams,
}: ReportPageProps) {
  const user = await requireActiveUser();

  requirePermission(user, "report:view");

  const { type } = await params;
  if (!VALID_TYPES.includes(type as ReportType)) {
    notFound();
  }

  // Sales reps may view only their own sales performance report
  if (user.role === Role.SALES && type !== "sales") {
    redirect("/reports/sales");
  }

  // Store Keeper restricted to stock reports
  if (
    user.role === Role.STORE_KEEPER &&
    !["valuation", "expiry", "low-stock"].includes(type)
  ) {
    redirect("/reports/valuation");
  }

  // Accountant restricted to financial reports
  if (
    user.role === Role.ACCOUNTANT &&
    !["sales", "profit", "payables", "credit"].includes(type)
  ) {
    redirect("/reports/sales");
  }

  const query = await searchParams;
  const canViewAllWarehouses =
    user.role === Role.SYSTEM_ADMIN ||
    user.role === Role.ADMIN ||
    user.role === Role.ACCOUNTANT;

  // Fetch warehouses accessible to the user
  let accessibleWarehouses: Array<{ id: string; name: string; code: string }> =
    [];
  if (canViewAllWarehouses) {
    accessibleWarehouses = await db.warehouse.findMany({
      where: { isActive: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    });
  } else {
    const userWarehouses = await db.userWarehouse.findMany({
      where: { userId: user.id },
      include: {
        warehouse: {
          select: { id: true, name: true, code: true, isActive: true },
        },
      },
    });
    accessibleWarehouses = userWarehouses
      .filter((ub) => ub.warehouse.isActive)
      .map((ub) => ub.warehouse);
  }

  // Resolve warehouseId
  let selectedWarehouseId = query.warehouseId;
  if (!selectedWarehouseId) {
    selectedWarehouseId = canViewAllWarehouses ? "ALL" : accessibleWarehouses[0]?.id || "";
  } else if (!canViewAllWarehouses && selectedWarehouseId === "ALL") {
    selectedWarehouseId = accessibleWarehouses[0]?.id || "";
  }

  const dateFromParam = query.date || query.dateFrom;
  const dateToParam = query.date || query.dateTo;
  const { dateFrom, dateTo, isReversed } = parseReportDateRange(
    dateFromParam,
    dateToParam
  );
  const alertDays = query.alertDays ? parseInt(query.alertDays, 10) : undefined;

  const titles: Record<ReportType, { title: string; desc: string }> = {
    sales: {
      title: "Sales Report",
      desc: "Breakdown of completed sales, channels, payment methods, and revenue.",
    },
    profit: {
      title: "Gross & Net Profit",
      desc: "Revenue minus Cost of Goods Sold and operational warehouse expenses.",
    },
    valuation: {
      title: "Inventory Valuation",
      desc: "Total monetary value of current physical stock based on batch purchase costs.",
    },
    expiry: {
      title: "Expiry Risk Report",
      desc: "Batches expired or approaching expiry within the next 30 to 365 days.",
    },
    "low-stock": {
      title: "Low Stock & Reorder Alerts",
      desc: "Items with current on-hand stock at or below their designated warehouse reorder thresholds.",
    },
    payables: {
      title: "Supplier Payables",
      desc: "Outstanding unpaid and partially paid supplier invoices with aging status.",
    },
    credit: {
      title: "Customer Credit Receivables",
      desc: "Outstanding debt owed by credit customers and corporate billing accounts.",
    },
  };

  const currentMeta = titles[type as ReportType];

  const reportFilters = (
    <div className="space-y-3">
      <ReportFilterBar
        reportType={type}
        warehouses={accessibleWarehouses}
        currentBranchId={selectedWarehouseId}
        canSelectAllWarehouses={canViewAllWarehouses}
        date={query.date}
        dateFrom={query.dateFrom}
        dateTo={query.dateTo}
        alertDays={alertDays}
        showDateFilter={type === "sales" || type === "profit"}
        showAlertDaysFilter={type === "expiry"}
      />

      {isReversed && (
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border p-4 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            Invalid date range: The <strong>From</strong> date ({query.dateFrom}
            ) cannot be after the <strong>Through</strong> date ({query.dateTo}
            ). Please adjust the filters.
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={currentMeta.title} description={currentMeta.desc} />

      <ReportsNavTabs userRole={user.role} locale="en" />

      {type === "sales" && (
        <SalesReportView
          filters={reportFilters}
          data={await getSalesReport({
            warehouseId: selectedWarehouseId,
            dateFrom,
            dateTo,
            soldById: user.role === Role.SALES ? user.id : undefined,
          })}
        />
      )}

      {type === "profit" && (
        <ProfitReportView
          filters={reportFilters}
          data={await getProfitReport({
            warehouseId: selectedWarehouseId,
            dateFrom,
            dateTo,
          })}
        />
      )}

      {type === "valuation" && (
        <InventoryValuationReportView
          filters={reportFilters}
          data={await getInventoryValuationReport({
            warehouseId: selectedWarehouseId,
          })}
        />
      )}

      {type === "expiry" && (
        <ExpiryReportView
          filters={reportFilters}
          data={await getExpiryReport({
            warehouseId: selectedWarehouseId,
            alertDays,
          })}
        />
      )}

      {type === "low-stock" && (
        <LowStockReportView
          filters={reportFilters}
          data={await getLowStockReport({
            warehouseId: selectedWarehouseId,
          })}
        />
      )}

      {type === "payables" && (
        <PayablesReportView
          filters={reportFilters}
          data={await getPayablesReport({
            warehouseId: selectedWarehouseId,
          })}
        />
      )}

      {type === "credit" && (
        <CreditReceivableReportView
          filters={reportFilters}
          data={await getCreditReceivableReport({
            warehouseId: selectedWarehouseId,
          })}
        />
      )}
    </div>
  );
}
