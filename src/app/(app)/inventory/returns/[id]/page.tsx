import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { StockReturnCountClient } from "@/components/field-workflow/StockReturnCountClient";
import { InventoryStockReturnFormClient } from "@/components/field-workflow/InventoryStockReturnFormClient";
import { Badge } from "@/components/ui/badge";
import { requireActiveUser } from "@/lib/auth/session";
import { ForbiddenError } from "@/lib/rbac/guards";
import { can, canAny } from "@/lib/rbac/permissions";
import {
  getInventoryReturnFormOptions,
  getStockReturnById,
} from "@/features/field-workflow/queries";

export default async function StockReturnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  if (user.role !== Role.SALES && !canAny(user.role, ["issue:read", "return:count"])) {
    throw new ForbiddenError("Missing permission to view stock return");
  }
  const { id } = await params;
  const stockReturn = await getStockReturnById(id);
  if (!stockReturn) return notFound();

  const canCreateReturn = can(user.role, "return:create");

  if (stockReturn.status === "DRAFT" && canCreateReturn) {
    const options = await getInventoryReturnFormOptions();
    const isAdmin =
      user.role === Role.ADMIN || user.role === Role.SYSTEM_ADMIN;
    return (
      <div className="space-y-6">
        <RecordPageHeader
          backHref="/inventory/returns"
          backLabel="Back to Returns"
          actions={<Badge variant="secondary">Draft</Badge>}
        >
          <div>
            <h1 className="text-2xl font-bold">{stockReturn.number} (Draft)</h1>
            <p className="text-muted-foreground text-sm">
              Edit draft return quantities or submit for store keeper approval.
            </p>
          </div>
        </RecordPageHeader>
        <InventoryStockReturnFormClient
          warehouses={options.warehouses}
          vans={options.vans.flatMap((van) =>
            van.ownerUser ? [{ ...van, ownerUser: van.ownerUser }] : []
          )}
          isAdmin={isAdmin}
          initialDraft={{
            id: stockReturn.id,
            number: stockReturn.number,
            warehouseId: stockReturn.warehouseId,
            salesUserId: stockReturn.salesUserId,
            notes: stockReturn.notes,
            items: stockReturn.items.map((item) => ({
              productId: item.productId,
              declaredQty: item.declaredQty,
            })),
          }}
        />
      </div>
    );
  }

  const statusLabel =
    stockReturn.status === "DRAFT"
      ? "Draft"
      : stockReturn.status === "SUBMITTED"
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
            </span>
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
