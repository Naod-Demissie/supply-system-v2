"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmStockIssueReceiptAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { groupItemsByProduct } from "@/features/field-workflow/stock-display-utils";

export function StockIssueReceiptClient({
  issue,
}: {
  issue: {
    id: string;
    number: string;
    status: string;
    warehouseName: string;
    items: Array<{
      id: string;
      productId: string;
      productName: string;
      batchNumber: string;
      quantity: number;
      receivedQty: number | null;
    }>;
  };
}) {
  const router = useRouter();
  const [qtys, setQtys] = useState<Record<string, number>>(() => {
    const m: Record<string, number> = {};
    for (const item of issue.items) {
      m[item.id] = item.receivedQty ?? item.quantity;
    }
    return m;
  });
  const [busy, setBusy] = useState(false);
  const productGroups = groupItemsByProduct(issue.items);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      const res = await confirmStockIssueReceiptAction({
        issueId: issue.id,
        items: issue.items.map((i) => ({
          itemId: i.id,
          receivedQty: qtys[i.id] ?? i.quantity,
        })),
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Issue / reload confirmed");
      router.push("/inventory/van-stock");
      router.refresh();
    } catch {
      toast.error("Failed to confirm issue / reload");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">{issue.number}</CardTitle>
          <p className="text-xs text-muted-foreground">From {issue.warehouseName}</p>
        </div>
        <Badge variant="outline">
          {issue.status === "PENDING_RECEIPT" ? "Pending Approval" : issue.status}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3 text-sm">
          {productGroups.map(({ productId, items }) => (
            <section key={productId} className="rounded-lg border p-3">
              <p className="mb-2 font-semibold">{items[0].productName}</p>
              <div className="divide-y">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <p className="text-xs text-muted-foreground">
                      Batch {item.batchNumber} • Issued: {item.quantity}
                    </p>
                    {issue.status === "PENDING_RECEIPT" ? (
                      <Input
                        type="number"
                        min={0}
                        value={qtys[item.id] ?? item.quantity}
                        onChange={(e) =>
                          setQtys({
                            ...qtys,
                            [item.id]: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-24 text-right"
                      />
                    ) : (
                      <span className="font-semibold">
                        Received: {item.receivedQty ?? item.quantity}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        {issue.status === "PENDING_RECEIPT" && (
          <Button onClick={handleConfirm} disabled={busy} className="w-full">
            {busy ? "Confirming..." : "Confirm Issue / Reload"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
