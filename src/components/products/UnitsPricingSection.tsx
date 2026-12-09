"use client";

import { useFormContext, useFieldArray } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import { ProductInput } from "@/features/products/schemas";
import {
  PRODUCT_TYPES_CONFIG,
  UnitPreset,
} from "@/features/products/product-types";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface UnitsPricingSectionProps {
  isEdit: boolean;
  canEditPrice?: boolean;
  onBarcodeChange?: (barcode: string) => void;
}

export function UnitsPricingSection({
  isEdit,
  canEditPrice = true,
}: UnitsPricingSectionProps) {
  const {
    control,
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<ProductInput>();

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "units",
  });

  const config = PRODUCT_TYPES_CONFIG.FOOD;
  const baseUnitName = watch("baseUnitName") || config.defaultBaseUnit;
  const units = watch("units") || [];

  const handleApplyPreset = (preset: UnitPreset) => {
    const existingPrices = units.map((u) => u.defaultPrice || "");
    const newUnits = preset.units.map((u, i) => ({
      name: u.name,
      factor: u.factor,
      barcode: "",
      isBase: u.isBase,
      defaultPrice: existingPrices[i] || (i === 0 ? existingPrices[0] || "" : ""),
    }));
    replace(newUnits);
    setValue("baseUnitName", preset.units[0].name, { shouldDirty: true });
    toast.success(`Applied preset: ${preset.label}`);
  };

  return (
    <div className="bg-card space-y-6 rounded-lg border p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-3">
        <div>
          <h2 className="text-base font-semibold">{"Packaging Units & Retail Pricing"}</h2>
          <p className="text-xs text-muted-foreground">{"Define the base unit (factor 1) and higher packagings (e.g. strip of 10, box of 100)."}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            append({
              name: "",
              factor: 10,
              barcode: "",
              isBase: false,
              defaultPrice: "",
            })
          }
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" />
          {"Add Packaging Unit"}
        </Button>
      </div>

      {/* Preset Chips */}
      {!isEdit && config.presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground font-medium">{"Quick Presets"}:</span>
          {config.presets.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="hover:border-primary hover:bg-primary/5 rounded-full border px-2.5 py-1 font-medium transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Base Unit Name Input */}
      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="baseUnitName">
          {"Base Unit"} <RequiredMark />
        </Label>
        <Input
          id="baseUnitName"
          placeholder="e.g. tablet, piece, bottle"
          {...register("baseUnitName")}
          onChange={(e) => {
            register("baseUnitName").onChange(e);
            setValue("units.0.name", e.target.value);
          }}
        />
        {errors.baseUnitName && (
          <p className="text-destructive text-xs">{errors.baseUnitName.message}</p>
        )}
      </div>

      {errors.units && (
        <p className="text-destructive text-xs">{errors.units.message}</p>
      )}

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground border-b text-left text-xs font-semibold">
              <th className="w-44 px-2 pb-3">{"Unit Name"} <RequiredMark /></th>
              <th className="w-28 px-2 pb-3">{"Factor"} <RequiredMark /></th>
              <th className="w-36 px-2 pb-3">{"Retail Price"} <RequiredMark /></th>
              <th className="w-20 px-2 pb-3 text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {fields.map((field, idx) => {
              const isBaseUnit = idx === 0;

              return (
                <tr key={field.id} className="hover:bg-muted/30">
                  <td className="min-w-[140px] px-2 py-3">
                    <Input
                      placeholder={isBaseUnit ? baseUnitName : "e.g. pack, box"}
                      disabled={isBaseUnit}
                      {...register(`units.${idx}.name`)}
                      className="h-8 w-full min-w-[130px] text-sm"
                    />
                    {isBaseUnit && (
                      <span className="text-primary mt-1 block text-[10px] font-medium">
                        {"Base Unit"}
                      </span>
                    )}
                  </td>

                  <td className="px-2 py-3">
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      disabled={isBaseUnit}
                      {...register(`units.${idx}.factor`, {
                        valueAsNumber: true,
                      })}
                      className={`h-8 w-24 text-sm ${
                        errors.units?.[idx]?.factor ? "border-destructive ring-destructive" : ""
                      }`}
                    />
                  </td>

                  <td className="px-2 py-3">
                    <Input
                      placeholder="0.00"
                      disabled={isEdit && !canEditPrice}
                      {...register(`units.${idx}.defaultPrice`)}
                      className={`h-8 text-right font-mono text-sm ${
                        errors.units?.[idx]?.defaultPrice ? "border-destructive ring-destructive" : ""
                      }`}
                    />
                    {errors.units?.[idx]?.defaultPrice && (
                      <span className="text-destructive mt-0.5 block text-[10px]">
                        {errors.units[idx]?.defaultPrice?.message}
                      </span>
                    )}
                  </td>

                  <td className="px-2 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {!isBaseUnit && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => remove(idx)}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards (360px friendly, zero horizontal overflow) */}
      <div className="md:hidden space-y-3">
        {fields.map((field, idx) => {
          const isBaseUnit = idx === 0;
          return (
            <div
              key={field.id}
              className="rounded-lg border bg-muted/20 p-3 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {isBaseUnit ? "Base Unit" : `${"Unit Name"} #${idx + 1}`}
                </span>
                <div className="flex items-center gap-1">
                  {!isBaseUnit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => remove(idx)}
                      className="text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs">
                    {"Unit Name"} <RequiredMark />
                  </Label>
                  <Input
                    placeholder={isBaseUnit ? baseUnitName : "e.g. pack, box"}
                    disabled={isBaseUnit}
                    {...register(`units.${idx}.name`)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">
                    {"Factor"} <RequiredMark />
                  </Label>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    disabled={isBaseUnit}
                    {...register(`units.${idx}.factor`, {
                      valueAsNumber: true,
                    })}
                    className="h-8 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">
                  {"Retail Price"} <RequiredMark />
                </Label>
                <Input
                  placeholder="0.00"
                  disabled={isEdit && !canEditPrice}
                  {...register(`units.${idx}.defaultPrice`)}
                  className="h-8 font-mono text-sm"
                />
                {errors.units?.[idx]?.defaultPrice && (
                  <span className="text-destructive block text-[10px]">
                    {errors.units[idx]?.defaultPrice?.message}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live unit conversion summary */}
      {units.length > 1 && (
        <div className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
          {units.slice(1).map((u, i) => (
            <span key={i}>
              1 {u.name || `Unit ${i + 2}`} = {u.factor || 1} {baseUnitName}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
