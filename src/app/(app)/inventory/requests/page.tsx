import { requireActiveUser } from "@/lib/auth/session";
import { requirePermission } from "@/lib/rbac/guards";
import { listStockRequests } from "@/features/field-workflow/queries";
import { Card, CardContent } from "@/components/ui/card";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { Badge } from "@/components/ui/badge";

export default async function StockRequestsPage() {
  const user = await requireActiveUser();
  requirePermission(user, "request:manage");

  const requests = await listStockRequests();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Stock Requests</h1>
        <p className="text-sm text-muted-foreground">
          Field sales replenishment requests awaiting warehouse issue
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {requests.length === 0 ? (
            <TableEmptyState title="No stock requests submitted yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Request #</th>
                    <th className="px-4 py-3">Sales Rep</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium">{r.number}</td>
                      <td className="px-4 py-3">{r.salesUser.name}</td>
                      <td className="px-4 py-3">
                        {r.items
                          .map((i) => `${i.product.name} (${i.quantity} ${i.productUnit.name})`)
                          .join(", ")}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{r.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
