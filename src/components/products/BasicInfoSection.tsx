"use client";

import { useState, useMemo } from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label, RequiredMark } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Combobox, ComboboxOption } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductInput } from "@/features/products/schemas";
import { createCategoryAction } from "@/features/products/actions";
import { toast } from "sonner";

export interface CatalogOptionItem {
  id: string;
  name: string;
  parent?: { id: string; name: string } | null;
}

interface BasicInfoSectionProps {
  categories: CatalogOptionItem[];
}

export function BasicInfoSection({ categories }: BasicInfoSectionProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext<ProductInput>();

  const [localCategories, setLocalCategories] = useState<CatalogOptionItem[]>(categories);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddName, setQuickAddName] = useState("");
  const [isCreatingOption, setIsCreatingOption] = useState(false);

  const categoryOptions: ComboboxOption[] = useMemo(
    () =>
      localCategories.map((c) => ({
        value: c.id,
        label: c.name,
        group: c.parent?.name || undefined,
      })),
    [localCategories]
  );

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickAddName.trim();
    if (trimmed.length < 2) return;

    setIsCreatingOption(true);
    try {
      const res = await createCategoryAction({ name: trimmed, sortOrder: 0, isActive: true });
      if (res?.data?.success && res.data.category) {
        const created = res.data.category;
        setLocalCategories((prev) => [...prev, { id: created.id, name: created.name }]);
        setValue("categoryId", created.id, { shouldDirty: true });
        toast.success("Category created successfully");
        setQuickAddOpen(false);
        setQuickAddName("");
      } else {
        toast.error(res?.serverError || "Failed to create category");
      }
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsCreatingOption(false);
    }
  };

  return (
    <div className="bg-card space-y-5 rounded-lg border p-6">
      <div className="border-b pb-3">
        <h2 className="text-base font-semibold">{"Basic Information"}</h2>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="name">
            {"Product Name"} <RequiredMark />
          </Label>
          <Input id="name" placeholder="e.g. Tomato Ketchup" {...register("name")} />
          {errors.name && (
            <p className="text-destructive text-xs">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="nameAm">Product Name (Amharic)</Label>
          <Input id="nameAm" placeholder="ለምሳሌ፡ የቲማቲም ኬትቻፕ" {...register("nameAm")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="brandName">{"Brand / Trade Name"}</Label>
          <Input id="brandName" placeholder="e.g. Heinz, Hayat" {...register("brandName")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="size">{"Size / Pack Weight"}</Label>
          <Input id="size" placeholder="e.g. 500 ml, 5 L, 1 kg" {...register("size")} />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="categoryId">{"Category"}</Label>
            <Button
              type="button"
              variant="link"
              size="xs"
              className="h-auto p-0 text-xs"
              onClick={() => setQuickAddOpen(true)}
            >
              + {"Add Category"}
            </Button>
          </div>
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <Combobox
                options={categoryOptions}
                value={field.value || ""}
                onChange={field.onChange}
                placeholder={"Select category..."}
              />
            )}
          />
        </div>
      </div>

      <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{"Add Category"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleQuickCreate} className="space-y-4">
            <Input
              value={quickAddName}
              onChange={(e) => setQuickAddName(e.target.value)}
              placeholder={"Category Name"}
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setQuickAddOpen(false)}>
                {"Cancel"}
              </Button>
              <Button type="submit" disabled={isCreatingOption}>
                {"Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
