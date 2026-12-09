"use client";

import { useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PackagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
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
import { createStockRequestAction } from "@/features/field-workflow/actions";
import {
  createStockRequestSchema,
  type CreateStockRequestFormValues,
  type CreateStockRequestInput,
} from "@/features/field-workflow/schemas";

interface ProductOption {
  id: string;
  name: string;
  baseUnitName: string;
  units: Array<{ id: string; name: string; factor: number }>;
}

export function SalesStockRequestClient({
  products,
}: {
  products: ProductOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const form = useForm<
    CreateStockRequestFormValues,
    unknown,
    CreateStockRequestInput
  >({
    resolver: zodResolver(createStockRequestSchema),
    defaultValues: {
      notes: "",
      items: [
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

  const addItem = () => {
    const nextProduct = products.find(
      (product) => !watchedItems.some((item) => item?.productId === product.id)
    );
    if (!nextProduct) return;
    append({
      productId: nextProduct.id,
      productUnitId: nextProduct.units[0]?.id ?? "",
      quantity: 1,
    });
  };

  const handleSubmit = (data: CreateStockRequestInput) => {
    startTransition(async () => {
      try {
        const result = await createStockRequestAction(data);
        if (result?.data?.success) {
          toast.success("Stock request submitted");
          router.push("/inventory/issues");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Please check the requested products and quantities.");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not submit the stock request."
        );
      }
    });
  };

  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          <section className="space-y-4 rounded-lg border p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold">{"Products"}</h2>
                <p className="text-muted-foreground text-xs">
                  {"Add each product you need and enter its unit and quantity."}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addItem}
                disabled={
                  products.length === 0 || fields.length >= products.length
                }
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {"Add Product"}
              </Button>
            </div>

            <div className="hidden overflow-x-auto rounded-lg border md:block">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-muted/40 text-muted-foreground border-b text-left text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">{"Product"}</th>
                    <th className="px-4 py-3">{"Unit"}</th>
                    <th className="px-4 py-3">{"Quantity"}</th>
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
                    const availableProducts = products.filter(
                      (product) =>
                        product.id === selectedProductId ||
                        !watchedItems.some(
                          (item, itemIndex) =>
                            itemIndex !== index &&
                            item?.productId === product.id
                        )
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
                                disabled={products.length === 0}
                              >
                                <SelectTrigger className="min-w-64">
                                  <SelectValue>
                                    {selectedProduct?.name ?? ""}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {availableProducts.map((product) => (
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
                                disabled={!selectedProduct?.units.length}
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
                            htmlFor={`request-quantity-${index}`}
                          >
                            {"Quantity"}
                          </Label>
                          <Input
                            id={`request-quantity-${index}`}
                            type="number"
                            min={1}
                            step={1}
                            className="w-24"
                            aria-invalid={Boolean(
                              form.formState.errors.items?.[index]?.quantity
                            )}
                            {...form.register(`items.${index}.quantity`, {
                              valueAsNumber: true,
                            })}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={"Remove product row"}
                            title={"Remove product row"}
                            onClick={() => remove(index)}
                            disabled={fields.length <= 1}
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
                const availableProducts = products.filter(
                  (product) =>
                    product.id === selectedProductId ||
                    !watchedItems.some(
                      (item, itemIndex) =>
                        itemIndex !== index && item?.productId === product.id
                    )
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
                            disabled={products.length === 0}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue>
                                {selectedProduct?.name ?? ""}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {availableProducts.map((product) => (
                                <SelectItem key={product.id} value={product.id}>
                                  {product.name} ({product.baseUnitName})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="min-w-0 space-y-1">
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
                              disabled={!selectedProduct?.units.length}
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
                      <div className="space-y-1">
                        <Label
                          className="text-muted-foreground text-xs"
                          htmlFor={`request-quantity-mobile-${index}`}
                        >
                          {"Quantity"}
                        </Label>
                        <Input
                          id={`request-quantity-mobile-${index}`}
                          type="number"
                          min={1}
                          step={1}
                          aria-invalid={Boolean(
                            form.formState.errors.items?.[index]?.quantity
                          )}
                          {...form.register(`items.${index}.quantity`, {
                            valueAsNumber: true,
                          })}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end border-t pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={"Remove product row"}
                        title={"Remove product row"}
                        onClick={() => remove(index)}
                        disabled={fields.length <= 1}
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
            <Label htmlFor="request-notes">{"Notes"}</Label>
            <Input id="request-notes" {...form.register("notes")} />
          </div>

          {products.length === 0 && (
            <p className="text-destructive text-sm">{"No active products are available."}</p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {form.formState.isSubmitted &&
              Object.keys(form.formState.errors).length > 0 && (
                <p className="text-destructive self-center text-sm sm:mr-auto">
                  {"Please check the requested products and quantities."}
                </p>
              )}
            <Link
              href="/inventory/issues"
              className={buttonVariants({ variant: "outline" })}
            >
              {"Cancel"}
            </Link>
            <Button type="submit" disabled={isPending || products.length === 0}>
              <PackagePlus className="mr-2 h-4 w-4" />
              {isPending ? "Submitting Request..." : "Submit Request"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
