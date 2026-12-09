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
import { toast } from "sonner";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Save,
  ArrowUpDown,
  Building,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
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
  size?: string | null;
  baseUnitName: string;
  stockBatches: BatchOption[];
}

interface StockAdjustmentFormProps {
  warehouseId: string;
  warehouse?: { id: string; name: string; code: string } | null;
  warehouses?: { id: string; name: string; code: string }[];
  products: ProductWithBatches[];
  initialProductId?: string;
  initialBatchId?: string;
}

export function StockAdjustmentForm({
  warehouseId,
  warehouse,
  warehouses,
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
      case "DAMAGED":
        return "Damaged Stock";
      case "EXPIRED":
        return "Expired Stock";
      case "FOUND":
        return "Found Stock / Count Surplus";
      case "DATA_ENTRY_ERROR":
        return "Data Entry Correction";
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

  // Match initial product strictly if passed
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
    // Explicit rule: changing medicine clears incompatible batches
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
      <div className="bg-card space-y-4 rounded-lg border p-8 text-center">
        <h2 className="text-lg font-bold">{"No Active Batches Available"}</h2>
        <p className="text-muted-foreground text-sm">
          {"There are currently no products with active batches in this warehouse to adjust."}
        </p>
        <Link href="/inventory/opening-stock">
          <Button size="sm">{"Receive Opening Stock"}</Button>
        </Link>
      </div>
    );
  }

  const isProductLocked = Boolean(initialProductId);
  const backHref = isProductLocked && initialProductId
    ? `/inventory/${initialProductId}`
    : "/inventory";
  const backLabel = isProductLocked ? "Back to Product" : "Back to Inventory";

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleOpenConfirm();
        }}
      >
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
              type="button"
              variant="outline"
              onClick={() => router.push(backHref)}
              disabled={isPending}
            >
              {"Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={isPending || !selectedProductId || !selectedBatchId}
              className="gap-2"
            >
              <Save className="h-4 w-4" />
              {isPending ? "Applying..." : "Review & Apply Adjustment"}
            </Button>
          </div>
        </div>

        {/* Title and warehouse description */}
        <div className="mb-6 space-y-1">
          <h1 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
            <ArrowUpDown className="h-5 w-5 text-primary" />
            {"Stock Adjustment"}
          </h1>
          {warehouse && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Building className="h-3.5 w-3.5" />
              {"Warehouse"}{" "}
              <span className="font-semibold text-stone-700 dark:text-zinc-300">
                {warehouse.name} ({warehouse.code})
              </span>
            </p>
          )}
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Warehouse Selector */}
            {warehouses && warehouses.length > 1 ? (
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="branchSelect">
                  {"Warehouse"} <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={warehouseId}
                  onValueChange={(val) => {
                    if (val && val !== warehouseId) {
                      const q = new URLSearchParams();
                      q.set("warehouseId", val);
                      if (initialProductId) q.set("productId", initialProductId);
                      router.push(`/inventory/adjustments/new?${q.toString()}`);
                    }
                  }}
                >
                  <SelectTrigger id="branchSelect" className="h-10 w-full font-medium">
                    <SelectValue placeholder={"-- Select Warehouse --"}>
                      {warehouse ? `${warehouse.name} (${warehouse.code})` : undefined}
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
            ) : null}

            {/* Product selection */}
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
                  className="h-10 w-full font-medium"
                  hideChevron={isProductLocked}
                >
                  <SelectValue placeholder={"-- Select Product --"}>
                    {currentProduct
                      ? `${currentProduct.name}${currentProduct.size ? ` (${currentProduct.size})` : ""}${currentProduct.brandName ? ` [${currentProduct.brandName}]` : ""}`
                      : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {activeProducts.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} {p.size ? `(${p.size})` : ""}{" "}
                      {p.brandName ? `[${p.brandName}]` : ""}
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
                <div className="text-muted-foreground flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span>
                    <strong className="text-foreground">
                      {currentProduct.name}
                    </strong>
                  </span>
                  {currentProduct.size && (
                    <span>
                      • <strong className="text-foreground">{currentProduct.size}</strong>
                    </span>
                  )}
                  {currentProduct.brandName && (
                    <span>
                      • {"Brand:"}{" "}
                      <strong className="text-foreground">{currentProduct.brandName}</strong>
                    </span>
                  )}
                  <span>
                    • {"Base Unit:"}{" "}
                    <strong className="text-foreground">{currentProduct.baseUnitName}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Batch selection */}
            <div className="space-y-2">
              <Label htmlFor="batchId">
                {"Batch Number"} <span className="text-destructive">*</span>
              </Label>
              <input type="hidden" {...register("batchId")} value={selectedBatchId} />
              <Select
                value={selectedBatchId}
                onValueChange={(val) => {
                  if (val) setValue("batchId", val, { shouldValidate: true });
                }}
                disabled={!currentProduct}
              >
                <SelectTrigger id="batchId" className="h-10 w-full font-mono text-sm">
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
                    {currentBatch.quantityOnHand} {currentProduct?.baseUnitName}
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
                {"Adjustment Direction"} <span className="text-destructive">*</span>
              </Label>
              <input type="hidden" {...register("direction")} value={direction} />
              <Select
                value={direction}
                onValueChange={(val) => {
                  if (val) setValue("direction", val as "IN" | "OUT", { shouldValidate: true });
                }}
              >
                <SelectTrigger id="direction" className="h-10 w-full text-sm">
                  <SelectValue>
                    {direction === "IN" ? "Stock Increase (+) [Found / Surplus]" : "Stock Decrease (-) [Damage / Shrinkage / Correction]"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN">{"Stock Increase (+) [Found / Surplus]"}</SelectItem>
                  <SelectItem value="OUT">{"Stock Decrease (-) [Damage / Shrinkage / Correction]"}</SelectItem>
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
              <input type="hidden" {...register("reason")} value={selectedReason} />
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
                  <SelectValue>
                    {getReasonLabel(selectedReason)}
                  </SelectValue>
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
              <Label htmlFor="notes">{"Notes / Clinical Explanation"}</Label>
              <Input
                id="notes"
                placeholder={"e.g. Discrepancy confirmed during shelf stock audit..."}
                {...register("notes")}
              />
            </div>
          </div>
        </div>
      </form>

      {/* Confirmation Dialog repeating full warehouse & medicine identity */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {"Confirm Stock Adjustment"}
            </DialogTitle>
            <DialogDescription>
              {"Please verify the product, batch, and inventory impact before proceeding."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="bg-muted/50 space-y-2 rounded-md border p-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Warehouse:"}</span>
                <span className="text-foreground font-semibold">
                  {warehouse ? `${warehouse.name} (${warehouse.code})` : warehouseId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{"Product:"}</span>
                <span className="text-foreground text-right font-semibold">
                  {currentProduct?.name}
                </span>
              </div>
              {currentProduct?.brandName && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    {"Brand / Trade Name:"}
                  </span>
                  <span className="text-foreground font-medium">
                    {currentProduct.brandName}
                  </span>
                </div>
              )}
              {currentProduct?.size && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Size</span>
                  <span className="text-foreground">{currentProduct.size}</span>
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
                <span className="text-muted-foreground">{"Current Stock:"}</span>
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
