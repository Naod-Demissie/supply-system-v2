import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";
import {
  getAddisAbabaDateOnly,
  getAddisAbabaTodayDateOnly,
} from "@/lib/calendar/date-utils";
import {
  getStockIssueById,
  getStockIssueFormOptions,
} from "@/features/field-workflow/queries";
import { StockIssueReceiptClient } from "@/components/field-workflow/StockIssueReceiptClient";
import { StockIssueFormClient } from "@/components/field-workflow/StockIssueFormClient";
import { StockIssueDetailClient } from "@/components/field-workflow/StockIssueDetailClient";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";

export default async function StockIssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveUser();
  requirePermission(user, "issue:read");

  const { id } = await params;
  const issue = await getStockIssueById(id);
  if (!issue) return notFound();

  const canCreateOrReload = can(user.role, "issue:create");
  const isIssuedToday =
    getAddisAbabaDateOnly(issue.createdAt) === getAddisAbabaTodayDateOnly();
  const canReload =
    canCreateOrReload &&
    isIssuedToday &&
    issue.purpose !== "ONLINE_DISPATCH";

  if (issue.status === "DRAFT" && canCreateOrReload) {
    const formOptions = await getStockIssueFormOptions();
    return (
      <div className="space-y-6">
        <RecordPageHeader
          backHref="/inventory/issues"
          backLabel="Back to Issues"
          actions={<Badge variant="secondary">DRAFT</Badge>}
        >
          <div>
            <h1 className="text-2xl font-bold">{issue.number} (Draft)</h1>
            <p className="text-muted-foreground text-sm">
              Edit draft quantities or finalize to deduct warehouse stock.
            </p>
          </div>
        </RecordPageHeader>
        <StockIssueFormClient
          initialRequest={null}
          initialDraft={{
            id: issue.id,
            number: issue.number,
            warehouseId: issue.warehouseId,
            salesUserId: issue.salesUserId,
            notes: issue.notes,
            items: issue.items.map((item) => ({
              productId: item.productId,
              productUnitId: item.productUnitId,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
              remark: item.remark,
            })),
          }}
          warehouses={formOptions.warehouses}
          salesReps={formOptions.salesReps}
          products={formOptions.products}
          stockAvailability={formOptions.stockAvailability}
          isAdmin={
            user.role === Role.SYSTEM_ADMIN || user.role === Role.ADMIN
          }
        />
      </div>
    );
  }

  const formOptions = canReload ? await getStockIssueFormOptions() : null;
  const pendingReceiptItems = issue.items.filter(
    (item) => !item.isDraft && item.receivedQty === null && item.batch !== null
  );

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues"
        backLabel="Back to Issues"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {issue.status !== "DRAFT" && (
              <PdfActions pdfHref={`/api/inventory/issues/${issue.id}/pdf`} />
            )}
            <Badge variant="outline">
              {issue.purpose === "ONLINE_DISPATCH" ? "Online Order" : "Van Load"}
            </Badge>
            <Badge variant="outline">
              {issue.status === "PENDING_APPROVAL"
                ? "Pending Approval"
                : issue.status.replace("_", " ")}
            </Badge>
          </div>
        }
      >
        <div>
          <h1 className="text-2xl font-bold">{issue.number}</h1>
          <p className="text-muted-foreground text-sm">
            {issue.salesUser.name} · Van Plate:{" "}
            <span className="font-mono font-medium">
              {issue.vanWarehouse.code}
            </span>
            {issue.request ? ` · Req: ${issue.request.number}` : ""}
            {issue.salesOrder ? (
              <>
                {" · Order: "}
                <Link
                  href={`/orders/${issue.salesOrder.id}`}
                  className="text-primary font-mono font-medium hover:underline"
                >
                  {issue.salesOrder.number}
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </RecordPageHeader>

      <StockIssueDetailClient
        issueId={issue.id}
        warehouseId={issue.warehouseId}
        issueStatus={issue.status}
        canReload={canReload}
        stockAvailability={formOptions?.stockAvailability ?? []}
        items={issue.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          productUnitId: item.productUnitId,
          quantity: item.quantity,
          receivedQty: item.receivedQty,
          unitCost: Number(item.unitCost),
          unitPrice: Number(item.unitPrice),
          reloadNumber: item.reloadNumber,
          isDraft: item.isDraft,
          remark: item.remark,
          resolution: item.resolution,
          createdAt: item.createdAt.toISOString(),
          product: {
            id: item.product.id,
            name: item.product.name,
            sku: item.product.sku,
            baseUnitName: item.product.baseUnitName,
            imageUrl: item.product.imageUrl,
            units: item.product.units.map((u) => ({
              id: u.id,
              name: u.name,
              factor: u.factor,
              defaultPrice: Number(u.defaultPrice),
            })),
          },
          batch: item.batch
            ? {
                id: item.batch.id,
                batchNumber: item.batch.batchNumber,
                expiryDate: item.batch.expiryDate.toISOString(),
              }
            : null,
        }))}
        catalogProducts={
          formOptions?.products.map((p) => ({
            id: p.id,
            name: p.name,
            imageUrl: p.imageUrl ?? null,
            baseUnitName: p.baseUnitName,
            units: p.units,
          })) ?? []
        }
      />

      {issue.status === "DISCREPANCY" && can(user.role, "issue:resolve") && (
        <Card>
          <CardContent className="text-muted-foreground py-4 text-sm">
            Discrepancy recorded — resolve via StoreKeeper/Admin workflow.
          </CardContent>
        </Card>
      )}

      {user.role === Role.SALES &&
        issue.status === "PENDING_APPROVAL" &&
        can(user.role, "issue:confirmReceipt") &&
        pendingReceiptItems.length > 0 && (
          <StockIssueReceiptClient
            issue={{
              id: issue.id,
              number: issue.number,
              status: issue.status,
              warehouseName: issue.warehouse.name,
              items: pendingReceiptItems.map((item) => ({
                id: item.id,
                productId: item.product.id,
                productName: item.product.name,
                batchNumber: item.batch!.batchNumber,
                quantity: item.quantity,
                receivedQty: item.receivedQty,
              })),
            }}
          />
        )}
    </div>
  );
}
