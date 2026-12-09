"use client";

import React, { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { warehouseSchema, WarehouseInput } from "../schemas";
import { createWarehouseAction, updateWarehouseAction } from "../actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ETHIOPIAN_REGIONS } from "@/lib/constants/ethiopia";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { GenerateIdentifierButton } from "@/components/shared/GenerateIdentifierButton";

export interface WarehouseFormProps {
  initialData?: WarehouseInput & { id: string };
  isEdit?: boolean;
}

export function WarehouseForm({ initialData, isEdit = false }: WarehouseFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<WarehouseInput>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: initialData || {
      name: "",
      code: "",
      phone: "",
      email: "",
      licenseNo: "",
      region: "addis_ababa",
      zone: "",
      woreda: "",
      kebele: "",
      streetAddress: "",
      isActive: true,
    },
  });

  const selectedRegion = useWatch({ control, name: "region" });
  const isActive = useWatch({ control, name: "isActive" });

  async function onSubmit(data: WarehouseInput) {
    setIsSubmitting(true);
    try {
      if (isEdit && initialData) {
        const res = await updateWarehouseAction({
          ...data,
          id: initialData.id,
        });
        if (res?.data?.success) {
          toast.success("Warehouse updated successfully.");
          router.push("/settings?tab=warehouses");
          router.refresh();
        } else {
          const errMsg = res?.serverError || "Failed to save warehouse.";
          if (errMsg.toLowerCase().includes("code")) {
            setError("code", { message: errMsg });
          }
          toast.error(errMsg);
        }
      } else {
        const res = await createWarehouseAction(data);
        if (res?.data?.success) {
          toast.success("Warehouse created successfully.");
          router.push("/settings?tab=warehouses");
          router.refresh();
        } else {
          const errMsg = res?.serverError || "Failed to save warehouse.";
          if (errMsg.toLowerCase().includes("code")) {
            setError("code", { message: errMsg });
          }
          toast.error(errMsg);
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card className="w-full border-border">
      <CardHeader>
        <CardTitle>{isEdit ? "Edit Warehouse" : "New Warehouse"}</CardTitle>
        <CardDescription>
          {isEdit
            ? "Manage your distribution warehouses and storage locations."
            : "Manage your distribution warehouses and storage locations."}
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">{"Warehouse Name"} *</Label>
              <Input
                id="name"
                placeholder="e.g. Bole Medhanialem Warehouse"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="code" required>{"Warehouse Code"} (e.g. BR01)</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="code"
                  placeholder="BR01"
                  className="min-w-0 flex-1 font-mono uppercase"
                  {...register("code")}
                />
                <GenerateIdentifierButton
                  kind="warehouse"
                  onGenerate={(identifier) =>
                    setValue("code", identifier, { shouldValidate: true, shouldDirty: true })
                  }
                />
              </div>
              {errors.code && (
                <p className="text-xs text-destructive">{errors.code.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="phone">{"Phone"}</Label>
              <Controller
                control={control}
                name="phone"
                render={({ field }) => (
                  <PhoneInput
                    id="phone"
                    ariaLabel={"Phone"}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    inputRef={field.ref}
                    disabled={isSubmitting}
                    invalid={Boolean(errors.phone)}
                  />
                )}
              />
              {errors.phone && (
                <p className="text-xs text-destructive">{errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">{"Email"}</Label>
              <Input
                id="email"
                type="email"
                placeholder="warehouse@supply.et"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="licenseNo">{"Warehouse / Trade License No."}</Label>
              <Input
                id="licenseNo"
                placeholder="e.g. AA/WH/2026/041"
                {...register("licenseNo")}
              />
              {errors.licenseNo && (
                <p className="text-xs text-destructive">{errors.licenseNo.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="region">{"Region / City"} *</Label>
            {(() => {
              const matchedRegion = ETHIOPIAN_REGIONS.find(
                (r) => r.id === selectedRegion || r.nameEn.toLowerCase() === selectedRegion?.toLowerCase()
              );
              return (
                <Select
                  value={matchedRegion ? matchedRegion.id : selectedRegion}
                  onValueChange={(val) => {
                    if (val) {
                      const regionObj = ETHIOPIAN_REGIONS.find((r) => r.id === val);
                      setValue("region", regionObj ? regionObj.id : val, { shouldValidate: true });
                    }
                  }}
                >
                  <SelectTrigger id="region">
                    <SelectValue placeholder="Select Ethiopian Region" />
                  </SelectTrigger>
                  <SelectContent className="min-w-[max(var(--anchor-width,16rem),20rem)] max-w-[calc(100vw-2rem)]">
                    {ETHIOPIAN_REGIONS.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        <span className="break-words">
                          {r.nameEn}
                          {r.isCity ? " (City)" : ""}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              );
            })()}
            {errors.region && (
              <p className="text-xs text-destructive">{errors.region.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="zone">Zone / Sub-city</Label>
              <Input id="zone" placeholder="e.g. Bole" {...register("zone")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="woreda">Woreda</Label>
              <Input id="woreda" placeholder="e.g. 03" {...register("woreda")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kebele">Kebele</Label>
              <Input id="kebele" placeholder="e.g. 05" {...register("kebele")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="streetAddress">Street Address / House No.</Label>
            <Input
              id="streetAddress"
              placeholder="e.g. Near Medhanialem Mall, House 412"
              {...register("streetAddress")}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3 shadow-xs">
            <div className="space-y-0.5">
              <Label htmlFor="isActive" className="text-sm font-medium">
                {"Active"}
              </Label>
              <p className="text-xs text-muted-foreground">
                Inactive warehouses cannot conduct sales or receive shipments.
              </p>
            </div>
            <Switch
              id="isActive"
              checked={isActive}
              onCheckedChange={(checked) => setValue("isActive", checked)}
            />
          </div>
        </CardContent>

        <CardFooter className="flex justify-end gap-3 border-t p-4">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : isEdit ? "Save Warehouse" : "Create Warehouse"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/settings?tab=warehouses")}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
