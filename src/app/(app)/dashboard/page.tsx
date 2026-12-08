import { Suspense } from "react";
import { cookies } from "next/headers";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getActiveWarehouseId } from "@/features/inventory/warehouse-helper";
import { Role } from "@prisma/client";
import { formatRole } from "@/lib/utils";
import { PageHeader } from "@/components/shared/PageHeader";
import { SystemAdminDashboard } from "@/components/dashboard/SystemAdminDashboard";
import { AdminDashboard } from "@/components/dashboard/AdminDashboard";
import { StoreKeeperDashboard } from "@/components/dashboard/StoreKeeperDashboard";
import { SalesDashboard } from "@/components/dashboard/SalesDashboard";
import {
  getSystemAdminDashboardData,
  getAdminDashboardData,
  getStoreKeeperDashboardData,
} from "@/features/dashboard/queries";
import { getFieldHomeData } from "@/features/field/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dashboard",
};

interface DashboardPageProps {
  params: Promise<{
    locale: "en" | "am";
  }>;
}

async function DashboardContent({ locale }: { locale: string }) {
  const user = await requireActiveUser();
  requirePermission(user, "dashboard:view");

  const cookieStore = await cookies();
  const warehouseCookie = cookieStore.get("active_warehouse")?.value;
  const warehouseId =
    user.role === Role.SYSTEM_ADMIN
      ? (warehouseCookie || "ALL")
      : user.role === Role.SALES
        ? "ALL"
        : await getActiveWarehouseId(user);
  const salesData =
    user.role === Role.SALES ? await getFieldHomeData(user.id) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Title"}
        description={`${"Welcome"}, ${user.name} • ${formatRole(user.role)}`}
      />

      {user.role === Role.SYSTEM_ADMIN && (
        <SystemAdminDashboard
          locale={locale}
          selectedWarehouseId={warehouseId}
          data={await getSystemAdminDashboardData(warehouseId)}
        />
      )}

      {(user.role === Role.ADMIN || user.role === Role.ACCOUNTANT) && (
        <AdminDashboard
          locale={locale}
          selectedWarehouseId={warehouseId}
          data={await getAdminDashboardData(warehouseId)}
        />
      )}

      {user.role === Role.STORE_KEEPER && (
        <StoreKeeperDashboard
          locale={locale}
          selectedWarehouseId={warehouseId}
          data={await getStoreKeeperDashboardData(warehouseId)}
        />
      )}

      {salesData && (
        <SalesDashboard
          fieldDay={
            salesData.fieldDay
              ? {
                  id: salesData.fieldDay.id,
                  status: salesData.fieldDay.status,
                  distanceMeters: salesData.fieldDay.distanceMeters,
                  visits: salesData.fieldDay.visits.map((visit) => ({
                    id: visit.id,
                    outcome: visit.outcome,
                    customer: visit.customer,
                  })),
                  dayCloseStatus: salesData.fieldDay.dayClose?.status ?? null,
                }
              : null
          }
          vanName={
            salesData.van
              ? `${salesData.van.name} (${salesData.van.code})`
              : null
          }
          pendingIssues={salesData.pendingIssues}
          pendingReturns={salesData.pendingReturns}
          rejectedRemittances={salesData.rejectedRemittances}
          pendingRemittances={salesData.pendingRemittances}
          todaySalesTotal={salesData.todaySalesTotal}
          todaySalesCount={salesData.todaySalesCount}
          cashHeld={salesData.cashHeld}
          pingIntervalSeconds={salesData.pingIntervalSeconds}
        />
      )}
    </div>
  );
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { locale } = await params;

  return (
    <Suspense
      fallback={
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-64 bg-muted rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 bg-muted/60 rounded-lg" />
            ))}
          </div>
          <div className="h-64 bg-muted/40 rounded-lg" />
        </div>
      }
    >
      <DashboardContent locale={locale} />
    </Suspense>
  );
}
