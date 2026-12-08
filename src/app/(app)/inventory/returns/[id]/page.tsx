import { notFound } from "next/navigation";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { StockReturnCountClient } from "@/components/field-workflow/StockReturnCountClient";
import { Badge } from "@/components/ui/badge";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { getStockReturnById } from "@/features/field-workflow/queries";

export default async function StockReturnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "return:count");
  const { id } = await params;
  const stockReturn = await getStockReturnById(id);
  if (!stockReturn) return notFound();
  const statusLabel =
    stockReturn.status === "SUBMITTED"
      ? "Submitted"
      : stockReturn.status === "COUNTED"
        ? "Counted"
        : stockReturn.status === "DISCREPANCY"
          ? "Discrepancy"
          : stockReturn.status === "COMPLETED"
            ? "Completed"
            : stockReturn.status === "CANCELLED"
              ? "Cancelled"
              : stockReturn.status;

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues?tab=returns"
        backLabel="Back to List"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PdfActions
              pdfHref={`/api/inventory/returns/${stockReturn.id}/pdf`}
            />
            <Badge variant="outline">{statusLabel}</Badge>
          </div>
        }
      >
        <div>
          <h1 className="text-2xl font-bold">{stockReturn.number}</h1>
          <p className="text-muted-foreground text-sm">
            {stockReturn.salesUser.name} ({stockReturn.vanWarehouse.code}) →{" "}
            {stockReturn.warehouse.name}
          </p>
        </div>
      </RecordPageHeader>
      <StockReturnCountClient
        stockReturn={{
          id: stockReturn.id,
          number: stockReturn.number,
          status: stockReturn.status,
          items: stockReturn.items.map((item) => ({
            id: item.id,
            productId: item.product.id,
            productName: item.product.name,
            baseUnitName: item.product.baseUnitName,
            batchNumber: item.batch.batchNumber,
            declaredQty: item.declaredQty,
            goodQty: item.goodQty,
            damagedQty: item.damagedQty,
            expiredQty: item.expiredQty,
          })),
        }}
      />
    </div>
  );
}
