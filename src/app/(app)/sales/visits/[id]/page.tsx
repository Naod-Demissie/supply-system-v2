import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { SalesVisitClient } from "@/components/sales/SalesVisitClient";
import { PageHeader } from "@/components/shared/PageHeader";

export default async function FieldVisitPage({ params }: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "field:access");
  const { id } = await params;

  const visit = await db.visit.findFirst({
    where: { id, userId: user.id },
    include: {
      customer: { select: { businessName: true, phone: true } },
    },
  });
  if (!visit) return notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={"Customer Visit"}
        description={"Record the outcome of this visit."}
      />
      <SalesVisitClient
        visit={{
          id: visit.id,
          customerId: visit.customerId,
          customerName: visit.customer.businessName,
          customerPhone: visit.customer.phone,
          outcome: visit.outcome,
          notes: visit.notes,
        }}
      />
    </div>
  );
}
