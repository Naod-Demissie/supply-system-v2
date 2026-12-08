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
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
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
          toast.success("Return Counted");
          router.push("/inventory/issues?tab=returns");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Return Count Failed");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Return Count Failed"
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>{"Return Count Title"}</CardTitle>
            <CardDescription>{"Return Count Description"}</CardDescription>
          </div>
          <Badge variant="outline">{getStatusLabel()}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        {stockReturn.status !== "SUBMITTED" ? (
          <p className="bg-muted/30 text-muted-foreground rounded-lg border p-4 text-sm">
            {stockReturn.status === "COUNTED" ||
            stockReturn.status === "DISCREPANCY"
              ? "Waiting Rep Acknowledgement"
              : stockReturn.status === "COMPLETED"
                ? "Return Completed Notice"
                : "Return Not Countable"}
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
                    <th className="px-4 py-3 text-right">{"Declared Qty"}</th>
                    <th className="px-4 py-3">{"Good Qty"}</th>
                    <th className="px-4 py-3">{"Damaged Qty"}</th>
                    <th className="px-4 py-3">{"Expired Qty"}</th>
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
                {isPending ? "Saving Count" : "Save Count"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
