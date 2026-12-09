"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { countStockReturnAction } from "@/features/field-workflow/actions";
import {
  countStockReturnSchema,
  type CountStockReturnInput,
  type CountStockReturnFormValues,
} from "@/features/field-workflow/schemas";
import { groupItemsByProduct } from "@/features/field-workflow/stock-display-utils";

interface StockReturnItem {
  id: string;
  productId: string;
  productName: string;
  baseUnitName: string;
  batchNumber: string;
  declaredQty: number;
  goodQty: number | null;
  damagedQty: number | null;
  expiredQty: number | null;
}

interface StockReturnCountClientProps {
  stockReturn: {
    id: string;
    number: string;
    status: string;
    items: StockReturnItem[];
  };
}

export function StockReturnCountClient({
  stockReturn,
}: StockReturnCountClientProps) {
const tMessages: Record<string, string> = {"title":"Issues & Returns","description":"Track stock issued to sales reps and stock returned from their vans","dateFilter":"Filter by date","newIssue":"New Issue","newStockRequest":"Request Stock","newReturn":"New Return","issueFormTitle":"Issue Stock to Sales Rep","issueFormDescription":"Select a source warehouse, sales rep, and one or more products to issue.","requestFormTitle":"Request Stock","requestFormDescription":"Request one or more products for your assigned van. A storekeeper must issue the approved items.","requestProductsHint":"Add each product you need and enter its unit and quantity.","submitRequest":"Submit Request","submittingRequest":"Submitting Request...","requestSubmitted":"Stock request submitted","requestSubmitFailed":"Could not submit the stock request.","requestValidationError":"Please check the requested products and quantities.","linkedRequestNotice":"Processing stock request {number}. Choose a source warehouse; requested products and quantities cannot be changed.","issueRequest":"Issue Request","rejectRequest":"Reject","rejectRequestTitle":"Reject Stock Request","rejectRequestDescription":"Reject stock request {number}? The sales rep will see its rejected status.","requestRejected":"Stock request rejected","requestRejectFailed":"Could not reject the stock request.","pendingIssue":"Warehouse selected when issued","sourceWarehouse":"Source Warehouse","salesRep":"Sales Rep","vanSalesRep":"Van / Sales Rep","products":"Products","baseUnitHint":"Choose a unit and quantity. Stock is converted to base units automatically.","addProduct":"Add Product","product":"Product","unit":"Unit","quantity":"Quantity","availableStock":"Available Stock","returnStockHint":"Remaining van-stock items and quantities are filled in automatically. Adjust quantities as needed; returned stock is added to the destination warehouse.","returnQuantityBelowUnit":"The selected quantity is too small for that unit. Increase it or choose a smaller unit.","quantityBase":"Quantity (Base Units)","removeProduct":"Remove product row","notes":"Notes","createIssue":"Create Issue","creatingIssue":"Creating Issue...","issueCreated":"Stock issue created","issueCreateFailed":"Could not create the stock issue.","validationError":"Please check the issue details and try again.","noWarehouses":"No accessible warehouses are available.","noSalesReps":"No active sales reps with vans are available.","noProducts":"No active products are available.","tabs.issues":"Issues","tabs.returns":"Returns","issueNumber":"Issue #","returnNumber":"Return #","destination":"Destination Warehouse","createdDate":"Created","submittedDate":"Submitted","lineCount":"{count, plural, one {# item} other {# items}}","searchVanStock":"Search products by name...","searchIssues":"Search issue number, warehouse, or status...","searchReturns":"Search return number, warehouse, or status...","noMatchingRecords":"No matching records found.","clearFilters":"Clear search","status":"Status","action":"Action","viewDetails":"View","countReturn":"Count Return","returnFormTitle":"Return Unsold Van Stock","returnFormDescription":"Select a sales rep and destination warehouse. Their remaining van-stock items will be filled in automatically.","returnItemsTitle":"Return Details","createReturn":"Create Return","creatingReturn":"Creating Return...","returnCreated":"Van stock returned to the warehouse","returnCreateFailed":"Could not return van stock.","returnCompletedNotice":"This return is complete. The returned stock has been added to the warehouse.","noVans":"No active sales reps with an active van were found.","noVanStock":"This sales rep has no available van stock to return.","noIssues":"No stock issues found for this date range.","noReturns":"No stock returns found for this date range.","returnCountTitle":"Count Returned Stock","returnCountDescription":"Record the quantities received in good, damaged, and expired condition.","batch":"Batch","declaredQty":"Declared","goodQty":"Good","damagedQty":"Damaged","expiredQty":"Expired","saveCount":"Save Count","savingCount":"Saving Count...","returnCounted":"Return count recorded","returnCountFailed":"Could not record the return count.","acknowledgeReturn":"Acknowledge Return","returnAcknowledged":"Return acknowledged and completed.","returnAcknowledgeFailed":"Could not acknowledge the return.","waitingRepAcknowledgement":"Count recorded. Waiting for the sales rep to acknowledge the return.","returnNotCountable":"This return is no longer waiting to be counted.","backToList":"Back to Issues & Returns","statuses.pendingReceipt":"Pending Receipt","statuses.received":"Received","statuses.discrepancy":"Discrepancy","statuses.resolved":"Resolved","statuses.cancelled":"Cancelled","statuses.submitted":"Submitted","statuses.counted":"Counted","statuses.completed":"Completed","requestStatuses.pending":"Pending","requestStatuses.converted":"Issued","requestStatuses.rejected":"Rejected"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const itemGroups = groupItemsByProduct(
    stockReturn.items.map((item, index) => ({
      item,
      index,
      productId: item.productId,
    }))
  );
  const form = useForm<
    CountStockReturnFormValues,
    unknown,
    CountStockReturnInput
  >({
    resolver: zodResolver(countStockReturnSchema),
    defaultValues: {
      returnId: stockReturn.id,
      items: stockReturn.items.map((item) => ({
        itemId: item.id,
        goodQty: item.goodQty ?? item.declaredQty,
        damagedQty: item.damagedQty ?? 0,
        expiredQty: item.expiredQty ?? 0,
      })),
    },
  });
  const getStatusLabel = () => {
    switch (stockReturn.status) {
      case "SUBMITTED":
        return "Submitted";
      case "COUNTED":
        return "Counted";
      case "DISCREPANCY":
        return "Discrepancy";
      case "COMPLETED":
        return "Completed";
      case "CANCELLED":
        return "Cancelled";
      default:
        return stockReturn.status;
    }
  };

  const handleSubmit = (data: CountStockReturnInput) => {
    startTransition(async () => {
      try {
        const result = await countStockReturnAction(data);
        if (result?.data?.success) {
          toast.success("Return count recorded");
          router.push("/inventory/returns");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Could not record the return count.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not record the return count."
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>{"Count Returned Stock"}</CardTitle>
            <CardDescription>{"Record the quantities received in good, damaged, and expired condition."}</CardDescription>
          </div>
          <Badge variant="outline">{getStatusLabel()}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {stockReturn.status !== "SUBMITTED" ? (
          <p className="bg-muted/30 text-muted-foreground rounded-lg border p-4 text-sm">
            {stockReturn.status === "COUNTED" ||
            stockReturn.status === "DISCREPANCY"
              ? "Count recorded. Waiting for the sales rep to acknowledge the return."
              : stockReturn.status === "COMPLETED"
                ? "This return is complete. The returned stock has been added to the warehouse."
                : "This return is no longer waiting to be counted."}
          </p>
        ) : (
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-5"
          >
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">{"Product"}</th>
                    <th className="px-4 py-3">{"Batch"}</th>
                    <th className="px-4 py-3 text-right">{"Declared"}</th>
                    <th className="px-4 py-3">{"Good"}</th>
                    <th className="px-4 py-3">{"Damaged"}</th>
                    <th className="px-4 py-3">{"Expired"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itemGroups.flatMap(({ items }) =>
                    items.map(({ item, index }, groupIndex) => (
                      <tr key={item.id}>
                        {groupIndex === 0 && (
                          <td
                            rowSpan={items.length}
                            className="px-4 py-3 align-top font-medium"
                          >
                            {item.productName} ({item.baseUnitName})
                          </td>
                        )}
                        <td className="px-4 py-3 font-mono text-xs">
                          {item.batchNumber}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {item.declaredQty}
                        </td>
                        {(
                          ["goodQty", "damagedQty", "expiredQty"] as const
                        ).map((fieldName) => (
                          <td key={fieldName} className="px-4 py-3">
                            <Label
                              className="sr-only"
                              htmlFor={`${fieldName}-${item.id}`}
                            >
                              {t(fieldName)}
                            </Label>
                            <Input
                              id={`${fieldName}-${item.id}`}
                              type="number"
                              min={0}
                              max={item.declaredQty}
                              step={1}
                              className="w-24"
                              aria-invalid={Boolean(
                                form.formState.errors.items?.[index]?.[
                                  fieldName
                                ]
                              )}
                              {...form.register(`items.${index}.${fieldName}`, {
                                valueAsNumber: true,
                              })}
                            />
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving Count..." : "Save Count"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
