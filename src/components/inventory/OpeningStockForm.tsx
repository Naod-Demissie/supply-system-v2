"use client";

import { useTransition, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  openingStockSchema,
  OpeningStockInput,
} from "@/features/inventory/schemas";
import { receiveOpeningStockAction } from "@/features/inventory/actions";
import { Button } from "@/components/ui/button";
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
import { ProductSelectOption } from "@/components/inventory/ProductSelectOption";
import { DatePicker } from "@/components/shared/DatePicker";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";
import { formatETB } from "@/lib/money";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";

interface ProductOption {
  id: string;
  name?: string;
  genericName?: string;
  brandName: string | null;
  imageUrl?: string | null;
  size?: string | null;
  strength: string | null;
  baseUnitName: string;
  units: { id: string; name: string; factor: number }[];
}

interface OpeningStockFormProps {
  warehouseId: string;
  products: ProductOption[];
  initialProductId?: string;
}

export function OpeningStockForm({
  warehouseId,
  products,
  initialProductId,
}: OpeningStockFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isProductLocked = Boolean(initialProductId);
  const backHref =
    isProductLocked && initialProductId
      ? `/inventory/${initialProductId}`
      : "/inventory";

  const matchedProduct = initialProductId
    ? products.find((p) => p.id === initialProductId)
    : products[0];

  const form = useForm<OpeningStockInput>({
    resolver: zodResolver(openingStockSchema) as never,
    defaultValues: {
      warehouseId,
      productId: matchedProduct?.id || "",
      unitId: matchedProduct?.units[0]?.id || "",
      quantity: 10,
      batchNumber: "",
      expiryDate: "",
      unitCost: "",
      supplierId: "",
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = form;

  const selectedProductId = useWatch({ control, name: "productId" });
  const selectedUnitId = useWatch({ control, name: "unitId" });
  const quantity = useWatch({ control, name: "quantity" }) || 0;
  const unitCost = useWatch({ control, name: "unitCost" }) || "0";

  const currentProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const currentUnit = useMemo(
    () =>
      currentProduct?.units.find((u) => u.id === selectedUnitId) ||
      currentProduct?.units[0],
    [currentProduct, selectedUnitId]
  );

  const factor = currentUnit?.factor || 1;
  const safeQuantity = typeof quantity === "number" && quantity > 0 ? quantity : 0;
  const totalBaseUnits = safeQuantity * factor;
  const parsedCost = parseFloat(unitCost);
  const totalCost =
    !isNaN(parsedCost) && parsedCost > 0 && safeQuantity > 0
      ? parsedCost * safeQuantity
      : 0;

  const handleProductChange = (productId: string) => {
    setValue("productId", productId, { shouldValidate: true });
    const prod = products.find((p) => p.id === productId);
    if (prod && prod.units.length > 0) {
      setValue("unitId", prod.units[0].id, { shouldValidate: true });
    }
  };

  const onSubmit = (data: OpeningStockInput) => {
    startTransition(async () => {
      try {
        const res = await receiveOpeningStockAction(data);
        if (res?.data?.success) {
          toast.success("Opening stock received successfully");
          router.push(`/inventory/${data.productId}`);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        } else if (res?.validationErrors) {
          toast.error("Please check form inputs");
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to receive opening stock"
        );
      }
    });
  };

  return (
    <Card>
      <CardContent className="p-5 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <input type="hidden" {...register("warehouseId")} value={warehouseId} />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Product Selector */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="productId">
                {"Product"} <span className="text-destructive">*</span>
              </Label>
              <input
                type="hidden"
                {...register("productId")}
                value={selectedProductId}
              />
              <Select
                value={selectedProductId}
                onValueChange={(val) => {
                  if (val) handleProductChange(val);
                }}
                disabled={isProductLocked}
              >
                <SelectTrigger
                  id="productId"
                  className="h-11 w-full"
                  hideChevron={isProductLocked}
                >
                  <SelectValue placeholder={"-- Select Product --"}>
                    {currentProduct ? (
                      <ProductSelectOption
                        name={
                          currentProduct.name ||
                          currentProduct.genericName ||
                          ""
                        }
                        imageUrl={currentProduct.imageUrl}
                        brandName={currentProduct.brandName}
                        size={currentProduct.strength}
                      />
                    ) : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <ProductSelectOption
                        name={p.name || p.genericName || ""}
                        imageUrl={p.imageUrl}
                        brandName={p.brandName}
                        size={p.strength}
                      />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.productId && (
                <p className="text-destructive text-xs">
                  {errors.productId.message}
                </p>
              )}
              {currentProduct && (
                <div className="bg-muted/30 flex items-center justify-between gap-3 rounded-lg border p-3">
                  <ProductSelectOption
                    name={
                      currentProduct.name || currentProduct.genericName || ""
                    }
                    imageUrl={currentProduct.imageUrl}
                    brandName={currentProduct.brandName}
                    size={currentProduct.strength}
                    avatarSize="md"
                  />
                  <span className="text-muted-foreground shrink-0 text-xs">
                    Base:{" "}
                    <strong className="text-foreground">
                      {currentProduct.baseUnitName}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {/* Unit Selector */}
            <div className="space-y-2">
              <Label htmlFor="unitId">
                {"Packaging Unit"} <span className="text-destructive">*</span>
              </Label>
              <input type="hidden" {...register("unitId")} value={selectedUnitId} />
              <Select
                value={selectedUnitId}
                onValueChange={(val) => {
                  if (val) setValue("unitId", val, { shouldValidate: true });
                }}
                disabled={!currentProduct || currentProduct.units.length === 0}
              >
                <SelectTrigger id="unitId" className="h-10 w-full">
                  <SelectValue placeholder={"-- Select Unit --"}>
                    {currentUnit
                      ? `${currentUnit.name} (Factor: ${currentUnit.factor} ${currentProduct?.baseUnitName || ""})`
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {currentProduct?.units.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {`${u.name} (Factor: ${u.factor} ${currentProduct.baseUnitName})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Quantity */}
            <div className="space-y-2">
              <Label htmlFor="quantity">
                {"Quantity Received"} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                {...register("quantity")}
                placeholder={"e.g. 50"}
              />
              {errors.quantity && (
                <p className="text-destructive text-xs">
                  {errors.quantity.message}
                </p>
              )}
              <p className="text-muted-foreground text-xs">
                {`Equals ${totalBaseUnits} ${currentProduct?.baseUnitName || ""} base units.`}
              </p>
            </div>

            {/* Batch Number */}
            <div className="space-y-2">
              <Label htmlFor="batchNumber">
                {"Batch / Lot Number"} <span className="text-destructive">*</span>
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="batchNumber"
                  placeholder={"e.g. BATCH-2026-X1"}
                  {...register("batchNumber")}
                  className="min-w-0 flex-1 font-mono"
                />
                <GenerateIdentifierButton
                  kind="batch"
                  onGenerate={(identifier) =>
                    setValue("batchNumber", identifier, { shouldValidate: true })
                  }
                />
              </div>
              {errors.batchNumber && (
                <p className="text-destructive text-xs">
                  {errors.batchNumber.message}
                </p>
              )}
            </div>

            {/* Expiry Date */}
            <div className="space-y-2">
              <Label htmlFor="expiryDate">
                {"Expiry Date"} <span className="text-destructive">*</span>
              </Label>
              <Controller
                control={control}
                name="expiryDate"
                render={({ field }) => (
                  <DatePicker
                    id="expiryDate"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    required
                    triggerClassName="font-mono"
                  />
                )}
              />
              {errors.expiryDate && (
                <p className="text-destructive text-xs">
                  {errors.expiryDate.message}
                </p>
              )}
            </div>

            {/* Unit Cost */}
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="unitCost">
                {`Unit Purchase Cost (ETB per ${currentUnit?.name || "unit"})`}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="unitCost"
                placeholder="0.00"
                {...register("unitCost")}
                className="font-mono"
              />
              {errors.unitCost && (
                <p className="text-destructive text-xs">
                  {errors.unitCost.message}
                </p>
              )}
              <p className="text-muted-foreground text-xs">
                {`Total Cost: ${formatETB(totalCost)}`}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push(backHref)}
              disabled={isPending}
              className="w-full sm:w-auto"
            >
              {"Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="w-full gap-2 sm:w-auto"
            >
              <Save className="h-4 w-4" />
              {isPending ? "Saving..." : "Receive Stock"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
