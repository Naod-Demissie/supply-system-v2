"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ProductInput } from "@/features/products/schemas";

export function InventoryTaxSection() {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<ProductInput>();

  const trackExpiry = watch("trackExpiry");
  const expiryAlertDays = watch("expiryAlertDays");
  const [customizeAlert, setCustomizeAlert] = useState(
    () => expiryAlertDays !== undefined && expiryAlertDays !== null
  );

  return (
    <div className="bg-card space-y-5 rounded-lg border p-6">
      <div className="border-b pb-3">
        <h2 className="text-base font-semibold">{"Inventory & Tax Controls"}</h2>
        <p className="text-xs text-muted-foreground">{"Configure expiry tracking, storage conditions, delivery fees, and VAT."}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {/* Track Expiry + collapsible custom alert */}
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="border-input text-primary focus:ring-primary h-4 w-4 rounded"
              {...register("trackExpiry")}
            />
            <span>{"Track Batch Expiry"}</span>
          </label>
          <p className="text-xs text-muted-foreground">{"Enable expiry dates for batches; disable for durable devices and dry goods."}</p>

          {trackExpiry && !customizeAlert && (
            <div className="pt-1 text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
              <span>{`Alert ${90} days before expiry (default)`}</span>
              <Button
                type="button"
                variant="link"
                size="xs"
                className="h-auto p-0 text-xs"
                onClick={() => setCustomizeAlert(true)}
              >
                {"Customize"}
              </Button>
            </div>
          )}

          {trackExpiry && customizeAlert && (
            <div className="pt-2 space-y-1.5">
              <Label htmlFor="expiryAlertDays" className="text-xs">
                {"Expiry Alert Lead Time (Days)"}
              </Label>
              <Input
                id="expiryAlertDays"
                type="number"
                min={1}
                max={730}
                placeholder="e.g. 90"
                className="h-8 max-w-[180px]"
                {...register("expiryAlertDays", {
                  setValueAs: (v) => (v === "" || isNaN(v) ? undefined : Number(v)),
                })}
              />
              {errors.expiryAlertDays && (
                <p className="text-destructive text-xs">
                  {errors.expiryAlertDays.message}
                </p>
              )}
            </div>
          )}
        </div>

        {/* VAT Applicable */}
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="border-input text-primary focus:ring-primary h-4 w-4 rounded"
              {...register("vatApplicable")}
            />
            <span>{"VAT Applicable"}</span>
          </label>
          <p className="text-xs text-muted-foreground">{"Subject to VAT (15%). Most packaged food products are taxable unless exempt."}</p>
        </div>

        {/* Published to Storefront */}
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="border-input text-primary focus:ring-primary h-4 w-4 rounded"
              {...register("isPublished")}
            />
            <span>Published to Storefront</span>
          </label>
          <p className="text-xs text-muted-foreground">
            Visible to customers on the online shop.
          </p>
        </div>

        {/* Delivery Fee */}
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
            <input
              type="checkbox"
              className="border-input text-primary focus:ring-primary h-4 w-4 rounded"
              {...register("chargeDelivery")}
            />
            <span>Charge Delivery Fee</span>
          </label>
          {watch("chargeDelivery") && (
            <Input
              type="number"
              step="0.01"
              min="0"
              placeholder="Fee per unit (ETB)"
              className="h-8 max-w-[180px]"
              {...register("deliveryFee")}
            />
          )}
        </div>
      </div>
    </div>
  );
}
