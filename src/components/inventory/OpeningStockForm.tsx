"use client";

import { useState, useTransition, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  openingStockSchema,
  OpeningStockInput,
} from "@/features/inventory/schemas";
import { receiveOpeningStockAction } from "@/features/inventory/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/DatePicker";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";
import { formatETB } from "@/lib/money";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, PlusCircle, ArrowLeft } from "lucide-react";

interface ProductOption {
  id: string;
  name?: string;
  genericName?: string;
  brandName: string | null;
  size?: string | null;
  strength: string | null;
  baseUnitName: string;
  units: { id: string; name: string; factor: number }[];
}

export interface FormWarehouse {
  id: string;
  name: string;
  code: string;
}

interface OpeningStockFormProps {
  warehouseId: string;
  warehouses?: FormWarehouse[];
  products: ProductOption[];
  initialProductId?: string;
}

export function OpeningStockForm({
  warehouseId,
  warehouses,
  products,
  initialProductId,
}: OpeningStockFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedWarehouseId, setSelectedBranchId] = useState(warehouseId);

  const isProductLocked = Boolean(initialProductId);
  const backHref = isProductLocked && initialProductId
    ? `/inventory/${initialProductId}`
    : "/inventory";
  const backLabel = isProductLocked ? "Back to Product" : "Back to Inventory";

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

  // Find current product & unit
  const currentProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const currentWarehouse = useMemo(
    () => warehouses?.find((b) => b.id === selectedWarehouseId) || warehouses?.[0],
    [warehouses, selectedWarehouseId]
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
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* Top Header Row matching staff/new layout */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-5 dark:border-zinc-800">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors dark:text-zinc-400 dark:hover:text-zinc-100 w-full sm:w-auto"
        >
          <ArrowLeft className="size-4" />
          <span>{backLabel}</span>
        </Link>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          <Button
            type="submit"
            disabled={isPending}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {isPending ? "Saving..." : "Receive Stock"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(backHref)}
            disabled={isPending}
          >
            {"Cancel"}
          </Button>
        </div>
      </div>

      {/* Title */}
      <div className="mb-6">
        <h1 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
          <PlusCircle className="text-primary h-5 w-5" />
          {"Receive Opening Stock"}
        </h1>
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Warehouse Selector */}
          {warehouses && warehouses.length > 1 ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="branchSelect">
                {"Warehouse"} <span className="text-destructive">*</span>
              </Label>
              <input type="hidden" {...register("warehouseId")} value={selectedWarehouseId} />
              <Select
                value={selectedWarehouseId}
                onValueChange={(val) => {
                  if (val) {
                    setSelectedBranchId(val);
                    setValue("warehouseId", val, { shouldValidate: true });
                  }
                }}
              >
                <SelectTrigger id="branchSelect" className="h-10 w-full font-medium">
                  <SelectValue placeholder={"-- Select Warehouse --"}>
                    {currentWarehouse ? `${currentWarehouse.name} (${currentWarehouse.code})` : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : warehouses && warehouses.length === 1 ? (
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="branchName">{"Warehouse"}</Label>
              <Input
                id="branchName"
                readOnly
                disabled
                value={`${warehouses[0].name} (${warehouses[0].code})`}
                className="h-10 w-full font-medium bg-muted/50 cursor-not-allowed"
              />
              <input type="hidden" {...register("warehouseId")} value={selectedWarehouseId} />
            </div>
          ) : null}

          {/* Product Selector */}
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="productId">
              {"Product"} <span className="text-destructive">*</span>
            </Label>
            <input type="hidden" {...register("productId")} value={selectedProductId} />
            <Select
              value={selectedProductId}
              onValueChange={(val) => {
                if (val) handleProductChange(val);
              }}
              disabled={isProductLocked}
            >
              <SelectTrigger
                id="productId"
                className="h-10 w-full"
                hideChevron={isProductLocked}
              >
                <SelectValue placeholder={"-- Select Product --"}>
                  {currentProduct
                    ? `${currentProduct.name || currentProduct.genericName}${currentProduct.strength ? ` (${currentProduct.strength})` : ""}${currentProduct.brandName ? ` — ${currentProduct.brandName}` : ""}`
                    : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name || p.genericName} {p.strength ? `(${p.strength})` : ""}{" "}
                    {p.brandName ? `— ${p.brandName}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.productId && (
              <p className="text-destructive text-xs">
                {errors.productId.message}
              </p>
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
          <div className="space-y-2">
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
      </div>
    </form>
  );
}
