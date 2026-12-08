"use client";

import { useTransition } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createInventoryStockReturnAction } from "@/features/field-workflow/actions";
import {
  createInventoryStockReturnSchema,
  type CreateInventoryStockReturnFormValues,
  type CreateInventoryStockReturnInput,
} from "@/features/field-workflow/schemas";
import { buildInventoryReturnItems } from "@/features/field-workflow/return-form-utils";
import { formatNumber } from "@/lib/money";

interface ProductOption {
  id: string;
  name: string;
  baseUnitName: string;
  units: Array<{ id: string; name: string; factor: number }>;
}

interface ReturnVanOption {
  id: string;
  ownerUser: { id: string; name: string };
  stockBatches: Array<{
    id: string;
    quantityOnHand: number;
    product: ProductOption;
  }>;
}

interface InventoryStockReturnFormClientProps {
  warehouses: Array<{ id: string; name: string; code: string }>;
  vans: ReturnVanOption[];
}

export function InventoryStockReturnFormClient({
  warehouses,
  vans,
}: InventoryStockReturnFormClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const firstVan = vans[0];
  const form = useForm<
    CreateInventoryStockReturnFormValues,
    unknown,
    CreateInventoryStockReturnInput
  >({
    resolver: zodResolver(createInventoryStockReturnSchema),
    defaultValues: {
      warehouseId: warehouses[0]?.id ?? "",
      salesUserId: firstVan?.ownerUser.id ?? "",
      notes: "",
      items: buildInventoryReturnItems(firstVan?.stockBatches ?? []),
    },
  });
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const selectedRepId = useWatch({
    control: form.control,
    name: "salesUserId",
  });
  const selectedVan = vans.find((van) => van.ownerUser.id === selectedRepId);
  const products = Array.from(
    new Map(
      selectedVan?.stockBatches.map((batch) => [
        batch.product.id,
        batch.product,
      ]) ?? []
    ).values()
  );
  const selectedItems = useWatch({ control: form.control, name: "items" });
  const selectedProductIds = new Set(
    selectedItems?.map((item) => item.productId) ?? []
  );
  const addableProducts = products.filter(
    (product) => !selectedProductIds.has(product.id)
  );

  const getAvailableBaseQuantity = (productId: string) =>
    selectedVan?.stockBatches
      .filter((batch) => batch.product.id === productId)
      .reduce((sum, batch) => sum + batch.quantityOnHand, 0) ?? 0;

  const handleSubmit = (data: CreateInventoryStockReturnInput) => {
    startTransition(async () => {
      try {
        const result = await createInventoryStockReturnAction(data);
        if (result?.data?.success) {
          toast.success("Return Created");
          router.push("/inventory/issues?tab=returns");
          router.refresh();
        } else if (result?.serverError) {
          toast.error(result.serverError);
        } else {
          toast.error("Return Create Failed");
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Return Create Failed"
        );
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{"Return Items Title"}</CardTitle>
        <CardDescription>{"Return Form Description"}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{"Destination"}</Label>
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
                    onValueChange={(value) => {
                      const nextRepId = value ?? "";
                      field.onChange(nextRepId);
                      const nextVan = vans.find(
                        (van) => van.ownerUser.id === nextRepId
                      );
                      replace(
                        buildInventoryReturnItems(nextVan?.stockBatches ?? [])
                      );
                    }}
                    disabled={vans.length <= 1}
                  >
                    <SelectTrigger>
                      <SelectValue>
                        {vans.find((van) => van.ownerUser.id === field.value)
                          ?.ownerUser.name ?? ""}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {vans.map((van) => (
                        <SelectItem
                          key={van.ownerUser.id}
                          value={van.ownerUser.id}
                        >
                          {van.ownerUser.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <section className="space-y-4 rounded-lg border p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold">{"Products"}</h2>
                <p className="text-muted-foreground text-xs">
                  {"Return Stock Hint"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const product = addableProducts[0];
                  const baseUnit = product?.units.find(
                    (unit) => unit.factor === 1
                  );
                  if (!product || !baseUnit) return;
                  append({
                    productId: product.id,
                    productUnitId: baseUnit.id,
                    quantity: getAvailableBaseQuantity(product.id),
                  });
                }}
                disabled={addableProducts.length === 0}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {"Add Product"}
              </Button>
            </div>

            {fields.length === 0 ? (
              <p className="text-muted-foreground py-5 text-center text-sm">
                {"No Van Stock"}
              </p>
            ) : (
              <>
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
                        selectedItems?.[index]?.productId ?? "";
                      const selectedProduct = products.find(
                        (product) => product.id === selectedProductId
                      );
                      const selectedUnit = selectedProduct?.units.find(
                        (unit) =>
                          unit.id === selectedItems?.[index]?.productUnitId
                      );
                      const availableBaseQuantity =
                        getAvailableBaseQuantity(selectedProductId);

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
                                      nextProduct?.units.find(
                                        (unit) => unit.factor === 1
                                      )?.id ?? "",
                                      { shouldValidate: true }
                                    );
                                    if (nextProduct) {
                                      form.setValue(
                                        `items.${index}.quantity`,
                                        getAvailableBaseQuantity(nextProduct.id),
                                        { shouldValidate: true }
                                      );
                                    }
                                  }}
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
                                  onValueChange={(value) => {
                                    const nextUnitId = value ?? "";
                                    const currentUnit = selectedProduct?.units.find(
                                      (unit) => unit.id === unitField.value
                                    );
                                    const nextUnit = selectedProduct?.units.find(
                                      (unit) => unit.id === nextUnitId
                                    );
                                    if (!nextUnit) return;
                                    if (!currentUnit) {
                                      unitField.onChange(nextUnitId);
                                      return;
                                    }

                                    const currentQuantity = Number(
                                      form.getValues(
                                        `items.${index}.quantity`
                                      )
                                    );
                                    const convertedQuantity = Math.floor(
                                      (currentQuantity * currentUnit.factor) /
                                        nextUnit.factor
                                    );
                                    if (
                                      !Number.isSafeInteger(convertedQuantity) ||
                                      convertedQuantity < 1
                                    ) {
                                      toast.error(
                                        "Return Quantity Below Unit"
                                      );
                                      return;
                                    }

                                    unitField.onChange(nextUnitId);
                                    form.setValue(
                                      `items.${index}.quantity`,
                                      convertedQuantity,
                                      { shouldValidate: true }
                                    );
                                  }}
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
                              htmlFor={`return-quantity-${index}`}
                            >
                              {"Quantity"}
                            </Label>
                            <Input
                              id={`return-quantity-${index}`}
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
                          <td className="px-4 py-3 tabular-nums">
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
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={"Remove Product"}
                              title={"Remove Product"}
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
                  const selectedProductId =
                    selectedItems?.[index]?.productId ?? "";
                  const selectedProduct = products.find(
                    (product) => product.id === selectedProductId
                  );
                  const selectedUnit = selectedProduct?.units.find(
                    (unit) =>
                      unit.id === selectedItems?.[index]?.productUnitId
                  );
                  const availableBaseQuantity =
                    getAvailableBaseQuantity(selectedProductId);

                  return (
                    <div
                      key={field.id}
                      className="grid gap-3 rounded-xl border bg-muted/20 p-3"
                    >
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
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
                                  nextProduct?.units.find(
                                    (unit) => unit.factor === 1
                                  )?.id ?? "",
                                  { shouldValidate: true }
                                );
                                if (nextProduct) {
                                  form.setValue(
                                    `items.${index}.quantity`,
                                    getAvailableBaseQuantity(nextProduct.id),
                                    { shouldValidate: true }
                                  );
                                }
                              }}
                            >
                              <SelectTrigger className="w-full">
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
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          {"Unit"}
                        </Label>
                        <Controller
                          control={form.control}
                          name={`items.${index}.productUnitId`}
                          render={({ field: unitField }) => (
                            <Select
                              value={unitField.value}
                              onValueChange={(value) => {
                                const nextUnitId = value ?? "";
                                const currentUnit = selectedProduct?.units.find(
                                  (unit) => unit.id === unitField.value
                                );
                                const nextUnit = selectedProduct?.units.find(
                                  (unit) => unit.id === nextUnitId
                                );
                                if (!nextUnit) return;
                                if (!currentUnit) {
                                  unitField.onChange(nextUnitId);
                                  return;
                                }

                                const currentQuantity = Number(
                                  form.getValues(`items.${index}.quantity`)
                                );
                                const convertedQuantity = Math.floor(
                                  (currentQuantity * currentUnit.factor) /
                                    nextUnit.factor
                                );
                                if (
                                  !Number.isSafeInteger(convertedQuantity) ||
                                  convertedQuantity < 1
                                ) {
                                  toast.error("Return Quantity Below Unit");
                                  return;
                                }

                                unitField.onChange(nextUnitId);
                                form.setValue(
                                  `items.${index}.quantity`,
                                  convertedQuantity,
                                  { shouldValidate: true }
                                );
                              }}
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
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label
                            className="text-xs text-muted-foreground"
                            htmlFor={`return-quantity-mobile-${index}`}
                          >
                            {"Quantity"}
                          </Label>
                          <Input
                            id={`return-quantity-mobile-${index}`}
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
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs text-muted-foreground">
                            {"Available Stock"}
                          </Label>
                          <p className="min-h-9 break-words py-2 text-sm tabular-nums">
                            {selectedProduct && selectedUnit ? (
                              <>
                                {formatNumber(
                                  Math.floor(
                                    availableBaseQuantity /
                                      selectedUnit.factor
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
                          disabled={fields.length <= 1}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              </>
            )}
          </section>

          <div className="space-y-2">
            <Label htmlFor="return-notes">{"Notes"}</Label>
            <Input id="return-notes" {...form.register("notes")} />
          </div>

          {(warehouses.length === 0 || vans.length === 0) && (
            <p className="text-destructive text-sm">
              {warehouses.length === 0 ? "No Warehouses" : "No Vans"}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {form.formState.isSubmitted &&
              Object.keys(form.formState.errors).length > 0 && (
                <p className="text-destructive self-center text-sm sm:mr-auto">
                  {"Validation Error"}
                </p>
              )}
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/inventory/issues?tab=returns")}
            >
              {"Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={
                isPending ||
                warehouses.length === 0 ||
                vans.length === 0 ||
                fields.length === 0
              }
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              {isPending ? "Creating Return" : "Create Return"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
