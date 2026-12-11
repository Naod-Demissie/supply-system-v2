"use client";

import { useState, useTransition, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  stockAdjustmentSchema,
  StockAdjustmentInput,
  ADJUSTMENT_REASONS,
} from "@/features/inventory/schemas";
import { adjustStockAction } from "@/features/inventory/actions";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ProductSelectOption } from "@/components/inventory/ProductSelectOption";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, CheckCircle2, AlertTriangle } from "lucide-react";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";

interface BatchOption {
  id: string;
  batchNumber: string;
  expiryDate: Date | string;
  quantityOnHand: number;
}

interface ProductWithBatches {
  id: string;
  name: string;
  brandName?: string | null;
  imageUrl?: string | null;
  size?: string | null;
  baseUnitName: string;
  stockBatches: BatchOption[];
}

interface StockAdjustmentFormProps {
  warehouseId: string;
  products: ProductWithBatches[];
  initialProductId?: string;
  initialBatchId?: string;
}

export function StockAdjustmentForm({
  warehouseId,
  products,
  initialProductId,
  initialBatchId,
}: StockAdjustmentFormProps) {
  const calendarPreference = useCalendarPreference();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case "FOUND":
        return "Found Stock / Count Surplus";
      case "MISCOUNT":
        return "Physical Miscount";
      case "DAMAGE":
        return "Damaged Stock";
      case "THEFT":
        return "Theft / Shrinkage";
      case "OTHER":
        return "Other Reason";
      default:
        return reason;
    }
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.stockBatches.length > 0),
    [products]
  );

  const initialProduct = initialProductId
    ? activeProducts.find((p) => p.id === initialProductId)
    : undefined;

  const initialBatch =
    initialProduct && initialBatchId
      ? initialProduct.stockBatches.find((b) => b.id === initialBatchId)
      : undefined;

  const form = useForm<StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema) as never,
    defaultValues: {
      warehouseId,
      productId: initialProduct ? initialProduct.id : "",
      batchId: initialBatch ? initialBatch.id : "",
      direction: "IN",
      quantity: 1,
      reason: "FOUND",
      notes: "",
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
  const selectedBatchId = useWatch({ control, name: "batchId" });
  const direction = useWatch({ control, name: "direction" });
  const enteredQuantity = useWatch({ control, name: "quantity" }) || 0;
  const selectedReason = useWatch({ control, name: "reason" });
  const enteredNotes = useWatch({ control, name: "notes" });

  const currentProduct = useMemo(
    () => activeProducts.find((p) => p.id === selectedProductId),
    [activeProducts, selectedProductId]
  );

  const currentBatch = useMemo(
    () => currentProduct?.stockBatches.find((b) => b.id === selectedBatchId),
    [currentProduct, selectedBatchId]
  );

  const currentQty = currentBatch?.quantityOnHand ?? 0;
  const delta =
    direction === "IN" ? Number(enteredQuantity) : -Number(enteredQuantity);
  const resultingQty = currentQty + delta;

  const handleProductChange = (prodId: string) => {
    setValue("productId", prodId, { shouldValidate: true });
    setValue("batchId", "", { shouldValidate: true });
  };

  const handleOpenConfirm = () => {
    if (!selectedProductId) {
      toast.error("Please select a product.");
      return;
    }
    if (!selectedBatchId) {
      toast.error("Please select a batch.");
      return;
    }
    if (!enteredQuantity || Number(enteredQuantity) <= 0) {
      toast.error("Please enter a valid positive quantity.");
      return;
    }
    if (direction === "OUT" && Number(enteredQuantity) > currentQty) {
      toast.error(
        `Cannot reduce stock by ${enteredQuantity}. Only ${currentQty} ${currentProduct?.baseUnitName ?? ""} available in this batch.`
      );
      return;
    }
    setConfirmOpen(true);
  };

  const executeAdjustment = (data: StockAdjustmentInput) => {
    startTransition(async () => {
      try {
        const res = await adjustStockAction(data);
        if (res?.data?.success) {
          toast.success("Stock adjusted successfully");
          setConfirmOpen(false);
          router.push(`/inventory/${data.productId}`);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        } else {
          toast.error("Failed to adjust stock. Please verify your inputs.");
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to adjust stock"
        );
      }
    });
  };

  if (activeProducts.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-4 p-8 text-center">
          <h2 className="text-lg font-bold">{"No Active Batches Available"}</h2>
          <p className="text-muted-foreground text-sm">
            {"There are currently no products with active batches in this warehouse to adjust."}
          </p>
          <Link href="/inventory/opening-stock">
            <Button size="sm">{"Receive Opening Stock"}</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const isProductLocked = Boolean(initialProductId);
  const backHref =
    isProductLocked && initialProductId
      ? `/inventory/${initialProductId}`
      : "/inventory";

  return (
    <>
      <Card>
        <CardContent className="p-5 sm:p-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleOpenConfirm();
            }}
            className="space-y-6"
          >
            <input
              type="hidden"
              {...register("warehouseId")}
              value={warehouseId}
            />

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Product selection */}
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
                          name={currentProduct.name}
                          imageUrl={currentProduct.imageUrl}
                          brandName={currentProduct.brandName}
                          size={currentProduct.size}
                        />
                      ) : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {activeProducts.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        <ProductSelectOption
                          name={p.name}
                          imageUrl={p.imageUrl}
                          brandName={p.brandName}
                          size={p.size}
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
                      name={currentProduct.name}
                      imageUrl={currentProduct.imageUrl}
                      brandName={currentProduct.brandName}
                      size={currentProduct.size}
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

              {/* Batch selection */}
              <div className="space-y-2">
                <Label htmlFor="batchId">
                  {"Batch Number"} <span className="text-destructive">*</span>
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
                  disabled={!currentProduct}
                >
                  <SelectTrigger
                    id="batchId"
                    className="h-10 w-full font-mono text-sm"
                  >
                    <SelectValue
                      placeholder={
                        currentProduct
                          ? "-- Select Batch --"
                          : "-- Select a product first --"
                      }
                    >
                      {currentBatch
                        ? `${currentBatch.batchNumber} (Exp: ${formatDateOnly(currentBatch.expiryDate, { calendar: calendarPreference })}, Avail: ${currentBatch.quantityOnHand} ${currentProduct?.baseUnitName})`
                        : undefined}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60 font-mono text-sm">
                    {currentProduct?.stockBatches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {`${b.batchNumber} (Exp: ${formatDateOnly(b.expiryDate, { calendar: calendarPreference })}, Avail: ${b.quantityOnHand} ${currentProduct.baseUnitName})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {currentBatch && (
                  <p className="text-muted-foreground text-xs">
                    {"Current available:"}{" "}
                    <span className="text-foreground font-bold">
                      {currentBatch.quantityOnHand}{" "}
                      {currentProduct?.baseUnitName}
                    </span>{" "}
                    • {"Expires:"}{" "}
                    <strong>
                      {formatDateOnly(currentBatch.expiryDate, {
                        calendar: calendarPreference,
                      })}
                    </strong>
                  </p>
                )}
              </div>

              {/* Adjustment Direction */}
              <div className="space-y-2">
                <Label htmlFor="direction">
                  {"Adjustment Direction"}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <input
                  type="hidden"
                  {...register("direction")}
                  value={direction}
                />
                <Select
                  value={direction}
                  onValueChange={(val) => {
                    if (val)
                      setValue("direction", val as "IN" | "OUT", {
                        shouldValidate: true,
                      });
                  }}
                >
                  <SelectTrigger
                    id="direction"
                    className="h-10 w-full text-sm"
                  >
                    <SelectValue>
                      {direction === "IN"
                        ? "Stock Increase (+) [Found / Surplus]"
                        : "Stock Decrease (-) [Damage / Shrinkage / Correction]"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="IN">
                      {"Stock Increase (+) [Found / Surplus]"}
                    </SelectItem>
                    <SelectItem value="OUT">
                      {"Stock Decrease (-) [Damage / Shrinkage / Correction]"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label htmlFor="quantity">
                  {`Quantity (${currentProduct?.baseUnitName || "base units"})`}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="quantity"
                  type="number"
                  min={1}
                  max={direction === "OUT" ? currentQty || 1 : undefined}
                  {...register("quantity", { valueAsNumber: true })}
                />
                {errors.quantity && (
                  <p className="text-destructive text-xs">
                    {errors.quantity.message}
                  </p>
                )}
                {currentBatch && (
                  <p className="text-muted-foreground text-xs">
                    {"Resulting quantity will be:"}{" "}
                    <strong
                      className={
                        resultingQty < 0 ? "text-destructive" : "text-foreground"
                      }
                    >
                      {resultingQty} {currentProduct?.baseUnitName}
                    </strong>
                  </p>
                )}
              </div>

              {/* Reason */}
              <div className="space-y-2">
                <Label htmlFor="reason">
                  {"Reason"} <span className="text-destructive">*</span>
                </Label>
                <input
                  type="hidden"
                  {...register("reason")}
                  value={selectedReason}
                />
                <Select
                  value={selectedReason}
                  onValueChange={(val) => {
                    if (val)
                      setValue(
                        "reason",
                        val as (typeof ADJUSTMENT_REASONS)[number],
                        { shouldValidate: true }
                      );
                  }}
                >
                  <SelectTrigger id="reason" className="h-10 w-full text-sm">
                    <SelectValue>{getReasonLabel(selectedReason)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {ADJUSTMENT_REASONS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {getReasonLabel(r)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Notes */}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="notes">{"Notes / Explanation"}</Label>
                <Input
                  id="notes"
                  placeholder={
                    "e.g. Discrepancy confirmed during shelf stock audit..."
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
                disabled={isPending || !selectedProductId || !selectedBatchId}
                className="w-full gap-2 sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {isPending ? "Applying..." : "Review & Apply Adjustment"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {"Confirm Stock Adjustment"}
            </DialogTitle>
            <DialogDescription>
              {
                "Please verify the product, batch, and inventory impact before proceeding."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="bg-muted/50 space-y-2 rounded-md border p-3">
              {currentProduct && (
                <div className="pb-1">
                  <ProductSelectOption
                    name={currentProduct.name}
                    imageUrl={currentProduct.imageUrl}
                    brandName={currentProduct.brandName}
                    size={currentProduct.size}
                    avatarSize="md"
                  />
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Batch Number:"}</span>
                <span className="text-foreground font-mono font-bold">
                  {currentBatch?.batchNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Expiry Date:"}</span>
                <span className="text-foreground font-medium">
                  {currentBatch
                    ? formatDateOnly(currentBatch.expiryDate, {
                        calendar: calendarPreference,
                      })
                    : "—"}
                </span>
              </div>
            </div>

            <div className="bg-primary/5 border-primary/20 space-y-2 rounded-md border p-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {"Current Stock:"}
                </span>
                <span className="font-mono font-semibold">
                  {currentQty} {currentProduct?.baseUnitName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{"Adjustment:"}</span>
                <Badge variant={direction === "IN" ? "default" : "destructive"}>
                  {direction === "IN"
                    ? `+${enteredQuantity}`
                    : `-${enteredQuantity}`}{" "}
                  {currentProduct?.baseUnitName}
                </Badge>
              </div>
              <div className="flex justify-between border-t pt-1.5 text-sm">
                <span className="text-foreground font-semibold">
                  {"Resulting Stock:"}
                </span>
                <span className="text-primary font-mono font-bold">
                  {resultingQty} {currentProduct?.baseUnitName}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-[11px]">
                <span className="text-muted-foreground">{"Reason:"}</span>
                <span className="font-medium">
                  {getReasonLabel(selectedReason)}
                </span>
              </div>
              {enteredNotes && (
                <div className="flex justify-between text-[11px]">
                  <span className="text-muted-foreground">{"Notes:"}</span>
                  <span className="max-w-[200px] truncate text-right italic">
                    {enteredNotes}
                  </span>
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-3">
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={() => handleSubmit(executeAdjustment)()}
              className="gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPending ? "Applying..." : "Confirm & Apply"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmOpen(false)}
            >
              {"Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
