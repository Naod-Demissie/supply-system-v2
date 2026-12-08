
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

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues?tab=issues"
        backLabel="Back to List"
      >
        <div>
          <h1 className="text-2xl font-bold">Issue Stock to Van</h1>
          <p className="text-muted-foreground text-sm">
            Allocate warehouse batches to a sales rep van
          </p>
        </div>
      </RecordPageHeader>
      <StockIssueFormClient
        warehouses={options.warehouses}
        salesReps={options.salesReps}
        products={options.products}
        stockAvailability={options.stockAvailability}
        initialRequest={request}
      />
    </div>
  );
}
