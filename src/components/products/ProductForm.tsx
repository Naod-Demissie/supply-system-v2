"use client";

import { useState, useEffect, useTransition } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  productBaseSchema,
  createProductSchema,
  ProductInput,
} from "@/features/products/schemas";
import {
  createProductAction,
  updateProductAction,
  checkDuplicateProductAction,
} from "@/features/products/actions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { AlertTriangle, Save, ExternalLink } from "lucide-react";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { BasicInfoSection } from "./BasicInfoSection";
import { UnitsPricingSection } from "./UnitsPricingSection";
import { InventoryTaxSection } from "./InventoryTaxSection";
import { MoreDetailsSection } from "./MoreDetailsSection";
import { ProductImagesSection } from "./ProductImagesSection";
import Link from "next/link";

interface OptionItem {
  id: string;
  name: string;
  parent?: { id: string; name: string } | null;
}

interface ProductFormProps {
  initialData?: ProductInput & {
    id?: string;
    updatedAt?: string;
  };
  categories: OptionItem[];
  canEditPrice?: boolean;
}

export function ProductForm({
  initialData,
  categories,
  canEditPrice = true,
}: ProductFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [duplicateWarning, setDuplicateWarning] = useState<{
    text: string;
    productId?: string;
  } | null>(null);

  const isEdit = !!initialData?.id;

  const form = useForm<ProductInput>({
    resolver: zodResolver(productBaseSchema) as never,
    defaultValues: initialData || {
      name: "",
      nameAm: "",
      slug: "",
      brandName: "",
      description: "",
      descriptionAm: "",
      imageUrl: "",
      images: [],
      size: "",
      variant: "",
      manufacturer: "",
      countryOfOrigin: "",
      categoryId: "",
      trackExpiry: true,
      expiryAlertDays: undefined,
      storageCondition: "AMBIENT",
      storageNotes: "",
      vatApplicable: true,
      chargeDelivery: false,
      deliveryFee: "",
      isPublished: false,
      baseUnitName: "Bottle",
      isActive: true,
      units: [
        {
          name: "Bottle",
          factor: 1,
          barcode: "",
          isBase: true,
          defaultPrice: "",
        },
      ],
    },
  });

  const {
    watch,
    setError,
    setFocus,
    handleSubmit,
  } = form;

  const name = watch("name");
  const brandName = watch("brandName");
  const size = watch("size");
  const manufacturer = watch("manufacturer");
  const primaryBarcode = watch("units.0.barcode");

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!name || name.trim().length < 2) {
        setDuplicateWarning(null);
        return;
      }

      try {
        const res = await checkDuplicateProductAction({
          name: name || undefined,
          brandName: brandName || undefined,
          size: size || undefined,
          manufacturer: manufacturer || undefined,
          barcode: primaryBarcode || undefined,
          excludeId: initialData?.id,
        });

        const matches = res?.data?.matches ?? [];
        if (matches.length > 0) {
          const ex = matches[0];
          setDuplicateWarning({
            text: `${"Possible Duplicate Detected"}: "${ex.name}"${ex.brandName ? ` (${ex.brandName})` : ""}.`,
            productId: ex.id,
          });
        } else {
          setDuplicateWarning(null);
        }
      } catch {
        // Silently ignore background lookup errors
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [name, brandName, size, manufacturer, primaryBarcode, initialData?.id]);

  const onSubmit = (data: ProductInput) => {
    const validationResult = createProductSchema.safeParse(data);
    if (!validationResult.success) {
      const firstIssue = validationResult.error.issues[0];
      const firstError = firstIssue?.message;
      if (firstIssue?.path?.[0]) {
        const fieldName = firstIssue.path.join(".") as never;
        setError(fieldName, { message: firstError });
        setFocus(fieldName);
      }
      toast.error(firstError || "Please check the form for errors");
      return;
    }

    startTransition(async () => {
      try {
        if (isEdit && initialData?.id) {
          const res = await updateProductAction({
            ...data,
            id: initialData.id,
            updatedAt: initialData.updatedAt,
          });

          if (res?.data?.success) {
            toast.success("Product updated successfully");
            router.push(`/products/${initialData.id}`);
            router.refresh();
          } else if (res?.serverError) {
            toast.error(res.serverError);
          } else if (res?.validationErrors) {
            toast.error("Validation error: Please check all required fields.");
          }
        } else {
          const res = await createProductAction(data);

          if (res?.data?.success && res.data.product) {
            toast.success("Product created successfully");
            router.push(`/products/${res.data.product.id}`);
            router.refresh();
          } else if (res?.serverError) {
            toast.error(res.serverError);
          } else if (res?.validationErrors) {
            toast.error("Validation error: Please check all required fields.");
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save product");
      }
    });
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pb-20">
        <RecordPageHeader
          backHref={isEdit ? `/products/${initialData?.id}` : "/products"}
          backLabel={isEdit ? "Details" : "Back"}
          actions={
            <Button
              type="submit"
              disabled={isPending}
              className="w-full gap-2 sm:w-auto"
            >
              <Save className="h-4 w-4" />
              {isPending
                ? "Loading..."
                : isEdit
                  ? "Save Changes"
                  : "Add Product"}
            </Button>
          }
        >
          <div>
            <h1 className="text-xl font-bold">
              {isEdit ? `${"Edit Product"}: ${initialData?.name}` : "Add Product"}
            </h1>
          </div>
        </RecordPageHeader>

        {duplicateWarning && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-amber-700 dark:text-amber-400">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="text-sm">
                <div className="font-semibold">{"Possible Duplicate Detected"}</div>
                <div>{duplicateWarning.text}</div>
              </div>
            </div>
            {duplicateWarning.productId && (
              <Link
                href={`/products/${duplicateWarning.productId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline shrink-0"
              >
                {"Open Product"}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}

        <BasicInfoSection categories={categories} />
        <ProductImagesSection />
        <UnitsPricingSection isEdit={isEdit} canEditPrice={canEditPrice} />
        <InventoryTaxSection />
        <MoreDetailsSection />

        <div className="bg-card/90 border-border fixed inset-x-0 bottom-0 z-20 border-t p-3 backdrop-blur-md sm:hidden">
          <Button type="submit" disabled={isPending} className="w-full gap-2">
            <Save className="h-4 w-4" />
            {isPending
              ? "Loading..."
              : isEdit
                ? "Save Changes"
                : "Add Product"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
