"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createGoodsReceiptAction } from "@/features/purchasing/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/shared/DatePicker";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { Plus, Trash2, AlertTriangle, Info, ArrowLeft, CheckCircle2, PackageCheck, Snowflake } from "lucide-react";
import { FormProduct, FormSupplier, FormWarehouse } from "./PurchaseOrderForm";
import { ProductCombobox } from "./ProductCombobox";
import { formatETB } from "@/lib/money";

export interface GoodsReceiptFormProps {
  warehouseId: string;
  warehouses?: FormWarehouse[];
  suppliers: FormSupplier[];
  products: FormProduct[];
  initialPo?: {
    id: string;
    number: string;
    supplierId: string;
    items: Array<{
      id: string;
      productId: string;
      productUnitId: string;
      quantityOrdered: number;
      quantityReceived: number;
      unitCost: number | string;
    }>;
  } | null;
}

export function GoodsReceiptForm({
  warehouseId: defaultWarehouseId,
  warehouses,
  suppliers,
  products,
  initialPo,
}: GoodsReceiptFormProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [selectedWarehouseId, setSelectedBranchId] = useState<string>(defaultWarehouseId);
  const [supplierId, setSupplierId] = useState(
    initialPo?.supplierId || suppliers[0]?.id || ""
  );
  const [receivedDate, setReceivedDate] = useState(
    getAddisAbabaTodayDateOnly()
  );
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [notes, setNotes] = useState("");

  // Populate items from PO if present, otherwise 1 empty row
  const [items, setItems] = useState<
    Array<{
      purchaseOrderItemId: string | null;
      productId: string;
      productUnitId: string;
      quantityReceived: number | string;
      batchNumber: string;
      expiryDate: string;
      unitCost: number | string;
      maxExpectedQty?: number;
    }>
  >(
    initialPo?.items.map((it) => {
      const remaining = Math.max(1, it.quantityOrdered - it.quantityReceived);
      return {
        purchaseOrderItemId: it.id,
        productId: it.productId,
        productUnitId: it.productUnitId,
        quantityReceived: remaining,
        batchNumber: "",
        expiryDate: "",
        unitCost: Number(it.unitCost),
        maxExpectedQty: it.quantityOrdered - it.quantityReceived,
      };
    }) || [
      {
        purchaseOrderItemId: null,
        productId: products[0]?.id || "",
        productUnitId: products[0]?.units[0]?.id || "",
        quantityReceived: 1,
        batchNumber: "",
        expiryDate: "",
        unitCost: "",
      },
    ]
  );

  const addItemRow = () => {
    const lastItem = items[items.length - 1];
    const poItem =
      initialPo?.items.find((p) => p.productId === lastItem?.productId) ||
      initialPo?.items[0];

    if (poItem) {
      setItems([
        ...items,
        {
          purchaseOrderItemId: poItem.id,
          productId: poItem.productId,
          productUnitId: poItem.productUnitId,
          quantityReceived: 1,
          batchNumber: "",
          expiryDate: "",
          unitCost: Number(poItem.unitCost),
          maxExpectedQty: Math.max(
            1,
            poItem.quantityOrdered - poItem.quantityReceived
          ),
        },
      ]);
      return;
    }

    const firstProd = products[0];
    const firstUnit = firstProd?.units[0];
    setItems([
      ...items,
      {
        purchaseOrderItemId: null,
        productId: firstProd?.id || "",
        productUnitId: firstUnit?.id || "",
        quantityReceived: 1,
        batchNumber: "",
        expiryDate: "",
        unitCost: "",
      },
    ]);
  };

  const removeItemRow = (index: number) => {
    if (items.length <= 1) {
      toast.error("Receipt must have at least one item");
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const handleProductChange = (index: number, newProductId: string) => {
    const prod = products.find((p) => p.id === newProductId);
    const validUnit = prod?.units[0];
    const matchingPoItem = initialPo?.items.find(
      (item) => item.productId === newProductId
    );

    setItems((prev) =>
      prev.map((it, i) =>
        i === index
          ? {
              ...it,
              purchaseOrderItemId: matchingPoItem ? matchingPoItem.id : null,
              productId: newProductId,
              productUnitId:
                matchingPoItem?.productUnitId || validUnit?.id || "",
              maxExpectedQty: matchingPoItem
                ? Math.max(
                    1,
                    matchingPoItem.quantityOrdered -
                      matchingPoItem.quantityReceived
                  )
                : undefined,
              unitCost: matchingPoItem
                ? Number(matchingPoItem.unitCost)
                : it.unitCost,
            }
          : it
      )
    );
  };

  const handleUnitChange = (index: number, newUnitId: string) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === index ? { ...it, productUnitId: newUnitId } : it
      )
    );
  };

  const handleItemFieldChange = (
    index: number,
    field: "quantityReceived" | "batchNumber" | "expiryDate" | "unitCost",
    value: string | number
  ) => {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, [field]: value } : it))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!supplierId) {
      toast.error("Please select a supplier");
      return;
    }

    // Verify all items have batch number and future expiry date
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.batchNumber.trim()) {
        toast.error(`Item #${i + 1} requires a batch number`);
        return;
      }
      if (!it.expiryDate) {
        toast.error(`Item #${i + 1} requires an expiry date`);
        return;
      }
      const expDate = new Date(it.expiryDate);
      if (expDate.getTime() <= todayMidnight.getTime()) {
        toast.error(`Item #${i + 1} expiry date must be in the future`);
        return;
      }
      const qtyNum = Number(it.quantityReceived);
      if (!Number.isInteger(qtyNum) || qtyNum < 1) {
        toast.error(`Item #${i + 1} quantity must be a whole number (at least 1)`);
        return;
      }
    }

    setLoading(true);

    try {
      const res = await createGoodsReceiptAction({
        warehouseId: selectedWarehouseId,
        supplierId,
        purchaseOrderId: initialPo?.id || null,
        receivedDate: new Date(receivedDate),
        supplierInvoiceNo: supplierInvoiceNo.trim() || undefined,
        notes: notes.trim() || undefined,
        items: items.map((it) => ({
          purchaseOrderItemId: it.purchaseOrderItemId || undefined,
          productId: it.productId,
          productUnitId: it.productUnitId,
          quantityReceived: parseInt(String(it.quantityReceived), 10) || 1,
          batchNumber: it.batchNumber.trim(),
          expiryDate: new Date(it.expiryDate),
          unitCost: Number(it.unitCost) || 0,
        })),
      });

      if (res?.serverError) {
        toast.error(res.serverError);
        setLoading(false);
        return;
      }

      if (res?.validationErrors) {
        toast.error("Please correct the form errors");
        setLoading(false);
        return;
      }

      toast.success("Goods receipt recorded and stock updated!");
      if (res?.data?.receipt?.id) {
        router.push(`/purchasing/receipts/${res.data.receipt.id}`);
      } else {
        router.push("/purchasing/receipts");
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Failed to record receipt"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Top Header Row matching StockAdjustmentForm */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-5 dark:border-zinc-800">
        <Link
          href="/purchasing/receipts"
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors dark:text-zinc-400 dark:hover:text-zinc-100 w-full sm:w-auto"
        >
          <ArrowLeft className="size-4" />
          <span>{`${"Back"} to Receipts`}</span>
        </Link>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/purchasing/receipts")}
            disabled={loading}
          >
            {"Cancel"}
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="gap-2"
          >
            <CheckCircle2 className="h-4 w-4" />
            {loading ? "Loading..." : "Confirm & Receive Stock"}
          </Button>
        </div>
      </div>

      {/* Title and description below divider */}
      <div className="mb-6 space-y-1">
        <h1 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
          <PackageCheck className="h-5 w-5 text-primary" />
          Record Goods Receipt
        </h1>
        <p className="text-xs text-muted-foreground">
          Receive deliveries, inspect quantities, assign batch numbers, and update inventory.
        </p>
      </div>

      {initialPo && (
        <div className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50/50 p-3 text-xs text-blue-900">
          <span>
            Receiving against Purchase Order <strong>{initialPo.number}</strong>
          </span>
          <span className="text-muted-foreground">
            Items prefilled with remaining order quantities
          </span>
        </div>
      )}

      {/* Receiving & Splitting Guidance Notice */}
      <div className="flex items-start gap-2 rounded-md border border-sky-200 bg-sky-50/60 p-3 text-xs text-sky-900 shadow-xs">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <div className="space-y-0.5">
          <p className="font-semibold">
            Receiving & Delivery Splitting Guidance:
          </p>
          <p className="text-[11px] text-sky-800">
            Every received item requires an active batch number and future
            expiry date. If a product shipment arrives in multiple lots or
            batches, click <strong>&ldquo;Add Row&rdquo;</strong> to split the
            received quantity across different batch numbers.
          </p>
        </div>
      </div>

      {/* Main Receipt Details Card */}
      <div className="border-border bg-card space-y-4 rounded-lg border p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Warehouse selector if user has multiple warehouses and not linked to PO */}
          {!initialPo && warehouses && warehouses.length > 1 && (
            <div className="space-y-1 sm:col-span-3">
              <Label htmlFor="warehouse-select" required>
                {"Destination Warehouse"}
              </Label>
              <Select
                value={selectedWarehouseId}
                onValueChange={(val) => {
                  if (val) setSelectedBranchId(val);
                }}
              >
                <SelectTrigger id="warehouse-select" className="h-10 w-full text-sm">
                  <SelectValue placeholder="Select destination warehouse...">
                    {warehouses.find((b) => b.id === selectedWarehouseId)?.name}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-60">
                  {warehouses.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="supplier-select" required>
              {"Supplier"}
            </Label>
            <Select
              value={supplierId}
              onValueChange={(val) => {
                if (val) setSupplierId(val);
              }}
              disabled={Boolean(initialPo)}
            >
              <SelectTrigger id="supplier-select" className="h-10 w-full text-sm">
                <SelectValue placeholder="Select supplier...">
                  {suppliers.find((s) => s.id === supplierId)?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="received-date" required>{"Received Date"}</Label>
            <DatePicker
              id="received-date"
              required
              value={receivedDate}
              onChange={setReceivedDate}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="supplier-invoice-no">
              {"Supplier Invoice #"}
            </Label>
            <div className="flex items-center gap-1.5">
              <Input
                id="supplier-invoice-no"
                value={supplierInvoiceNo}
                onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                placeholder="e.g. INV-2026-891"
                className="min-w-0 flex-1"
              />
              <GenerateIdentifierButton
                kind="supplierInvoice"
                compact
                onGenerate={setSupplierInvoiceNo}
              />
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="notes">{"Notes"}</Label>
          <Input
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Condition of goods, packaging integrity, etc."
          />
        </div>
      </div>

      {/* Items Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-foreground text-base font-semibold">
            {"Received Batches"} ({items.length})
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItemRow}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            <span>Add Row</span>
          </Button>
        </div>

        {/* Desktop Table View */}
        <div className="border-border bg-card hidden overflow-hidden rounded-lg border lg:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
              <tr>
                <th className="p-3 pl-4">{"Product"} <RequiredMark /></th>
                <th className="w-36 p-3">{"Unit"} <RequiredMark /></th>
                <th className="w-28 p-3">{"Received Qty"} <RequiredMark /></th>
                <th className="w-44 p-3">{"Batch Number"} <RequiredMark /></th>
                <th className="w-40 p-3">{"Expiry Date"} <RequiredMark /></th>
                <th className="w-32 p-3">{"Cost (ETB)"} <RequiredMark /></th>
                <th className="w-12 p-3 pr-4 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {items.map((item, index) => {
                const currentProd = products.find(
                  (p) => p.id === item.productId
                );
                const availableUnits = currentProd?.units || [];
                const isOverReceipt =
                  item.maxExpectedQty !== undefined &&
                  Number(item.quantityReceived) > item.maxExpectedQty;

                return (
                  <tr key={index} className="hover:bg-muted/30">
                    <td className="p-3 pl-4">
                      <ProductCombobox
                        products={products}
                        value={item.productId}
                        onChange={(val) => handleProductChange(index, val)}
                      />
                      {currentProd?.isColdChain && (
                        <div className="mt-1 flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
                          <Snowflake className="h-3 w-3 shrink-0" />
                          <span>{"Cold Chain (2–8°C)"}</span>
                        </div>
                      )}
                      {isOverReceipt && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span>
                            {`Over-receipt (Remaining PO: ${item.maxExpectedQty ?? 0})`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleItemFieldChange(
                                index,
                                "quantityReceived",
                                item.maxExpectedQty ?? 1
                              )
                            }
                            className="font-semibold text-primary underline hover:opacity-80"
                          >
                            {`Cap to remaining (${item.maxExpectedQty ?? 0})`}
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <Select
                        value={item.productUnitId}
                        onValueChange={(val) => {
                          if (val) handleUnitChange(index, val);
                        }}
                      >
                        <SelectTrigger className="h-9 w-full text-sm">
                          <SelectValue>
                            {(() => {
                              const u = availableUnits.find(
                                (unit) => unit.id === item.productUnitId
                              );
                              return u ? `${u.name} (x${u.factor})` : undefined;
                            })()}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="max-h-56">
                          {availableUnits.map((u) => (
                            <SelectItem key={u.id} value={u.id} className="text-sm">
                              {u.name} (x{u.factor})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="p-3">
                      <Input
                        type="number"
                        step="any"
                        min={1}
                        placeholder="1"
                        value={item.quantityReceived}
                        onChange={(e) =>
                          handleItemFieldChange(
                            index,
                            "quantityReceived",
                            e.target.value
                          )
                        }
                        className="h-9"
                      />
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <Input
                          value={item.batchNumber}
                          onChange={(e) =>
                            handleItemFieldChange(
                              index,
                              "batchNumber",
                              e.target.value
                            )
                          }
                          placeholder="Batch #"
                          className="h-9 min-w-0 flex-1 font-mono uppercase"
                        />
                        <GenerateIdentifierButton
                          kind="batch"
                          compact
                          onGenerate={(identifier) =>
                            handleItemFieldChange(index, "batchNumber", identifier)
                          }
                        />
                      </div>
                    </td>
                    <td className="p-3">
                      <DatePicker
                        ariaLabel={"Expiry Date"}
                        minDate={getAddisAbabaTodayDateOnly()}
                        value={item.expiryDate}
                        onChange={(value) =>
                          handleItemFieldChange(index, "expiryDate", value)
                        }
                        triggerClassName="h-9"
                      />
                    </td>
                    <td className="p-3">
                      <Input
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={item.unitCost}
                        onChange={(e) =>
                          handleItemFieldChange(
                            index,
                            "unitCost",
                            e.target.value
                          )
                        }
                        className="h-9"
                      />
                    </td>
                    <td className="p-3 pr-4 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeItemRow(index)}
                        className="text-muted-foreground hover:text-destructive h-8 w-8"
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

        {/* Mobile / Tablet Cards View */}
        <div className="grid grid-cols-1 gap-3 lg:hidden">
          {items.map((item, index) => {
            const currentProd = products.find((p) => p.id === item.productId);
            const availableUnits = currentProd?.units || [];
            const isOverReceipt =
              item.maxExpectedQty !== undefined &&
              Number(item.quantityReceived) > item.maxExpectedQty;

            return (
              <div
                key={index}
                className="border-border bg-card space-y-3 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs font-semibold">
                    Batch Line #{index + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeItemRow(index)}
                    className="text-muted-foreground hover:text-destructive h-7 w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs" required>{"Product"}</Label>
                  <ProductCombobox
                    products={products}
                    value={item.productId}
                    onChange={(val) => handleProductChange(index, val)}
                  />
                  {currentProd?.isColdChain && (
                    <div className="mt-1 flex items-center gap-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
                      <Snowflake className="h-3 w-3 shrink-0" />
                      <span>{"Cold Chain (2–8°C)"}</span>
                    </div>
                  )}
                  {isOverReceipt && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>
                        {`Over-receipt (Remaining PO: ${item.maxExpectedQty ?? 0})`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleItemFieldChange(
                            index,
                            "quantityReceived",
                            item.maxExpectedQty ?? 1
                          )
                        }
                        className="font-semibold text-primary underline hover:opacity-80"
                      >
                        {`Cap to remaining (${item.maxExpectedQty ?? 0})`}
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs" required>{"Unit"}</Label>
                    <Select
                      value={item.productUnitId}
                      onValueChange={(val) => {
                        if (val) handleUnitChange(index, val);
                      }}
                    >
                      <SelectTrigger className="h-9 w-full text-xs">
                        <SelectValue>
                          {(() => {
                            const u = availableUnits.find(
                              (unit) => unit.id === item.productUnitId
                            );
                            return u ? `${u.name} (x${u.factor})` : undefined;
                          })()}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="max-h-56">
                        {availableUnits.map((u) => (
                          <SelectItem key={u.id} value={u.id} className="text-xs">
                            {u.name} (x{u.factor})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs" required>{"Received Qty"}</Label>
                    <Input
                      type="number"
                      step="any"
                      min={1}
                      placeholder="1"
                      value={item.quantityReceived}
                      onChange={(e) =>
                        handleItemFieldChange(
                          index,
                          "quantityReceived",
                          e.target.value
                        )
                      }
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs" required>{"Batch Number"}</Label>
                    <Input
                      placeholder="Batch #"
                      value={item.batchNumber}
                      onChange={(e) =>
                        handleItemFieldChange(
                          index,
                          "batchNumber",
                          e.target.value
                        )
                      }
                      className="h-9 font-mono text-xs uppercase"
                    />
                    <GenerateIdentifierButton
                      kind="batch"
                      onGenerate={(identifier) =>
                        handleItemFieldChange(index, "batchNumber", identifier)
                      }
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor={`mobile-expiry-${index}`}
                      className="text-xs"
                      required
                    >
                      {"Expiry Date"}
                    </Label>
                    <DatePicker
                      id={`mobile-expiry-${index}`}
                      ariaLabel={"Expiry Date"}
                      minDate={getAddisAbabaTodayDateOnly()}
                      value={item.expiryDate}
                      onChange={(value) =>
                        handleItemFieldChange(index, "expiryDate", value)
                      }
                      triggerClassName="h-9 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs" required>{"Cost (ETB)"}</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="0.00"
                    value={item.unitCost}
                    onChange={(e) =>
                      handleItemFieldChange(
                        index,
                        "unitCost",
                        e.target.value
                      )
                    }
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Receipt Totals Summary below table divider */}
      <div className="border-border border-t pt-4">
        <div className="bg-muted/30 border-border flex flex-col items-start justify-between gap-3 rounded-lg border p-4 text-xs shadow-xs sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <span className="text-foreground text-sm font-semibold">
              Goods Receipt Summary
            </span>
            <div className="text-muted-foreground">
              {items.length} batch {items.length === 1 ? "line" : "lines"} • Total
              Quantity:{" "}
              <span className="text-foreground font-semibold">
                {items.reduce((sum, it) => sum + (Number(it.quantityReceived) || 0), 0)}{" "}
                units
              </span>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <span className="text-muted-foreground text-[11px] font-medium uppercase">
              Estimated Receipt Value
            </span>
            <div className="text-primary font-mono text-lg font-bold">
              {formatETB(
                items.reduce(
                  (sum, it) =>
                    sum + (Number(it.quantityReceived) || 0) * (Number(it.unitCost) || 0),
                  0
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
