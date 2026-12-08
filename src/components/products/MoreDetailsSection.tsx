"use client";

import { useMemo } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Combobox } from "@/components/ui/combobox";
import { ProductInput } from "@/features/products/schemas";

const COMMON_COUNTRIES = [
  "Ethiopia",
  "India",
  "Germany",
  "China",
  "Turkey",
  "United Kingdom",
  "United States",
  "France",
  "Italy",
  "Japan",
  "South Korea",
  "Switzerland",
  "Belgium",
  "Netherlands",
  "Kenya",
  "Egypt",
  "United Arab Emirates",
  "Jordan",
  "Cyprus",
  "Malaysia",
  "Spain",
];

export function MoreDetailsSection() {
  const { register, control, watch, setValue } = useFormContext<ProductInput>();
  const currentCountry = watch("countryOfOrigin");

  const countryOptions = useMemo(() => {
    const list = new Set(COMMON_COUNTRIES);
    if (currentCountry && currentCountry.trim()) {
      list.add(currentCountry.trim());
    }
    return Array.from(list)
      .sort()
      .map((c) => ({ value: c, label: c }));
  }, [currentCountry]);

  return (
    <div className="bg-card rounded-lg border">
      <div className="border-b p-6">
        <div>
          <h2 className="text-base font-semibold">{"More Details"}</h2>
          <p className="text-xs text-muted-foreground">{"More Details Desc"}</p>
        </div>
      </div>

      <div className="p-6 pt-4 space-y-5">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Manufacturer */}
          <div className="space-y-1.5">
            <Label htmlFor="manufacturer">{"Manufacturer"}</Label>
            <Input
              id="manufacturer"
              placeholder="e.g. Unilever, Procter & Gamble"
              {...register("manufacturer")}
            />
          </div>

          {/* Country of Origin (Searchable Combobox) */}
          <div className="space-y-1.5">
            <Label htmlFor="countryOfOrigin">{"Country Of Origin"}</Label>
            <Controller
              control={control}
              name="countryOfOrigin"
              render={({ field }) => (
                <Combobox
                  id="countryOfOrigin"
                  options={countryOptions}
                  value={field.value || ""}
                  onChange={(val) => field.onChange(val)}
                  placeholder={"Select Country"}
                  searchPlaceholder={"Search Countries"}
                  emptyText={"No Results"}
                  clearable
                  onCreate={(query) => {
                    if (query.trim()) {
                      setValue("countryOfOrigin", query.trim(), { shouldDirty: true });
                    }
                  }}
                  createLabel={"Use Custom Country"}
                />
              )}
            />
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label htmlFor="description">{"Description Notes"}</Label>
          <textarea
            id="description"
            rows={6}
            className="border-input bg-background w-full min-h-[140px] rounded-md border px-3 py-2 text-sm"
            placeholder={"Description Placeholder"}
            {...register("description")}
          />
        </div>
      </div>
    </div>
  );
}
