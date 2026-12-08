import React from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { requireActiveUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { getProfilePhotoRouteUrl } from "@/lib/staff/profile-photo";
import { getOwnEmployeeLeaveDetail } from "@/features/staff/queries";
import { can } from "@/lib/rbac/permissions";
import type { ProfileLeaveData } from "@/features/staff/components/profile-leave-tab";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Profile",
};

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const query = await searchParams;
  const activeUser = await requireActiveUser();
  const canViewLeave =
    activeUser.role !== Role.SYSTEM_ADMIN &&
    can(activeUser.role, "leave:read");
  const canApplyLeave =
    activeUser.role !== Role.SYSTEM_ADMIN &&
    can(activeUser.role, "leave:apply");
  const [user, leaveResult] = await Promise.all([
    db.user.findUnique({
      where: { id: activeUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        image: true,
        locale: true,
        calendarPref: true,
        notifyLowStock: true,
        notifyExpiry: true,
        notifyDailySummary: true,
        notifyShiftVariance: true,
        notifyNewOrder: true,
      },
    }),
    canViewLeave ? getOwnEmployeeLeaveDetail() : Promise.resolve(null),
  ]);

  if (!user) {
    redirect("/login");
  }

  const { image, ...userData } = user;
  const photoUrl = getProfilePhotoRouteUrl(user.id, image);
  const leaveData: ProfileLeaveData | null = leaveResult
    ? {
        employeeId: leaveResult.employeeId,
        leaveTypes: leaveResult.leaveTypes.map((type) => ({
          id: type.id,
          name: type.name,
          shortCode: type.shortCode,
          color: type.color,
          isPaid: type.isPaid,
          annualEntitlementDays: type.annualEntitlementDays,
          requiresApproval: type.requiresApproval,
          isActive: type.isActive,
        })),
        applications: leaveResult.applications.map((application) => ({
          id: application.id,
          startDate: application.startDate.toISOString().slice(0, 10),
          endDate: application.endDate.toISOString().slice(0, 10),
          requestedDays: application.requestedDays,
          reason: application.reason,
          status: application.status,
          leaveTypeId: application.leaveTypeId,
          leaveType: {
            id: application.leaveType.id,
            name: application.leaveType.name,
            shortCode: application.leaveType.shortCode,
            color: application.leaveType.color,
            isPaid: application.leaveType.isPaid,
            annualEntitlementDays:
              application.leaveType.annualEntitlementDays,
            requiresApproval: application.leaveType.requiresApproval,
            isActive: application.leaveType.isActive,
          },
        })),
        balances: leaveResult.balances,
      }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Profile"
        description="Manage your user profile details, language, calendar, and password."
      />
      <ProfileForm
        user={userData}
        photoUrl={photoUrl}
        leaveData={leaveData}
        canViewLeave={canViewLeave}
        canApplyLeave={canApplyLeave}
        initialTab={query.tab === "leave" ? "leave" : "details"}
      />
    </div>
  );
}
