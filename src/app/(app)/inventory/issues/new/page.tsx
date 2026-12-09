import { Role } from "@prisma/client";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { StockIssueFormClient } from "@/components/field-workflow/StockIssueFormClient";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import {
  getStockIssueFormOptions,
  getStockRequestForIssue,
} from "@/features/field-workflow/queries";

interface NewStockIssuePageProps {
  searchParams: Promise<{ requestId?: string }>;
}

export default async function NewStockIssuePage({
  searchParams,
}: NewStockIssuePageProps) {
  const user = await requireActiveUser();
  requirePermission(user, "issue:create");
  const params = await searchParams;
  const [options, request] = await Promise.all([
    getStockIssueFormOptions(),
    params.requestId ? getStockRequestForIssue(params.requestId) : null,
  ]);
  const isAdmin =
    user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues"
        backLabel="Back to Issues"
      >
        <div>
          <h1 className="text-2xl font-bold">Issue Stock to Sales Rep</h1>
          <p className="text-muted-foreground text-sm">
            Select a sales rep and enter quantities for products to issue.
          </p>
        </div>
      </RecordPageHeader>
      <StockIssueFormClient
        warehouses={options.warehouses}
        salesReps={options.salesReps}
        products={options.products}
        stockAvailability={options.stockAvailability}
        initialRequest={request}
        isAdmin={isAdmin}
      />
    </div>
  );
}
