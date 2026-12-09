"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createPurchaseOrderAction,
  updatePurchaseOrderAction,
} from "@/features/purchasing/actions";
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
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";
import { Plus, Trash2, ArrowLeft, Save, ShoppingCart } from "lucide-react";
import { ProductCombobox } from "./ProductCombobox";
import { formatETB } from "@/lib/money";

export interface FormProduct {
  id: string;
  name: string;
  genericName?: string;
  brandName: string | null;
  baseUnitName: string;
  isColdChain?: boolean;
  units: Array<{
    id: string;
    name: string;
    factor: number;
  }>;
}

export interface FormSupplier {
  id: string;
  name: string;
  paymentTermsDays: number | null;
}

export interface FormWarehouse {
  id: string;
  name: string;
  code: string;
}

export interface PurchaseOrderFormProps {
  warehouseId: string;
  warehouses?: FormWarehouse[];
  suppliers: FormSupplier[];
  products: FormProduct[];
  initialOrder?: {
    id: string;
    supplierId: string;
    expectedDate: Date | null;
    notes: string | null;
    items: Array<{
      productId: string;
      productUnitId: string;
      quantityOrdered: number;
      unitCost: number | string;
    }>;
  };
}

export function PurchaseOrderForm({
  warehouseId: defaultWarehouseId,
  warehouses,
  suppliers,
  products,
  initialOrder,
}: PurchaseOrderFormProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [warehouseId, setBranchId] = useState<string>(defaultWarehouseId);
  const [supplierId, setSupplierId] = useState(
    initialOrder?.supplierId || suppliers[0]?.id || ""
  );
  const [orderDate, setOrderDate] = useState(
    getAddisAbabaTodayDateOnly()
  );
  const [expectedDate, setExpectedDate] = useState(
    initialOrder?.expectedDate
      ? new Date(initialOrder.expectedDate).toISOString().split("T")[0]
      : ""
  );
  const [notes, setNotes] = useState(initialOrder?.notes || "");

  const [items, setItems] = useState<
    Array<{
      productId: string;
      productUnitId: string;
      quantityOrdered: number | string;
      unitCost: number | string;
    }>
  >(
    initialOrder?.items.map((it) => ({
      productId: it.productId,
      productUnitId: it.productUnitId,
      quantityOrdered: it.quantityOrdered,
      unitCost: Number(it.unitCost),
    })) || [
      {
        productId: products[0]?.id || "",
        productUnitId: products[0]?.units[0]?.id || "",
        quantityOrdered: 1,
        unitCost: "",
      },
    ]
  );

  const addItemRow = () => {
    const firstProd = products[0];
    const firstUnit = firstProd?.units[0];
    setItems([
      ...items,
      {
        productId: firstProd?.id || "",
        productUnitId: firstUnit?.id || "",
        quantityOrdered: 1,
        unitCost: "",
      },
    ]);
  };

  const removeItemRow = (index: number) => {
    if (items.length <= 1) {
      toast.error("Order must have at least one item");
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const handleProductChange = (index: number, newProductId: string) => {
    const prod = products.find((p) => p.id === newProductId);
    const validUnit = prod?.units[0];

    setItems((prev) =>
      prev.map((it, i) =>
        i === index
          ? {
              ...it,
              productId: newProductId,
              productUnitId: validUnit?.id || "",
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

  const handleQtyChange = (index: number, qty: number | string) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === index ? { ...it, quantityOrdered: qty } : it
      )
    );
  };

  const handleCostChange = (index: number, cost: number | string) => {
    setItems((prev) =>
      prev.map((it, i) =>
        i === index ? { ...it, unitCost: cost } : it
      )
    );
  };

  const totalAmount = items.reduce(
    (sum, it) =>
      sum + (Number(it.quantityOrdered) || 0) * (Number(it.unitCost) || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warehouseId) {
      toast.error("Please select a destination warehouse");
      return;
    }

    if (!supplierId) {
      toast.error("Please select a supplier");
      return;
    }

    if (items.length === 0) {
      toast.error("Please add at least one item");
      return;
    }

    const parsedItems = items.map((it) => ({
      productId: it.productId,
      productUnitId: it.productUnitId,
      quantityOrdered: Number(it.quantityOrdered),
      unitCost: Number(it.unitCost) || 0,
    }));

    const hasInvalidQty = parsedItems.some(
      (it) => !Number.isInteger(it.quantityOrdered) || it.quantityOrdered < 1
    );
    if (hasInvalidQty) {
      toast.error("All item quantities must be whole numbers (at least 1).");
      return;
    }

    setLoading(true);

    try {
      if (initialOrder?.id) {
        const res = await updatePurchaseOrderAction({
          id: initialOrder.id,
          supplierId,
          expectedDate: expectedDate ? new Date(expectedDate) : null,
          notes,
          items: parsedItems,
        });

        if (res?.serverError) {
          toast.error(res.serverError);
          setLoading(false);
          return;
        }

        if (res?.validationErrors) {
          toast.error("Please check form inputs");
          setLoading(false);
          return;
        }

        toast.success("Purchase order updated");
        router.push(`/purchasing/orders/${initialOrder.id}`);
      } else {
        const res = await createPurchaseOrderAction({
          warehouseId,
          supplierId,
          orderDate: new Date(orderDate),
          expectedDate: expectedDate ? new Date(expectedDate) : null,
          notes,
          items: parsedItems,
        });

        if (res?.serverError) {
          toast.error(res.serverError);
          setLoading(false);
          return;
        }

        if (res?.validationErrors) {
          toast.error("Please check form inputs");
          setLoading(false);
          return;
        }

        toast.success("Purchase order created");
        if (res?.data?.order?.id) {
          router.push(`/purchasing/orders/${res.data.order.id}`);
        } else {
          router.push("/purchasing/orders");
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save order");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Header Row matching StockAdjustmentForm */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-5 dark:border-zinc-800">
        <Link
          href="/purchasing/orders"
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors dark:text-zinc-400 dark:hover:text-zinc-100 w-full sm:w-auto"
        >
          <ArrowLeft className="size-4" />
          <span>{`${"Back"} to Orders`}</span>
        </Link>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/purchasing/orders")}
            disabled={loading}
          >
            {"Cancel"}
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {loading
              ? "Loading..."
              : initialOrder
                ? "Save"
                : "New Purchase Order"}
          </Button>
        </div>
      </div>

      {/* Title and description below divider */}
      <div className="mb-6 space-y-1">
        <h1 className="text-base sm:text-lg font-semibold text-stone-900 dark:text-zinc-100 flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-primary" />
          {initialOrder ? "Edit Purchase Order" : "New Purchase Order"}
        </h1>
        <p className="text-xs text-muted-foreground">
          {initialOrder
            ? "Update purchase order line items and details"
            : "Create a new purchase order for supplier procurement"}
        </p>
      </div>

      {/* Main Order Details Card */}
      <div className="border-border bg-card space-y-4 rounded-lg border p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="warehouse-select" required>
              Destination Warehouse
            </Label>
            {warehouses && warehouses.length > 0 ? (
              <Select
                value={warehouseId}
                onValueChange={(val) => {
                  if (val) setBranchId(val);
                }}
                disabled={Boolean(initialOrder)}
              >
                <SelectTrigger id="warehouse-select" className="h-10 w-full text-sm">
                  <SelectValue placeholder="Select destination warehouse...">
                    {(() => {
                      const b = warehouses.find((br) => br.id === warehouseId);
                      return b ? `${b.name} (${b.code})` : undefined;
                    })()}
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
            ) : (
              <Input
                id="warehouse-select"
                disabled
                value={warehouseId}
                className="h-10 text-sm"
              />
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="supplier-select" required>{"Supplier"}</Label>
            <Select
              value={supplierId}
              onValueChange={(val) => {
                if (val) setSupplierId(val);
              }}
            >
              <SelectTrigger id="supplier-select" className="h-10 w-full text-sm">
                <SelectValue placeholder="Select supplier...">
                  {(() => {
                    const s = suppliers.find((sup) => sup.id === supplierId);
                    return s
                      ? `${s.name} (${s.paymentTermsDays ?? 30} days terms)`
                      : undefined;
                  })()}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} ({s.paymentTermsDays ?? 30} days terms)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="order-date" required>{"Order Date"}</Label>
            <DatePicker
              id="order-date"
              required
              value={orderDate}
              onChange={setOrderDate}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="expected-date">{"Expected Delivery"}</Label>
            <DatePicker
              id="expected-date"
              minDate={orderDate}
              value={expectedDate}
              onChange={setExpectedDate}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="notes">{"Notes & Terms"}</Label>
          <Input
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special delivery instructions, agreed payment terms, etc."
          />
        </div>
      </div>

      {/* Items Section */}
      <div className="space-y-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h3 className="text-foreground text-base font-semibold">
            {"Ordered Items"} ({items.length})
          </h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addItemRow}
            className="w-full gap-1.5 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>{"Add Item"}</span>
          </Button>
        </div>

        {/* Desktop Items Table */}
        <div className="border-border bg-card hidden overflow-hidden rounded-lg border sm:block">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
              <tr>
                <th className="p-3 pl-4">{"Product"} <RequiredMark /></th>
                <th className="w-40 p-3">{"Purchase Unit"} <RequiredMark /></th>
                <th className="w-28 p-3">{"Quantity"} <RequiredMark /></th>
                <th className="w-36 p-3">{"Unit Cost (ETB)"} <RequiredMark /></th>
                <th className="w-36 p-3 text-right">{"Line Total"}</th>
                <th className="w-12 p-3 pr-4 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {items.map((item, index) => {
                const currentProd = products.find(
                  (p) => p.id === item.productId
                );
                const availableUnits = currentProd?.units || [];
                const lineTotal =
                  (Number(item.quantityOrdered) || 0) *
                  (Number(item.unitCost) || 0);

                return (
                  <tr key={index} className="hover:bg-muted/30">
                    <td className="p-3 pl-4">
                      <ProductCombobox
                        products={products}
                        value={item.productId}
                        onChange={(val) => handleProductChange(index, val)}
                      />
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
                      <div className="space-y-1">
                        <Input
                          type="number"
                          step="any"
                          min={1}
                          placeholder="1"
                          value={item.quantityOrdered}
                          onChange={(e) => handleQtyChange(index, e.target.value)}
                          className={`h-9 ${
                            item.quantityOrdered !== "" &&
                            (!Number.isInteger(Number(item.quantityOrdered)) ||
                              Number(item.quantityOrdered) < 1)
                              ? "border-destructive ring-destructive"
                              : ""
                          }`}
                        />
                        {item.quantityOrdered !== "" &&
                          (!Number.isInteger(Number(item.quantityOrdered)) ||
                            Number(item.quantityOrdered) < 1) && (
                          <p className="text-[10px] text-destructive font-medium">
                            Whole number &ge; 1 required
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <Input
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={item.unitCost}
                        onChange={(e) => handleCostChange(index, e.target.value)}
                        className="h-9"
                      />
                    </td>
                    <td className="text-foreground p-3 text-right font-medium">
                      {formatETB(lineTotal)}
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

        {/* Mobile Items Cards (360px) */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {items.map((item, index) => {
            const currentProd = products.find((p) => p.id === item.productId);
            const availableUnits = currentProd?.units || [];
            const lineTotal =
              (Number(item.quantityOrdered) || 0) *
              (Number(item.unitCost) || 0);

            return (
              <div
                key={index}
                className="border-border bg-card space-y-3 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground text-xs font-semibold">
                    Item #{index + 1}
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
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs" required>{"Purchase Unit"}</Label>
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
                    <Label className="text-xs" required>{"Quantity"}</Label>
                    <Input
                      type="number"
                      step="any"
                      min={1}
                      placeholder="1"
                      value={item.quantityOrdered}
                      onChange={(e) => handleQtyChange(index, e.target.value)}
                      className={`h-9 text-xs ${
                        item.quantityOrdered !== "" &&
                        (!Number.isInteger(Number(item.quantityOrdered)) ||
                          Number(item.quantityOrdered) < 1)
                          ? "border-destructive ring-destructive"
                          : ""
                      }`}
                    />
                    {item.quantityOrdered !== "" &&
                      (!Number.isInteger(Number(item.quantityOrdered)) ||
                        Number(item.quantityOrdered) < 1) && (
                      <p className="text-[10px] text-destructive font-medium">
                        Whole number &ge; 1 required
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 items-end gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs" required>{"Unit Cost (ETB)"}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="0.00"
                      value={item.unitCost}
                      onChange={(e) => handleCostChange(index, e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="pb-2 text-right">
                    <span className="text-muted-foreground block text-xs">
                      {"Line Total"}
                    </span>
                    <span className="text-foreground text-sm font-semibold">
                      {formatETB(lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Total Amount below table divider */}
      <div className="border-border flex flex-col items-end justify-between gap-2 border-t pt-4 sm:flex-row sm:items-center">
        <div className="text-xs text-muted-foreground">
          {items.length} {items.length === 1 ? "item" : "items"} in order
        </div>
        <div className="text-right">
          <span className="text-muted-foreground text-xs font-medium block">
            {"Total Amount"}:
          </span>
          <div className="text-primary text-xl font-bold">
            {formatETB(totalAmount)}
          </div>
        </div>
      </div>
    </form>
  );
}
