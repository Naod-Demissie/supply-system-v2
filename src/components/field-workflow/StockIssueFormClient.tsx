"use client";

import { useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { PackagePlus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createStockIssueAction } from "@/features/field-workflow/actions";
import { formatNumber } from "@/lib/money";
import {
  createStockIssueSchema,
  type CreateStockIssueFormValues,
  type CreateStockIssueInput,
} from "@/features/field-workflow/schemas";

interface StockIssueFormClientProps {
  initialRequest: {
    id: string;
    number: string;
    salesUserId: string;
    notes: string | null;
    items: Array<{
      productId: string;
      productUnitId: string;
      quantity: number;
    }>;
  } | null;
  warehouses: Array<{ id: string; name: string; code: string }>;
  salesReps: Array<{ id: string; name: string }>;
  products: Array<{
    id: string;
    name: string;
    baseUnitName: string;
    units: Array<{ id: string; name: string; factor: number }>;
  }>;
  stockAvailability: Array<{
    warehouseId: string;
    productId: string;
    quantity: number;
  }>;
}

export function StockIssueFormClient({
  initialRequest,
  warehouses,
  salesReps,
  products,
  stockAvailability,
}: StockIssueFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<
    CreateStockIssueFormValues,
    unknown,
    CreateStockIssueInput
  >({
    resolver: zodResolver(createStockIssueSchema),
    defaultValues: {
      warehouseId: warehouses[0]?.id ?? "",
      salesUserId: initialRequest?.salesUserId ?? salesReps[0]?.id ?? "",
      requestId: initialRequest?.id,
      notes: initialRequest?.notes ?? "",
      items: initialRequest?.items.map((item) => ({ ...item })) ?? [
        {
          productId: products[0]?.id ?? "",
          productUnitId: products[0]?.units[0]?.id ?? "",
          quantity: 1,
        },
      ],
    },
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });
  const watchedItems = useWatch({ control: form.control, name: "items" });
  const selectedWarehouseId = useWatch({
    control: form.control,
    name: "warehouseId",
  });

  const getProductAvailability = (warehouseId: string, productId: string) =>
    stockAvailability.find(
      (stock) =>
        stock.warehouseId === warehouseId && stock.productId === productId
    )?.quantity ?? 0;

  const handleSubmit = (data: CreateStockIssueInput) => {
    startTransition(async () => {
      try {
        const result = await createStockIssueAction(data);
        if (result?.data?.success) {
          toast.success("Issue Created");
          router.push("/inventory/issues?tab=issues");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Validation Error");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Issue Create Failed"
        );
      }
    });
  };

  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{"Source Warehouse"}</Label>
              <Controller
                control={form.control}
                name="warehouseId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => field.onChange(value ?? "")}
                    disabled={warehouses.length === 0}
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {warehouses.find(
                          (warehouse) => warehouse.id === field.value
                        )?.name ?? ""}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {warehouses.map((warehouse) => (
                        <SelectItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name} ({warehouse.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label>{"Sales Rep"}</Label>
              <Controller
                control={form.control}
                name="salesUserId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => field.onChange(value ?? "")}
                    disabled={salesReps.length === 0 || Boolean(initialRequest)}
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {salesReps.find((rep) => rep.id === field.value)
                          ?.name ?? ""}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {salesReps.map((rep) => (
                        <SelectItem key={rep.id} value={rep.id}>
                          {rep.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {initialRequest && (
            <p className="border-primary/30 bg-primary/5 rounded-lg border p-3 text-sm">
              {`Linked Request Notice (${initialRequest.number})`}
            </p>
          )}

          <section className="space-y-4 rounded-lg border p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold">{"Products"}</h2>
                <p className="text-muted-foreground text-xs">
                  {"Base Unit Hint"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    productId: products[0]?.id ?? "",
                    productUnitId: products[0]?.units[0]?.id ?? "",
                    quantity: 1,
                  })
                }
                disabled={products.length === 0 || Boolean(initialRequest)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {"Add Product"}
              </Button>
            </div>

            <div className="hidden overflow-x-auto rounded-lg border md:block">
              <table className="w-full min-w-[940px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">{"Product"}</th>
                    <th className="px-4 py-3">{"Unit"}</th>
                    <th className="px-4 py-3">{"Quantity"}</th>
                    <th className="px-4 py-3">{"Available Stock"}</th>
                    <th className="px-4 py-3 text-right">{"Action"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {fields.map((field, index) => {
                    const selectedProductId =
                      watchedItems[index]?.productId ?? "";
                    const selectedProduct = products.find(
                      (product) => product.id === selectedProductId
                    );
                    const selectedUnit = selectedProduct?.units.find(
                      (unit) =>
                        unit.id === (watchedItems[index]?.productUnitId ?? "")
                    );
                    const availableBaseQuantity = getProductAvailability(
                      selectedWarehouseId,
                      selectedProductId
                    );

                    return (
                      <tr key={field.id}>
                        <td className="px-4 py-3">
                          <Controller
                            control={form.control}
                            name={`items.${index}.productId`}
                            render={({ field: productField }) => (
                              <Select
                                value={productField.value}
                                onValueChange={(value) => {
                                  const nextProduct = products.find(
                                    (product) => product.id === value
                                  );
                                  productField.onChange(value ?? "");
                                  form.setValue(
                                    `items.${index}.productUnitId`,
                                    nextProduct?.units[0]?.id ?? "",
                                    { shouldValidate: true }
                                  );
                                }}
                                disabled={
                                  products.length === 0 ||
                                  Boolean(initialRequest)
                                }
                              >
                                <SelectTrigger className="min-w-64">
                                  <SelectValue>
                                    {selectedProduct?.name ?? ""}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {products.map((product) => (
                                    <SelectItem
                                      key={product.id}
                                      value={product.id}
                                    >
                                      {product.name} ({product.baseUnitName})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Controller
                            control={form.control}
                            name={`items.${index}.productUnitId`}
                            render={({ field: unitField }) => (
                              <Select
                                value={unitField.value}
                                onValueChange={(value) =>
                                  unitField.onChange(value ?? "")
                                }
                                disabled={
                                  !selectedProduct?.units.length ||
                                  Boolean(initialRequest)
                                }
                              >
                                <SelectTrigger className="min-w-40">
                                  <SelectValue>
                                    {selectedUnit?.name ?? ""}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {selectedProduct?.units.map((unit) => (
                                    <SelectItem key={unit.id} value={unit.id}>
                                      {unit.name}{" "}
                                      {unit.factor > 1 &&
                                        `(${unit.factor} ${selectedProduct.baseUnitName})`}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <Label
                            className="sr-only"
                            htmlFor={`issue-quantity-${index}`}
                          >
                            {"Quantity"}
                          </Label>
                          <Input
                            id={`issue-quantity-${index}`}
                            type="number"
                            min={1}
                            step={1}
                            className="w-24"
                            readOnly={Boolean(initialRequest)}
                            aria-invalid={Boolean(
                              form.formState.errors.items?.[index]?.quantity
                            )}
                            {...form.register(`items.${index}.quantity`, {
                              valueAsNumber: true,
                            })}
                          />
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {selectedProduct && selectedUnit ? (
                            <span>
                              {formatNumber(
                                Math.floor(
                                  availableBaseQuantity / selectedUnit.factor
                                )
                              )}{" "}
                              {selectedUnit.name} /{" "}
                              {formatNumber(availableBaseQuantity)}{" "}
                              {selectedProduct.baseUnitName}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={"Remove Product"}
                            title={"Remove Product"}
                            onClick={() => remove(index)}
                            disabled={
                              fields.length <= 1 || Boolean(initialRequest)
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="space-y-3 md:hidden">
              {fields.map((field, index) => {
                const selectedProductId = watchedItems[index]?.productId ?? "";
                const selectedProduct = products.find(
                  (product) => product.id === selectedProductId
                );
                const selectedUnit = selectedProduct?.units.find(
                  (unit) =>
                    unit.id === (watchedItems[index]?.productUnitId ?? "")
                );
                const availableBaseQuantity = getProductAvailability(
                  selectedWarehouseId,
                  selectedProductId
                );

                return (
                  <div
                    key={field.id}
                    className="bg-muted/20 grid gap-3 rounded-xl border p-3"
                  >
                    <div className="space-y-1">
                      <Label className="text-muted-foreground text-xs">
                        {"Product"}
                      </Label>
                      <Controller
                        control={form.control}
                        name={`items.${index}.productId`}
                        render={({ field: productField }) => (
                          <Select
                            value={productField.value}
                            onValueChange={(value) => {
                              const nextProduct = products.find(
                                (product) => product.id === value
                              );
                              productField.onChange(value ?? "");
                              form.setValue(
                                `items.${index}.productUnitId`,
                                nextProduct?.units[0]?.id ?? "",
                                { shouldValidate: true }
                              );
                            }}
                            disabled={
                              products.length === 0 || Boolean(initialRequest)
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue>
                                {selectedProduct?.name ?? ""}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {products.map((product) => (
                                <SelectItem key={product.id} value={product.id}>
                                  {product.name} ({product.baseUnitName})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-muted-foreground text-xs">
                        {"Unit"}
                      </Label>
                      <Controller
                        control={form.control}
                        name={`items.${index}.productUnitId`}
                        render={({ field: unitField }) => (
                          <Select
                            value={unitField.value}
                            onValueChange={(value) =>
                              unitField.onChange(value ?? "")
                            }
                            disabled={
                              !selectedProduct?.units.length ||
                              Boolean(initialRequest)
                            }
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue>
                                {selectedUnit?.name ?? ""}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {selectedProduct?.units.map((unit) => (
                                <SelectItem key={unit.id} value={unit.id}>
                                  {unit.name}{" "}
                                  {unit.factor > 1 &&
                                    `(${unit.factor} ${selectedProduct.baseUnitName})`}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label
                          className="text-muted-foreground text-xs"
                          htmlFor={`issue-quantity-mobile-${index}`}
                        >
                          {"Quantity"}
                        </Label>
                        <Input
                          id={`issue-quantity-mobile-${index}`}
                          type="number"
                          min={1}
                          step={1}
                          readOnly={Boolean(initialRequest)}
                          aria-invalid={Boolean(
                            form.formState.errors.items?.[index]?.quantity
                          )}
                          {...form.register(`items.${index}.quantity`, {
                            valueAsNumber: true,
                          })}
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-muted-foreground text-xs">
                          {"Available Stock"}
                        </Label>
                        <p className="min-h-9 py-2 text-sm break-words tabular-nums">
                          {selectedProduct && selectedUnit ? (
                            <>
                              {formatNumber(
                                Math.floor(
                                  availableBaseQuantity / selectedUnit.factor
                                )
                              )}{" "}
                              {selectedUnit.name} /{" "}
                              {formatNumber(availableBaseQuantity)}{" "}
                              {selectedProduct.baseUnitName}
                            </>
                          ) : (
                            "—"
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end border-t pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={"Remove Product"}
                        title={"Remove Product"}
                        onClick={() => remove(index)}
                        disabled={fields.length <= 1 || Boolean(initialRequest)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="space-y-2">
            <Label htmlFor="issue-notes">{"Notes"}</Label>
            <Input id="issue-notes" {...form.register("notes")} />
          </div>

          {(warehouses.length === 0 ||
            salesReps.length === 0 ||
            products.length === 0) && (
            <p className="text-destructive text-sm">
              {warehouses.length === 0
                ? "No Warehouses"
                : salesReps.length === 0
                  ? "No Sales Reps"
                  : "No Products"}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {form.formState.isSubmitted &&
              Object.keys(form.formState.errors).length > 0 && (
                <p className="text-destructive self-center text-sm sm:mr-auto">
                  {"Validation Error"}
                </p>
              )}
            <Link
              href="/inventory/issues?tab=issues"
              className={buttonVariants({ variant: "outline" })}
            >
              {"Cancel"}
            </Link>
            <Button
              type="submit"
              disabled={
                isPending ||
                warehouses.length === 0 ||
                salesReps.length === 0 ||
                products.length === 0
              }
            >
              <PackagePlus className="mr-2 h-4 w-4" />
              {isPending ? "Creating Issue" : "Create Issue"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
