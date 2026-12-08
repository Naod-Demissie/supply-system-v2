
import { PageHeader } from "@/components/shared/PageHeader";
import { StaffNavigation } from "@/features/staff/components/staff-navigation";
import { PayrollPageClient } from "@/features/staff/components/payroll-page-client";
import { getPayrollPageData } from "@/features/staff/queries";
import { requireActiveUser } from "@/lib/auth/session";
import { Role } from "@prisma/client";

import { AccessRestricted } from "@/components/shared/AccessRestricted";
import { serializeForClient } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function PayrollPage({ }: {
  params: Promise<{ locale: "en" | "am" }>;
}) {
  const user = await requireActiveUser();
  if (
    user.role !== Role.SYSTEM_ADMIN &&
    user.role !== Role.ADMIN &&
    user.role !== Role.ACCOUNTANT &&
    user.role !== Role.SALES
  ) {
    return (
      <AccessRestricted
        title="Payroll Access Restricted"
        description="Payroll generation and salary records are restricted to Admin, System Admin, and Accountant."
        backHref="/dashboard"
        backLabel="Return to Dashboard"
      />
    );
  }

  const data = await getPayrollPageData();
  const serializedData = serializeForClient(data);
  return (
    <div className="space-y-5">
      <PageHeader title="Payroll" description="Manage staff salaries, deductions, and payslips" />
      <StaffNavigation showPayroll />
      <PayrollPageClient
        employees={serializedData.employees}
        slips={serializedData.slips}
        settings={serializedData.settings}
        locale="en"
        calendar={serializedData.calendar}
      />
    </div>
  );
}
