"use client";

import { useState, useTransition, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  stockWriteOffSchema,
  StockWriteOffInput,
} from "@/features/inventory/schemas";
import { writeOffStockAction } from "@/features/inventory/actions";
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
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Save, AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";

interface BatchOption {
  id: string;
  batchNumber: string;
  expiryDate: Date;
  quantityOnHand: number;
}

interface ProductWithBatches {
  id: string;
  genericName: string;
  brandName?: string | null;
  imageUrl?: string | null;
  strength: string | null;
  baseUnitName: string;
  stockBatches: BatchOption[];
}

interface StockWriteOffFormProps {
  warehouseId: string;
  products: ProductWithBatches[];
  initialBatchId?: string;
  initialProductId?: string;
}

export function StockWriteOffForm({
  warehouseId,
  products,
  initialBatchId,
  initialProductId,
}: StockWriteOffFormProps) {
  const calendarPreference = useCalendarPreference();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [pendingData, setPendingData] = useState<StockWriteOffInput | null>(
    null
  );

  const activeProducts = useMemo(
    () => products.filter((p) => p.stockBatches.length > 0),
    [products]
  );

  const defaultProd = useMemo(() => {
    if (initialBatchId) {
      const found = products.find((p) =>
        p.stockBatches.some((b) => b.id === initialBatchId)
      );
      if (found) return found;
    }
    if (initialProductId) {
      const found = products.find((p) => p.id === initialProductId);
      if (found) return found;
    }
    return activeProducts[0];
  }, [products, activeProducts, initialBatchId, initialProductId]);

  const productOptions = useMemo(() => {
    if (defaultProd && !activeProducts.some((p) => p.id === defaultProd.id)) {
      return [defaultProd, ...activeProducts];
    }
    return activeProducts;
  }, [defaultProd, activeProducts]);

  const defaultBatch = useMemo(() => {
    if (initialBatchId && defaultProd) {
      const found = defaultProd.stockBatches.find(
        (b) => b.id === initialBatchId
      );
      if (found) return found;
    }
    return defaultProd?.stockBatches[0];
  }, [defaultProd, initialBatchId]);

  const form = useForm<StockWriteOffInput>({
    resolver: zodResolver(stockWriteOffSchema) as never,
    defaultValues: {
      warehouseId,
      productId: defaultProd?.id || "",
      batchId: defaultBatch?.id || "",
      quantity: defaultBatch?.quantityOnHand || 1,
      type: "WRITE_OFF_EXPIRED",
      notes: "",
    },
  });

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = form;

  const selectedProductId = useWatch({ control, name: "productId" });
  const selectedBatchId = useWatch({ control, name: "batchId" });
  const selectedType = useWatch({ control, name: "type" });

  const currentProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || defaultProd,
    [products, selectedProductId, defaultProd]
  );

  const currentBatch = useMemo(
    () => currentProduct?.stockBatches.find((b) => b.id === selectedBatchId),
    [currentProduct, selectedBatchId]
  );

  const hasNoBatches = !currentProduct || currentProduct.stockBatches.length === 0;

  const handleProductChange = (prodId: string) => {
    setValue("productId", prodId, { shouldValidate: true });
    const prod = products.find((p) => p.id === prodId);
    if (prod && prod.stockBatches.length > 0) {
      setValue("batchId", prod.stockBatches[0].id, { shouldValidate: true });
      setValue("quantity", prod.stockBatches[0].quantityOnHand, {
        shouldValidate: true,
      });
    } else {
      setValue("batchId", "", { shouldValidate: true });
      setValue("quantity", 0, { shouldValidate: true });
    }
  };

  const onSubmit = (data: StockWriteOffInput) => {
    if (currentBatch && data.quantity > currentBatch.quantityOnHand) {
      setError("quantity", {
        type: "manual",
        message: `Cannot write off ${data.quantity} units. Only ${currentBatch.quantityOnHand} available in this batch.`,
      });
      return;
    }
    setPendingData(data);
    setConfirmModalOpen(true);
  };

  const handleExecuteWriteOff = () => {
    if (!pendingData) return;
    startTransition(async () => {
      try {
        const res = await writeOffStockAction(pendingData);
        if (res?.data?.success) {
          toast.success("Stock written off successfully");
          setConfirmModalOpen(false);
          router.push(`/inventory/${pendingData.productId}`);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to write off stock"
        );
      }
    });
  };

  const isProductLocked = Boolean(initialProductId);
  const backHref =
    isProductLocked && initialProductId
      ? `/inventory/${initialProductId}`
      : "/inventory";

  if (activeProducts.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 p-8 text-center">
          <h2 className="text-lg font-bold">
            {"No Batches Available for Write-Off"}
          </h2>
          <p className="text-muted-foreground text-sm">
            {
              "There are no products with active batches in this warehouse to write off."
            }
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className="p-5 sm:p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <input
              type="hidden"
              {...register("warehouseId")}
              value={warehouseId}
            />

            {hasNoBatches && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold">
                    {"No Available Stock"}
                  </p>
                  <p className="text-xs">
                    {`This product (${currentProduct?.genericName || ""}) currently has 0 units on hand in this warehouse. Write-off cannot be initiated for depleted products.`}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Product */}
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
                    className="h-11 w-full font-medium"
                    hideChevron={isProductLocked}
                  >
                    <SelectValue placeholder={"-- Select Product --"}>
                      {currentProduct ? (
                        <ProductSelectOption
                          name={currentProduct.genericName}
                          imageUrl={currentProduct.imageUrl}
                          brandName={currentProduct.brandName}
                          size={currentProduct.strength}
                          suffix={
                            currentProduct.stockBatches.length === 0
                              ? "(No stock)"
                              : undefined
                          }
                        />
                      ) : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {productOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <ProductSelectOption
                          name={p.genericName}
                          imageUrl={p.imageUrl}
                          brandName={p.brandName}
                          size={p.strength}
                          suffix={
                            p.stockBatches.length === 0
                              ? "(No stock)"
                              : undefined
                          }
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
                      name={currentProduct.genericName}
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

              {/* Batch */}
              <div className="space-y-2">
                <Label htmlFor="batchId">
                  {"Batch to Write Off"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <input
                  type="hidden"
                  {...register("batchId")}
                  value={selectedBatchId}
                />
                <Select
                  value={selectedBatchId}
                  onValueChange={(val) => {
                    if (val) setValue("batchId", val, { shouldValidate: true });
                  }}
                  disabled={hasNoBatches}
                >
                  <SelectTrigger
                    id="batchId"
                    className="h-10 w-full font-mono text-sm disabled:opacity-50"
                  >
                    <SelectValue
                      placeholder={
                        hasNoBatches
                          ? "No batches with stock available"
                          : "-- Select Batch --"
                      }
                    >
                      {currentBatch
                        ? `${currentBatch.batchNumber} (Expires: ${formatDateOnly(currentBatch.expiryDate, { calendar: calendarPreference })}, Qty: ${currentBatch.quantityOnHand})`
                        : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60 font-mono text-sm">
                    {currentProduct?.stockBatches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {`${b.batchNumber} (Expires: ${formatDateOnly(b.expiryDate, { calendar: calendarPreference })}, Qty: ${b.quantityOnHand})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentBatch && (
                  <p className="text-muted-foreground text-xs">
                    {"Batch balance:"}{" "}
                    <span className="text-foreground font-bold">
                      {currentBatch.quantityOnHand}
                    </span>{" "}
                    {currentProduct?.baseUnitName}
                  </p>
                )}
              </div>

              {/* Write-off Type */}
              <div className="space-y-2">
                <Label htmlFor="type">
                  {"Write-Off Category"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <input
                  type="hidden"
                  {...register("type")}
                  value={selectedType}
                />
                <Select
                  value={selectedType}
                  onValueChange={(val) => {
                    if (val)
                      setValue("type", val as StockWriteOffInput["type"], {
                        shouldValidate: true,
                      });
                  }}
                >
                  <SelectTrigger id="type" className="h-10 w-full text-sm">
                    <SelectValue>
                      {selectedType === "WRITE_OFF_DAMAGED"
                        ? "Damaged / Broken / Contaminated Stock"
                        : "Expired Batch Disposal"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="WRITE_OFF_EXPIRED">
                      {"Expired Batch Disposal"}
                    </SelectItem>
                    <SelectItem value="WRITE_OFF_DAMAGED">
                      {"Damaged / Broken / Contaminated Stock"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">
                  {`Quantity to Remove (${currentProduct?.baseUnitName || "base units"})`}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  min={1}
                  max={currentBatch?.quantityOnHand || 1}
                  {...register("quantity")}
                />
                {errors.quantity && (
                  <p className="text-destructive text-xs">
                    {errors.quantity.message}
                  </p>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">{"Disposal Reason / Reference"}</Label>
                <Input
                  id="notes"
                  placeholder={
                    "e.g. Damaged packaging, spoiled stock, broken bottles in transit..."
                  }
                  {...register("notes")}
                />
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
                variant="destructive"
                disabled={isPending || hasNoBatches}
                className="w-full gap-2 sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {isPending ? "Processing..." : "Confirm Write-Off"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Destructive Confirmation Modal */}
      <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              <DialogTitle>{"Confirm Permanent Stock Write-Off"}</DialogTitle>
            </div>
            <DialogDescription>
              {
                "This is a destructive action. The specified quantity will be permanently removed from inventory and recorded as a disposal in the stock ledger."
              }
            </DialogDescription>
          </DialogHeader>

          {currentProduct && currentBatch && pendingData && (
            <div className="bg-muted/30 space-y-2 rounded-lg border p-3.5 text-xs">
              <div className="pb-1">
                <ProductSelectOption
                  name={currentProduct.genericName}
                  imageUrl={currentProduct.imageUrl}
                  brandName={currentProduct.brandName}
                  size={currentProduct.strength}
                  avatarSize="md"
                />
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Batch Number:"}</span>
                <span className="font-mono font-semibold">
                  {currentBatch.batchNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Expiry Date:"}</span>
                <span>
                  {formatDateOnly(currentBatch.expiryDate, {
                    calendar: calendarPreference,
                  })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {"Current Stock in Batch:"}
                </span>
                <span className="font-mono font-semibold">
                  {currentBatch.quantityOnHand} {currentProduct.baseUnitName}
                </span>
              </div>
              <div className="text-destructive flex justify-between border-t pt-1 font-semibold">
                <span>{"Quantity to Write Off:"}</span>
                <span className="font-mono">
                  -{pendingData.quantity} {currentProduct.baseUnitName}
                </span>
              </div>
              <div className="flex justify-between font-medium">
                <span className="text-muted-foreground">
                  {"Remaining Batch Stock:"}
                </span>
                <span className="font-mono">
                  {currentBatch.quantityOnHand - pendingData.quantity}{" "}
                  {currentProduct.baseUnitName}
                </span>
              </div>
              <div className="text-muted-foreground flex justify-between border-t pt-1">
                <span>{"Category:"}</span>
                <span>
                  {pendingData.type === "WRITE_OFF_EXPIRED"
                    ? "Expired Batch Disposal"
                    : "Damaged / Broken / Contaminated Stock"}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-3">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleExecuteWriteOff}
              disabled={isPending}
            >
              {isPending ? "Writing off..." : "Yes, Write Off Stock"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmModalOpen(false)}
              disabled={isPending}
            >
              {"Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
