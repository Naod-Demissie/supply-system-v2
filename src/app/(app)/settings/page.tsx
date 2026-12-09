import React from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { getSettings } from "@/features/settings/queries";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission, ForbiddenError } from "@/lib/rbac/guards";
import { Role } from "@prisma/client";
import { AccessRestricted } from "@/components/shared/AccessRestricted";
import { getWarehouses, getSalesRepsForVanAssignment } from "@/features/warehouses/queries";
import { can } from "@/lib/rbac/permissions";
import { serializeForClient } from "@/lib/serialize";
import { db } from "@/lib/db";
import { SUPPLIER_BANK_OPTIONS } from "@/lib/constants/supplier-accounts";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage({ searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const user = await requireActiveUser();
  try {
    requirePermission(user, "settings:read");
  } catch (err) {
    if (err instanceof ForbiddenError) {
      return (
        <AccessRestricted
          title="Settings Access Restricted"
          description="Only administrators and warehouse managers have access to system settings."
          backHref="/dashboard"
          backLabel="Back to Dashboard"
        />
      );
    }
    throw err;
  }

  const canViewWarehouses = can(user.role, "warehouse:read");
  const [{ tab }, setting, warehouses, salesReps, dbBankAccounts] = await Promise.all([
    searchParams,
    getSettings(),
    canViewWarehouses ? getWarehouses() : Promise.resolve([]),
    canViewWarehouses ? getSalesRepsForVanAssignment() : Promise.resolve([]),
    db.bankAccount.findMany({
      where: { isActive: true },
      orderBy: [{ createdAt: "asc" }],
    }),
  ]);
  const canEdit = user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN;

  const bankAccounts = dbBankAccounts.map((acc, idx) => {
    const matched = SUPPLIER_BANK_OPTIONS.find(
      (opt) =>
        opt.name.toLowerCase() === (acc.bankName ?? "").toLowerCase() ||
        opt.shortName.toLowerCase() === (acc.bankName ?? "").toLowerCase() ||
        opt.id.toLowerCase() === (acc.bankName ?? "").toLowerCase()
    );
    return {
      id: acc.id,
      bankId: matched?.id ?? "CBE",
      bankName: matched?.name ?? acc.bankName ?? acc.name,
      accountNumber: acc.accountNumber ?? "",
      accountHolder: acc.name,
      accountHolderName: acc.name,
      isPrimary: idx === 0,
    };
  });

  const defaultData = {
    companyName: setting?.companyName || "Your Company",
    logoDataUrl: setting?.logoDataUrl ?? null,
    tin: setting?.tin || "0000000000",
    vatRegistrationNo: setting?.vatRegistrationNo || null,
    licenseNo: setting?.licenseNo || null,
    vatRate: setting?.vatRate ? Number(setting.vatRate) : 15.0,
    pricesIncludeVat: setting?.pricesIncludeVat ?? false,
    defaultExpiryAlertDays: setting?.defaultExpiryAlertDays ?? 90,
    blockNearExpiryDays: setting?.blockNearExpiryDays ?? null,
    defaultLowStockThreshold: setting?.defaultLowStockThreshold ?? 10,
    blockSaleOnOverdue: setting?.blockSaleOnOverdue ?? true,
    overdueGraceDays: setting?.overdueGraceDays ?? 0,
    creditReminderEmails: setting?.creditReminderEmails ?? false,
    commissionEnabled: setting?.commissionEnabled ?? false,
    commissionRate: setting?.commissionRate ? Number(setting.commissionRate) : 0,
    lowStockEmailEnabled: setting?.lowStockEmailEnabled ?? true,
    expiryEmailEnabled: setting?.expiryEmailEnabled ?? true,
    dailySummaryEmailEnabled: setting?.dailySummaryEmailEnabled ?? false,
    receiptFooter: setting?.receiptFooter || null,
    defaultLocale: setting?.defaultLocale || "en",
    defaultCalendar: setting?.defaultCalendar || "ETHIOPIAN",
    weeklyOffDays: setting?.weeklyOffDays ?? ["SUNDAY"],
    absentDaysAffectPay: setting?.absentDaysAffectPay ?? true,
    bankAccounts,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Settings"}
        description={"Configure company parameters, tax rates, inventory alerts, and localized defaults."}
      />
      <SettingsForm
        initialData={defaultData}
        canEdit={canEdit}
        warehouses={serializeForClient(warehouses)}
        salesReps={serializeForClient(salesReps)}
        locale="en"
        canViewWarehouses={canViewWarehouses}
        initialTab={
          canEdit && tab === "payroll"
            ? "payroll"
            : tab === "bankAccounts" || tab === "accounts"
              ? "bankAccounts"
              : canViewWarehouses && tab === "warehouses"
                ? "warehouses"
                : "business"
        }
      />
    </div>
  );
}
