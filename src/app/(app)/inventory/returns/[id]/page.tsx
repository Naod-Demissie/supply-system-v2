import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { StockReturnCountClient } from "@/components/field-workflow/StockReturnCountClient";
import { Badge } from "@/components/ui/badge";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { getStockReturnById } from "@/features/field-workflow/queries";

export default async function StockReturnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  if (user.role !== Role.SALES) {
    requirePermission(user, "return:count");
  }
  const { id } = await params;
  const stockReturn = await getStockReturnById(id);
  if (!stockReturn) return notFound();

  const statusLabel =
    stockReturn.status === "SUBMITTED"
      ? "Pending Approval"
      : stockReturn.status === "COUNTED"
        ? "Counted"
        : stockReturn.status === "DISCREPANCY"
          ? "Discrepancy"
          : stockReturn.status === "COMPLETED"
            ? "Completed"
            : stockReturn.status === "CANCELLED"
              ? "Cancelled"
              : stockReturn.status;

  const canApprove =
    user.role !== Role.SALES && can(user.role, "return:count");

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/returns"
        backLabel="Back to Returns"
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
            {stockReturn.salesUser.name} · Van Plate:{" "}
            <span className="font-mono font-medium">
              {stockReturn.vanWarehouse.code}
            </span>{" "}
            → {stockReturn.warehouse.name}
          </p>
        </div>
      </RecordPageHeader>
      <StockReturnCountClient
        canApprove={canApprove}
        stockReturn={{
          id: stockReturn.id,
          number: stockReturn.number,
          status: stockReturn.status,
          approvedByName: stockReturn.countedBy?.name ?? null,
          issuedByProduct: stockReturn.issuedByProduct,
          items: stockReturn.items.map((item) => {
            const firstUnit = item.product.units[0];
            const baseUnitPrice = firstUnit
              ? Number(firstUnit.defaultPrice) / (firstUnit.factor || 1)
              : Number(item.unitCost);
            return {
              id: item.id,
              productId: item.product.id,
              productName: item.product.name,
              productImageUrl: item.product.imageUrl,
              baseUnitName: item.product.baseUnitName,
              declaredQty: item.declaredQty,
              unitPrice: baseUnitPrice,
            };
          }),
        }}
      />
    </div>
  );
}
