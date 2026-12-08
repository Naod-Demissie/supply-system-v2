import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { can } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";
import { getStockIssueById } from "@/features/field-workflow/queries";
import { StockIssueReceiptClient } from "@/components/field-workflow/StockIssueReceiptClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { PdfActions } from "@/components/shared/PdfActions";
import { groupItemsByProduct } from "@/features/field-workflow/stock-display-utils";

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
  const itemGroups = groupItemsByProduct(
    issue.items.map((item) => ({ item, productId: item.product.id }))
  );

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/inventory/issues"
        backLabel="Back to Issues"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <PdfActions pdfHref={`/api/inventory/issues/${issue.id}/pdf`} />
            <Badge variant="outline">{issue.status.replace("_", " ")}</Badge>
          </div>
        }
      >
        <div>
          <h1 className="text-2xl font-bold">{issue.number}</h1>
          <p className="text-sm text-muted-foreground">
            {issue.warehouse.name} → {issue.vanWarehouse.name} ({issue.salesUser.name})
          </p>
        </div>
      </RecordPageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Issued Batches</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Batch</th>
                <th className="px-4 py-3 text-right">Issued (Base)</th>
                <th className="px-4 py-3 text-right">Received (Base)</th>
                <th className="px-4 py-3">Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {itemGroups.flatMap(({ items }) =>
                items.map(({ item }, groupIndex) => (
                  <tr key={item.id}>
                    {groupIndex === 0 && (
                      <td
                        rowSpan={items.length}
                        className="px-4 py-3 align-top font-medium"
                      >
                        {item.product.name} ({item.product.baseUnitName})
                      </td>
                    )}
                    <td className="px-4 py-3">
                      {item.batch.batchNumber} • exp{" "}
                      {new Date(item.batch.expiryDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">{item.quantity}</td>
                    <td className="px-4 py-3 text-right">
                      {item.receivedQty ?? "—"}
                    </td>
                    <td className="px-4 py-3">{item.resolution ?? "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {issue.status === "DISCREPANCY" && can(user.role, "issue:resolve") && (
        <Card>
          <CardContent className="py-4 text-sm text-muted-foreground">
            Discrepancy recorded — resolve via StoreKeeper/Admin workflow.
          </CardContent>
        </Card>
      )}

      {user.role === Role.SALES &&
        issue.status === "PENDING_RECEIPT" &&
        can(user.role, "issue:confirmReceipt") && (
          <StockIssueReceiptClient
            issue={{
              id: issue.id,
              number: issue.number,
              status: issue.status,
              warehouseName: issue.warehouse.name,
              items: issue.items.map((item) => ({
                id: item.id,
                productId: item.product.id,
                productName: item.product.name,
                batchNumber: item.batch.batchNumber,
                quantity: item.quantity,
                receivedQty: item.receivedQty,
              })),
            }}
          />
        )}
    </div>
  );
}
