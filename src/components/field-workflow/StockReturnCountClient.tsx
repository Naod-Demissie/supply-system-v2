"use client";

import { useMemo, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle2, Package, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countStockReturnAction } from "@/features/field-workflow/actions";
import { formatETB, formatNumber } from "@/lib/money";

interface StockReturnItem {
  id: string;
  productId: string;
  productName: string;
  productImageUrl: string | null;
  baseUnitName: string;
  declaredQty: number;
  unitPrice: number;
}

interface StockReturnCountClientProps {
  canApprove: boolean;
  stockReturn: {
    id: string;
    number: string;
    status: string;
    approvedByName: string | null;
    issuedByProduct?: Record<string, number>;
    items: StockReturnItem[];
  };
}

export function StockReturnCountClient({
  canApprove,
  stockReturn,
}: StockReturnCountClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const groupedProducts = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        productName: string;
        productImageUrl: string | null;
        baseUnitName: string;
        issuedQty: number;
        returnedQty: number;
        soldQty: number;
        unitPrice: number;
        totalAmount: number;
      }
    >();

    for (const item of stockReturn.items) {
      const existing = map.get(item.productId);
      const lineAmt = item.declaredQty * item.unitPrice;
      if (existing) {
        existing.returnedQty += item.declaredQty;
        existing.totalAmount += lineAmt;
      } else {
        map.set(item.productId, {
          productId: item.productId,
          productName: item.productName,
          productImageUrl: item.productImageUrl,
          baseUnitName: item.baseUnitName,
          issuedQty: 0,
          returnedQty: item.declaredQty,
          soldQty: 0,
          unitPrice: item.unitPrice,
          totalAmount: lineAmt,
        });
      }
    }

    return Array.from(map.values()).map((row) => {
      const issuedQty =
        stockReturn.issuedByProduct?.[row.productId] ?? row.returnedQty;
      const soldQty = Math.max(0, issuedQty - row.returnedQty);
      return { ...row, issuedQty, soldQty };
    });
  }, [stockReturn.items, stockReturn.issuedByProduct]);

  const grandTotalIssued = groupedProducts.reduce(
    (sum, p) => sum + p.issuedQty,
    0
  );
  const grandTotalQty = groupedProducts.reduce(
    (sum, p) => sum + p.returnedQty,
    0
  );
  const grandTotalSold = groupedProducts.reduce(
    (sum, p) => sum + p.soldQty,
    0
  );
  const grandTotalAmount = groupedProducts.reduce(
    (sum, p) => sum + p.totalAmount,
    0
  );

  const handleApproveReceipt = () => {
    startTransition(async () => {
      try {
        const result = await countStockReturnAction({
          returnId: stockReturn.id,
          items: stockReturn.items.map((item) => ({
            itemId: item.id,
            goodQty: item.declaredQty,
            damagedQty: 0,
            expiredQty: 0,
          })),
        });
        if (result?.data?.success) {
          toast.success("Return approved and received into warehouse");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Could not approve the return.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not approve the return."
        );
      }
    });
  };

  return (
    <div className="space-y-6">
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="bg-muted/40 flex flex-row flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <RotateCcw className="text-primary size-4" />
            <span>Returned Items</span>
          </CardTitle>
          {stockReturn.status === "SUBMITTED" && canApprove && (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleApproveReceipt}
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {isPending ? "Approving..." : "Approve & Receive Return"}
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold uppercase">
                <tr>
                  <th className="px-3 py-3 text-left">S.N.</th>
                  <th className="px-4 py-3 text-left">Product</th>
                  <th className="px-3 py-3 text-right">Total Issued</th>
                  <th className="px-3 py-3 text-right">Returned</th>
                  <th className="px-3 py-3 text-right">Sold</th>
                  <th className="px-3 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {groupedProducts.map((row, index) => (
                  <tr key={row.productId} className="hover:bg-muted/20">
                    <td className="text-muted-foreground px-3 py-3 font-mono text-xs">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="bg-muted/40 relative size-10 shrink-0 overflow-hidden rounded-md">
                          {row.productImageUrl ? (
                            <Image
                              src={row.productImageUrl}
                              alt={row.productName}
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="text-muted-foreground flex h-full w-full items-center justify-center">
                              <Package className="size-4 opacity-40" />
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="font-medium">{row.productName}</div>
                          <div className="text-muted-foreground text-xs">
                            {row.baseUnitName}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {formatNumber(row.issuedQty)}{" "}
                      <span className="text-muted-foreground text-xs font-normal">
                        {row.baseUnitName}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold">
                      {formatNumber(row.returnedQty)}{" "}
                      <span className="text-muted-foreground text-xs font-normal">
                        {row.baseUnitName}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold">
                      {formatNumber(row.soldQty)}{" "}
                      <span className="text-muted-foreground text-xs font-normal">
                        {row.baseUnitName}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono">
                      {formatETB(row.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">
                      {formatETB(row.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted/40 border-t font-semibold">
                <tr>
                  <td
                    colSpan={2}
                    className="px-4 py-3 text-right text-xs uppercase"
                  >
                    Grand Total
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatNumber(grandTotalIssued)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatNumber(grandTotalQty)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {formatNumber(grandTotalSold)}
                  </td>
                  <td />
                  <td className="text-primary px-4 py-3 text-right font-mono">
                    {formatETB(grandTotalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>

      {stockReturn.status === "SUBMITTED" && !canApprove && (
        <div className="bg-muted/30 text-muted-foreground rounded-lg border p-4 text-sm">
          Waiting for Store Keeper approval to receive these returned items into the warehouse.
        </div>
      )}

      {stockReturn.status === "COMPLETED" && (
        <div className="border-primary/20 bg-primary/5 rounded-lg border p-4 text-sm">
          Return approved and received into the warehouse
          {stockReturn.approvedByName
            ? ` by ${stockReturn.approvedByName}`
            : ""}
          .
        </div>
      )}
    </div>
  );
}
