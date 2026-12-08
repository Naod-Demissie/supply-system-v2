import React from "react";
import { cookies } from "next/headers";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { requireActiveUser } from "@/lib/auth/session";
import {
  getLiveInAppAlerts,
  InAppAlertItem,
} from "@/features/notifications/queries";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { SidebarCollapseProvider } from "@/components/layout/SidebarCollapseContext";
import { CurrentUserProvider } from "@/components/shared/CurrentUserContext";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";
import { getCachedActiveWarehouses, getCachedBranding } from "@/lib/cache";
import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await requireActiveUser();
  if (sessionUser.role === Role.CUSTOMER) {
    redirect("/account");
  }
  const canSelectAllWarehouses =
    sessionUser.role === Role.SYSTEM_ADMIN ||
    sessionUser.role === Role.ADMIN ||
    sessionUser.role === Role.ACCOUNTANT;
  const cookieStore = await cookies();
  const selectedWarehouseId = cookieStore.get("active_warehouse")?.value || null;
  const initialSidebarCollapsed =
    cookieStore.get("pharmacy_sidebar_collapsed")?.value === "true";
  const calendarPref =
    (cookieStore.get("supply_calendar")?.value as
      "ETHIOPIAN" | "GREGORIAN" | undefined) ||
    sessionUser.calendarPref ||
    "ETHIOPIAN";

  let warehouses: Array<{ id: string; name: string; code?: string }> = [];
  let hasMultipleWarehouses = false;
  let companyName: string = BRAND.name;
  let logoDataUrl: string | null = null;
  let inAppAlerts: { alerts: InAppAlertItem[]; totalCount: number } = {
    alerts: [],
    totalCount: 0,
  };
  const user = sessionUser;
  const photoUrl = user.image
    ? getProfilePhotoRouteUrl(user.id, user.image) ??
      (user.image.startsWith("data:") ? user.image : null)
    : null;

  try {
    const alertsPromise = getLiveInAppAlerts(sessionUser, selectedWarehouseId, "en");
    const brandingPromise = getCachedBranding();

    if (canSelectAllWarehouses) {
      const [allWarehouses, alertsRes, branding] = await Promise.all([
        getCachedActiveWarehouses(),
        alertsPromise,
        brandingPromise,
      ]);
      hasMultipleWarehouses = allWarehouses.length > 1;
      warehouses = allWarehouses.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code || undefined,
      }));
      inAppAlerts = alertsRes;
      companyName = branding?.companyName || companyName;
      logoDataUrl = branding?.logoDataUrl ?? null;
    } else {
      const [
        allWarehouses,
        userWarehouses,
        employee,
        alertsRes,
        branding,
      ] = await Promise.all([
        getCachedActiveWarehouses(),
        db.userWarehouse.findMany({
          where: { userId: sessionUser.id },
          include: { warehouse: true },
        }),
        db.employee.findUnique({
          where: { userId: sessionUser.id },
          select: {
            warehouse: {
              select: { id: true, name: true, code: true, isActive: true, kind: true },
            },
          },
        }),
        alertsPromise,
        brandingPromise,
      ]);
      hasMultipleWarehouses = allWarehouses.length > 1;
      warehouses = userWarehouses
        .filter((ub) => ub.warehouse.isActive && ub.warehouse.kind === "WAREHOUSE")
        .map((ub) => ({
          id: ub.warehouse.id,
          name: ub.warehouse.name,
          code: ub.warehouse.code || undefined,
        }));
      if (
        employee?.warehouse?.isActive &&
        employee.warehouse.kind === "WAREHOUSE" &&
        !warehouses.some((warehouse) => warehouse.id === employee.warehouse?.id)
      ) {
        warehouses.push({
          id: employee.warehouse.id,
          name: employee.warehouse.name,
          code: employee.warehouse.code || undefined,
        });
      }
      inAppAlerts = alertsRes;
      companyName = branding?.companyName || companyName;
      logoDataUrl = branding?.logoDataUrl ?? null;
    }
  } catch {
    // If during static generation or build-time DB is unavailable
    warehouses = [];
  }

  return (
    <CurrentUserProvider
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      }}
      hasMultipleWarehouses={hasMultipleWarehouses}
    >
      <SidebarCollapseProvider initialCollapsed={initialSidebarCollapsed}>
        <div className="bg-background flex h-screen w-full overflow-hidden print:h-auto print:overflow-visible">
          {/* Desktop collapsible sidebar */}
          <div className="hidden shrink-0 p-2 transition-[width] duration-200 md:inset-y-0 md:flex md:w-fit md:flex-col print:hidden">
            <AppSidebar
              userRole={user.role}
              userName={user.name}
              userEmail={user.email}
              userPhotoUrl={photoUrl}
              companyName={companyName}
              logoDataUrl={logoDataUrl}
              className="h-full"
            />
          </div>

          {/* Main content area */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden print:overflow-visible print:h-auto">
            <div className="print:hidden">
              <AppTopbar
                warehouses={warehouses}
                companyName={companyName}
                logoDataUrl={logoDataUrl}
                canSelectAllWarehouses={canSelectAllWarehouses}
                selectedWarehouseId={selectedWarehouseId}
                calendarPref={calendarPref}
                alerts={inAppAlerts.alerts}
                alertsCount={inAppAlerts.totalCount}
                user={{
                  name: user.name,
                  email: user.email,
                  role: user.role,
                  photoUrl,
                }}
              />
            </div>

            <main className="dashboard-ui flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 print:p-0 print:overflow-visible">
              <div className="mx-auto max-w-7xl">{children}</div>
            </main>
          </div>
        </div>
      </SidebarCollapseProvider>
    </CurrentUserProvider>
  );
}
