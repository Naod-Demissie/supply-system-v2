"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Package } from "lucide-react";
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
      imageUrl?: string | null;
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
  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>({});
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
      toast.success("Receipt confirmed");
      router.push("/inventory/van-stock");
      router.refresh();
    } catch {
      toast.error("Failed to confirm receipt");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base">Confirm Stock Receipt</CardTitle>
          <p className="text-xs text-muted-foreground">{issue.number}</p>
        </div>
        <Badge variant="outline">
          {issue.status === "PENDING_APPROVAL" ? "Pending Approval" : issue.status}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3 text-sm">
          {productGroups.map(({ productId, items }) => (
            <section key={productId} className="rounded-lg border p-3">
              <div className="mb-2 flex items-center gap-3">
                <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md border">
                  {items[0].imageUrl ? (
                    <Image
                      src={items[0].imageUrl}
                      alt={items[0].productName}
                      fill
                      unoptimized
                      sizes="40px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                      <Package className="size-4" />
                    </div>
                  )}
                </div>
                <p className="font-semibold">{items[0].productName}</p>
              </div>
              <div className="divide-y">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <p className="text-xs text-muted-foreground">
                      Issued: {item.quantity}
                    </p>
                    {issue.status === "PENDING_APPROVAL" ? (
                      <Input
                        type="number"
                        min={0}
                        value={qtyInputs[item.id] ?? String(qtys[item.id] ?? item.quantity)}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setQtyInputs((prev) => ({ ...prev, [item.id]: raw }));
                          if (raw === "") {
                            setQtys((prev) => ({ ...prev, [item.id]: 0 }));
                          } else {
                            const parsed = Math.floor(Number(raw));
                            if (!Number.isNaN(parsed)) {
                              setQtys((prev) => ({
                                ...prev,
                                [item.id]: Math.max(0, parsed),
                              }));
                            }
                          }
                        }}
                        onBlur={() => {
                          setQtyInputs((prev) => {
                            const next = { ...prev };
                            delete next[item.id];
                            return next;
                          });
                        }}
                        className="w-24 text-right"
                      />
                    ) : (
                      <span className="font-semibold">
                        Approved: {item.receivedQty ?? item.quantity}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        {issue.status === "PENDING_APPROVAL" && (
          <div className="flex justify-end pt-2">
            <Button
              onClick={handleConfirm}
              disabled={busy}
              className="w-full sm:w-auto"
            >
              {busy ? "Confirming..." : "Confirm Receipt"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
