"use client";

import { useState } from "react";
import Image from "next/image";
import { formatETB, formatNumber } from "@/lib/money";
import { formatEatDateTime } from "@/lib/calendar/date-utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  updateProductPriceAction,
  updateWarehouseProductAction,
  toggleProductActiveAction,
  addProductUnitAction,
} from "@/features/products/actions";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, RequiredMark } from "@/components/ui/label";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Edit,
  History,
  Layers,
  Building2,
  Pencil,
  Plus,
  Package,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { RecordPageHeader } from "@/components/shared/RecordPageHeader";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  StorageConditionType,
} from "@/features/products/product-types";

const productDetailTabBaseClass =
  "relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-2 pb-3 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-stone-900 after:opacity-0 after:transition-opacity hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 dark:after:bg-stone-100 sm:text-sm";
const productDetailTabActiveClass =
  "font-semibold text-stone-900 after:opacity-100 dark:text-zinc-100";
const productDetailTabInactiveClass =
  "text-stone-500 dark:text-zinc-400 dark:hover:text-zinc-200";

interface Unit {
  id: string;
  name: string;
  factor: number;
  barcode: string | null;
  isBase: boolean;
  defaultPrice: unknown;
}

interface WarehouseProduct {
  id: string;
  warehouseId: string;
  reorderLevel: number;
  isListed: boolean;
  warehouse: { id: string; name: string; code: string };
}

interface PriceHistoryItem {
  id: string;
  oldPrice: unknown;
  newPrice: unknown;
  changedAt: Date;
  productUnit?: { id: string; name: string } | null;
  changedBy: { id: string; name: string; email: string };
  warehouse?: { id: string; name: string; code: string } | null;
}

interface ProductDetailViewProps {
  product: {
    id: string;
    name: string;
    brandName: string | null;
    description?: string | null;
    descriptionAm?: string | null;
    size?: string | null;
    variant?: string | null;
    imageUrl?: string | null;
    images?: Array<{ id: string; url: string; sortOrder?: number }>;
    manufacturer: string | null;
    countryOfOrigin: string | null;
    storageCondition?: StorageConditionType | string;
    storageNotes?: string | null;
    vatApplicable: boolean;
    chargeDelivery?: boolean;
    deliveryFee?: unknown;
    isPublished?: boolean;
    trackExpiry?: boolean;
    expiryAlertDays: number | null;
    baseUnitName: string;
    isActive: boolean;
    category?: { id: string; name: string; nameAm?: string | null } | null;
    units: Unit[];
    warehouseProducts: WarehouseProduct[];
  };
  priceHistories: PriceHistoryItem[];
  canEditProduct: boolean;
  canEditPrice: boolean;
  currentWarehouseId?: string;
  warehouses: { id: string; name: string; code: string }[];
  stockSummary?: {
    totalOnHand: number;
    byWarehouse: Array<{
      warehouseId: string;
      warehouseName: string;
      warehouseCode: string;
      quantityOnHand: number;
    }>;
  };
}

export function ProductDetailView({
  product,
  priceHistories,
  canEditProduct,
  canEditPrice,
  warehouses,
  stockSummary,
}: ProductDetailViewProps) {
  const locale = "en" as "en" | "am";
  const calendarPreference = useCalendarPreference();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "units" | "warehouses" | "history"
  >("units");
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [editingPriceUnitId, setEditingPriceUnitId] = useState<string | null>(
    null
  );
  const [newPrice, setNewPrice] = useState<string>("");
  const [isSavingPrice, setIsSavingPrice] = useState(false);

  // Warehouse override state
  const [editingWarehouseId, setEditingWarehouseId] = useState<string | null>(null);
  const [branchPriceInput, setBranchPriceInput] = useState<string>("");
  const [branchReorderInput, setBranchReorderInput] = useState<string | number>("");
  const [branchUnitId, setBranchUnitId] = useState<string>(
    product.units[0]?.id || ""
  );
  const [showStockBreakdown, setShowStockBreakdown] = useState(false);

  // Add Unit Dialog state
  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [newUnitName, setNewUnitName] = useState("");
  const [newUnitFactor, setNewUnitFactor] = useState("10");
  const [newUnitPrice, setNewUnitPrice] = useState("");
  const [isAddingUnit, setIsAddingUnit] = useState(false);
  const productImageUrls = Array.from(
    new Set(
      [product.imageUrl, ...(product.images?.map((image) => image.url) ?? [])]
        .filter((url): url is string => Boolean(url))
    )
  );
  const productDescription =
    locale === "am"
      ? product.descriptionAm || product.description
      : product.description || product.descriptionAm;

  // Add Warehouse Override Dialog state
  const [addOverrideOpen, setAddOverrideOpen] = useState(false);
  const [overrideWarehouseId, setOverrideBranchId] = useState(warehouses[0]?.id || "");
  const [overrideReorder, setOverrideReorder] = useState("0");
  const [overrideUnitId, setOverrideUnitId] = useState(product.units[0]?.id || "");
  const [overridePrice, setOverridePrice] = useState("");

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnitName.trim() || !newUnitPrice.trim()) return;
    setIsAddingUnit(true);
    try {
      const res = await addProductUnitAction({
        productId: product.id,
        unit: {
          name: newUnitName.trim(),
          factor: Number(newUnitFactor) || 1,
          barcode: "",
          isBase: false,
          defaultPrice: newUnitPrice.trim(),
        },
      });
      if (res?.data?.success) {
        toast.success("Packaging unit added");
        setAddUnitOpen(false);
        setNewUnitName("");
        setNewUnitFactor("10");
        setNewUnitPrice("");
        router.refresh();
      } else if (res?.serverError) {
        toast.error(res.serverError);
      }
    } catch {
      toast.error("Failed to add packaging unit");
    } finally {
      setIsAddingUnit(false);
    }
  };

  const handleAddBranchOverrideDialog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideWarehouseId) return;
    setIsSavingPrice(true);
    try {
      if (overridePrice.trim() && overrideUnitId) {
        await updateProductPriceAction({
          productUnitId: overrideUnitId,
          warehouseId: overrideWarehouseId,
          price: overridePrice.trim(),
        });
      }
      await updateWarehouseProductAction({
        productId: product.id,
        warehouseId: overrideWarehouseId,
        reorderLevel: Number(overrideReorder) || 0,
        isListed: true,
      });
      toast.success("Warehouse settings saved successfully");
      setAddOverrideOpen(false);
      setOverridePrice("");
      router.refresh();
    } catch {
      toast.error("Failed to save warehouse override");
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleToggleActive = async () => {
    try {
      const res = await toggleProductActiveAction({ id: product.id });
      if (res?.data?.success) {
        toast.success(
          res.data.isActive
            ? "Product activated successfully"
            : "Product deactivated successfully"
        );
        router.refresh();
      } else if (res?.serverError) {
        toast.error(res.serverError);
      }
    } catch {
      toast.error("Failed to toggle product status");
    }
  };

  const handleSaveDefaultPrice = async (unitId: string) => {
    if (!newPrice.trim()) return;
    setIsSavingPrice(true);
    try {
      const res = await updateProductPriceAction({
        productUnitId: unitId,
        price: newPrice.trim(),
      });
      if (res?.data?.success) {
        toast.success("Default price updated successfully");
        setEditingPriceUnitId(null);
        router.refresh();
      } else if (res?.serverError) {
        toast.error(res.serverError);
      }
    } catch {
      toast.error("Failed to update price");
    } finally {
      setIsSavingPrice(false);
    }
  };

  const handleSaveBranchOverride = async (warehouseId: string) => {
    setIsSavingPrice(true);
    try {
      if (branchPriceInput.trim()) {
        await updateProductPriceAction({
          productUnitId: branchUnitId,
          warehouseId,
          price: branchPriceInput.trim(),
        });
      }

      await updateWarehouseProductAction({
        productId: product.id,
        warehouseId,
        reorderLevel: Number(branchReorderInput) || 0,
        isListed: true,
      });

      toast.success("Warehouse settings saved successfully");
      setEditingWarehouseId(null);
      setBranchPriceInput("");
      router.refresh();
    } catch {
      toast.error("Failed to save warehouse settings");
    } finally {
      setIsSavingPrice(false);
    }
  };

  return (
    <div className="space-y-6">
      <RecordPageHeader
        backHref="/products"
        backLabel={"Product Catalog"}
        actions={
          canEditProduct && (
            <>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  if (product.isActive) {
                    setShowDeactivateDialog(true);
                  } else {
                    handleToggleActive();
                  }
                }}
              >
                {product.isActive ? "Deactivate" : "Activate"}
              </Button>
              <Link
                href={`/products/${product.id}/edit`}
                className={cn(buttonVariants({ size: "sm" }), "w-full gap-2 sm:w-auto")}
              >
                <Edit className="h-4 w-4" />
                {"Edit Product"}
              </Link>
            </>
          )
        }
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-3">
            <div className="relative mx-auto aspect-square w-full max-w-[34rem] overflow-hidden rounded-xl border bg-muted/40">
              {productImageUrls[0] ? (
                <Image
                  src={productImageUrls[0]}
                  alt={product.name}
                  fill
                  unoptimized
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-contain p-4"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <Package className="size-16 opacity-40" aria-hidden="true" />
                </div>
              )}
            </div>
            {productImageUrls.length > 1 && (
              <div className="mx-auto grid w-full max-w-[34rem] grid-cols-4 gap-3">
                {productImageUrls.slice(1).map((url, index) => (
                  <div
                    key={url}
                    className="relative aspect-square overflow-hidden rounded-lg border bg-muted/40"
                  >
                    <Image
                      src={url}
                      alt={`${product.name} ${index + 2}`}
                      fill
                      unoptimized
                      sizes="(max-width: 640px) 25vw, 10vw"
                      className="object-contain p-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-5">
            <div className="space-y-3 border-b pb-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="min-w-0 flex-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {product.name}
                </h1>
                <Badge
                  variant="outline"
                  className={
                    product.isActive
                      ? "border-emerald-600/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                      : "border-border bg-muted text-muted-foreground"
                  }
                >
                  {product.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {product.size && (
                  <span className="font-medium text-foreground">{product.size}</span>
                )}
                {product.brandName && (
                  <p className="text-muted-foreground">
                    {"Brand / Trade Name"}:{" "}
                    <span className="font-semibold text-foreground">
                      {product.brandName}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {"Size / Variant"}
                </dt>
                <dd className="break-words text-sm font-medium">
                  {[product.size, product.variant].filter(Boolean).join(" • ") ||
                    "None"}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {"Categories"}
                </dt>
                <dd className="break-words text-sm font-medium">
                  {(locale === "am" && product.category?.nameAm) ||
                    product.category?.name ||
                    "None"}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {"Manufacturer"}
                </dt>
                <dd className="break-words text-sm font-medium">
                  {product.manufacturer || "None"}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-muted-foreground">
                  {"Country"}
                </dt>
                <dd className="break-words text-sm font-medium">
                  {product.countryOfOrigin?.trim() || "None"}
                </dd>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <dt className="text-xs font-medium text-muted-foreground">
                  {"Tax & Storefront"}
                </dt>
                <dd className="flex flex-wrap gap-2 pt-0.5">
                  <Badge variant={product.vatApplicable ? "secondary" : "outline"}>
                    {product.vatApplicable
                      ? "VAT Applicable"
                      : "VAT Not Applicable"}
                  </Badge>
                  <Badge variant={product.isPublished ? "secondary" : "outline"}>
                    {product.isPublished ? "Published" : "Not Published"}
                  </Badge>
                </dd>
              </div>
            </dl>

            {productDescription && (
              <section className="space-y-2 border-t pt-4">
                <h2 className="text-sm font-semibold">
                  {"Description / Notes"}
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {productDescription}
                </p>
              </section>
            )}
          </div>
        </div>
      </RecordPageHeader>

      {/* Compact Stock Summary Card */}
      {stockSummary && (
        <div className="bg-card rounded-lg border px-5 py-3.5 shadow-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowStockBreakdown((prev) => !prev)}
              className="flex items-center gap-2.5 text-left text-sm hover:opacity-80"
            >
              <Package className="h-4 w-4 text-primary" />
              <span className="text-muted-foreground">{"Stock on Hand"}:</span>
              <span className="font-semibold text-foreground">
                {formatNumber(stockSummary.totalOnHand)} {product.baseUnitName}
              </span>
              {stockSummary.byWarehouse.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  ({stockSummary.byWarehouse.length}{" "}
                  {stockSummary.byWarehouse.length === 1 ? "warehouse" : "warehouses"})
                </span>
              )}
            </button>
            <Link
              href={`/inventory/${product.id}`}
              className={cn(buttonVariants({ variant: "outline", size: "xs" }), "gap-1.5")}
            >
              <span>{"View stock & batches"}</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
          {showStockBreakdown && stockSummary.byWarehouse.length > 0 && (
            <div className="flex flex-wrap gap-3 border-t pt-2 text-xs">
              {stockSummary.byWarehouse.map((b) => (
                <div key={b.warehouseId} className="rounded bg-muted/40 px-2.5 py-1">
                  <span className="font-medium">{b.warehouseName}</span>{" "}
                  <span className="text-muted-foreground font-mono">({b.warehouseCode})</span>:{" "}
                  <span className="font-semibold">
                    {formatNumber(b.quantityOnHand)} {product.baseUnitName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="overflow-x-auto overflow-y-hidden">
        <div className="flex w-full min-w-max gap-3 border-b border-stone-200 px-1 sm:gap-8 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab("units")}
            className={cn(
              productDetailTabBaseClass,
              activeTab === "units"
                ? productDetailTabActiveClass
                : productDetailTabInactiveClass
            )}
          >
            <Layers className="h-4 w-4" />
            <span>{"Packaging Units & Retail Pricing"}</span>
            <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
              {product.units.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("warehouses")}
            className={cn(
              productDetailTabBaseClass,
              activeTab === "warehouses"
                ? productDetailTabActiveClass
                : productDetailTabInactiveClass
            )}
          >
            <Building2 className="h-4 w-4" />
            {"Warehouse Overrides"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={cn(
              productDetailTabBaseClass,
              activeTab === "history"
                ? productDetailTabActiveClass
                : productDetailTabInactiveClass
            )}
          >
            <History className="h-4 w-4" />
            <span>{"Price History"}</span>
            <span className="rounded-full bg-stone-200/70 dark:bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-stone-700 dark:text-zinc-300">
              {priceHistories.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Units Table */}
      {activeTab === "units" && (
        <div className="space-y-3">
          {canEditProduct && (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAddUnitOpen(true)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                {"Add Packaging Unit"}
              </Button>
            </div>
          )}
          <div className="bg-card hidden overflow-x-auto rounded-lg border shadow-xs md:block">
          <table className="w-full min-w-[650px] text-sm">
            <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
              <tr>
                <th className="px-4 py-3 text-left">{"Unit Name"}</th>
                <th className="px-4 py-3 text-left">{"Factor"}</th>
                <th className="px-4 py-3 text-right">{"Default Retail Price"}</th>
                <th className="px-4 py-3 text-right">{"Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {product.units.map((unit) => {
                const isEditingPrice = editingPriceUnitId === unit.id;

                return (
                  <tr key={unit.id} className="hover:bg-muted/20">
                    <td className="flex items-center gap-2 px-4 py-3 font-medium">
                      {unit.name}
                      {unit.isBase && (
                        <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-[10px] font-bold">
                          {"Base Unit"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {unit.isBase ? (
                        <span className="text-muted-foreground">1 (Base)</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-stone-800 dark:text-zinc-200 bg-stone-100 dark:bg-zinc-800 px-2 py-0.5 rounded-full border border-stone-200/80 dark:border-zinc-700/80">
                          <span>1 {unit.name}</span>
                          <span className="text-muted-foreground">=</span>
                          <span>{unit.factor} {product.baseUnitName}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {isEditingPrice ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Input
                            type="text"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            className="h-7 w-24 text-right text-xs"
                            autoFocus
                            disabled={isSavingPrice}
                          />
                          <Button
                            size="icon-xs"
                            onClick={() => handleSaveDefaultPrice(unit.id)}
                            disabled={isSavingPrice}
                          >
                            ✓
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => setEditingPriceUnitId(null)}
                            disabled={isSavingPrice}
                          >
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <span>{formatETB(unit.defaultPrice as string)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEditPrice && !isEditingPrice && canEditPrice && (
                        <TableRowActions>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingPriceUnitId(unit.id);
                              setNewPrice(String(unit.defaultPrice));
                            }}
                          >
                            <Pencil />
                            {"Change Price"}
                          </DropdownMenuItem>
                        </TableRowActions>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <div className="space-y-3 md:hidden">
            {product.units.map((unit) => {
              const isEditingPrice = editingPriceUnitId === unit.id;

              return (
                <div
                  key={unit.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{unit.name}</h3>
                      {unit.isBase && (
                        <span className="bg-primary/10 text-primary rounded px-1.5 py-0.5 text-[10px] font-bold">
                          {"Base Unit"}
                        </span>
                      )}
                    </div>
                    {canEditPrice && !isEditingPrice && (
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingPriceUnitId(unit.id);
                            setNewPrice(String(unit.defaultPrice));
                          }}
                        >
                          <Pencil />
                          {"Change Price"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0 rounded-md bg-muted/30 p-2.5">
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Factor"}
                      </p>
                      <p className="mt-1 break-words text-xs font-medium">
                        {unit.isBase ? (
                          <span className="text-muted-foreground">1 (Base)</span>
                        ) : (
                          <>
                            1 {unit.name} = {unit.factor} {product.baseUnitName}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-md bg-muted/30 p-2.5">
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Default Retail Price"}
                      </p>
                      {isEditingPrice ? (
                        <div className="mt-1 flex items-center gap-1">
                          <Input
                            type="text"
                            value={newPrice}
                            onChange={(e) => setNewPrice(e.target.value)}
                            className="h-8 min-w-0 text-right text-xs"
                            disabled={isSavingPrice}
                          />
                          <Button
                            size="icon-xs"
                            onClick={() => handleSaveDefaultPrice(unit.id)}
                            disabled={isSavingPrice}
                          >
                            ✓
                          </Button>
                          <Button
                            size="icon-xs"
                            variant="ghost"
                            onClick={() => setEditingPriceUnitId(null)}
                            disabled={isSavingPrice}
                          >
                            ✕
                          </Button>
                        </div>
                      ) : (
                        <p className="mt-1 min-w-0 break-words text-sm font-semibold">
                          {formatETB(unit.defaultPrice as string)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Warehouse Overrides */}
      {activeTab === "warehouses" && (
        <div className="space-y-3">
          {(canEditProduct || canEditPrice) && warehouses.length > 0 && (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setAddOverrideOpen(true)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                {"Add Warehouse Override"}
              </Button>
            </div>
          )}
          <div className="bg-card hidden overflow-x-auto rounded-lg border shadow-xs md:block">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
              <tr>
                <th className="px-4 py-3 text-left">{"Warehouse"}</th>
                <th className="px-4 py-3 text-left">
                  {"Reorder Level"} ({product.baseUnitName})
                </th>
                <th className="px-4 py-3 text-left">{"Warehouse Price Override"}</th>
                <th className="px-4 py-3 text-right">{"Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {warehouses.map((b) => {
                const bp = product.warehouseProducts.find(
                  (p) => p.warehouseId === b.id
                );
                const isEditing = editingWarehouseId === b.id;

                return (
                  <tr key={b.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-medium">
                      {b.name}{" "}
                      <span className="text-muted-foreground font-mono text-xs">
                        ({b.code})
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <Input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={branchReorderInput}
                          onChange={(e) =>
                            setBranchReorderInput(e.target.value)
                          }
                          className="h-7 w-24 text-xs"
                        />
                      ) : (
                        <span>
                          {bp?.reorderLevel ?? 0} {product.baseUnitName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <Select
                            value={branchUnitId}
                            onValueChange={(val) => {
                              if (val) setBranchUnitId(val);
                            }}
                          >
                            <SelectTrigger className="h-7 min-w-[90px] text-xs">
                              <SelectValue>
                                {product.units.find((u) => u.id === branchUnitId)?.name}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {product.units.map((u) => (
                                <SelectItem key={u.id} value={u.id} className="text-xs">
                                  {u.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            placeholder={"Warehouse Price Override"}
                            value={branchPriceInput}
                            onChange={(e) =>
                              setBranchPriceInput(e.target.value)
                            }
                            className="h-7 w-28 font-mono text-xs"
                          />
                        </div>
                      ) : (
                        <div className="space-y-1 text-xs">
                          <span className="text-muted-foreground italic">
                            {"Using default prices"}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="xs"
                            onClick={() => handleSaveBranchOverride(b.id)}
                            disabled={isSavingPrice}
                          >
                            {"Save"}
                          </Button>
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setEditingWarehouseId(null)}
                            disabled={isSavingPrice}
                          >
                            {"Cancel"}
                          </Button>
                        </div>
                      ) : (
                        <TableRowActions>
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingWarehouseId(b.id);
                              setBranchReorderInput(bp?.reorderLevel ? String(bp.reorderLevel) : "");
                              setBranchPriceInput("");
                            }}
                          >
                            <Pencil />
                            {"Configure"}
                          </DropdownMenuItem>
                        </TableRowActions>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <div className="space-y-3 md:hidden">
            {warehouses.map((b) => {
              const bp = product.warehouseProducts.find(
                (p) => p.warehouseId === b.id
              );
              const isEditing = editingWarehouseId === b.id;

              return (
                <div
                  key={b.id}
                  className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold">{b.name}</h3>
                      <p className="text-muted-foreground font-mono text-xs">
                        {b.code}
                      </p>
                    </div>
                    {isEditing ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          size="xs"
                          onClick={() => handleSaveBranchOverride(b.id)}
                          disabled={isSavingPrice}
                        >
                          {"Save"}
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setEditingWarehouseId(null)}
                          disabled={isSavingPrice}
                        >
                          {"Cancel"}
                        </Button>
                      </div>
                    ) : (
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingWarehouseId(b.id);
                            setBranchReorderInput(
                              bp?.reorderLevel ? String(bp.reorderLevel) : ""
                            );
                            setBranchPriceInput("");
                          }}
                        >
                          <Pencil />
                          {"Configure"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="rounded-md bg-muted/30 p-2.5">
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Reorder Level"} ({product.baseUnitName})
                      </p>
                      {isEditing ? (
                        <Input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={branchReorderInput}
                          onChange={(e) =>
                            setBranchReorderInput(e.target.value)
                          }
                          className="mt-1 h-8 text-xs"
                        />
                      ) : (
                        <p className="mt-1 text-sm font-medium">
                          {bp?.reorderLevel ?? 0} {product.baseUnitName}
                        </p>
                      )}
                    </div>
                    <div className="rounded-md bg-muted/30 p-2.5">
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Warehouse Price Override"}
                      </p>
                      {isEditing ? (
                        <div className="mt-1 grid grid-cols-2 gap-2">
                          <Select
                            value={branchUnitId}
                            onValueChange={(val) => {
                              if (val) setBranchUnitId(val);
                            }}
                          >
                            <SelectTrigger className="h-8 min-w-0 text-xs">
                              <SelectValue>
                                {product.units.find(
                                  (u) => u.id === branchUnitId
                                )?.name}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent className="max-h-56">
                              {product.units.map((u) => (
                                <SelectItem
                                  key={u.id}
                                  value={u.id}
                                  className="text-xs"
                                >
                                  {u.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Input
                            placeholder={"Warehouse Price Override"}
                            value={branchPriceInput}
                            onChange={(e) =>
                              setBranchPriceInput(e.target.value)
                            }
                            className="h-8 min-w-0 font-mono text-xs"
                          />
                        </div>
                      ) : (
                        <p className="mt-1 text-xs italic text-muted-foreground">
                          {"Using default prices"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Price History Audit Log */}
      {activeTab === "history" && (
        <>
          {priceHistories.length === 0 ? (
            <div className="bg-card rounded-lg border shadow-xs">
              <TableEmptyState />
            </div>
          ) : (
            <>
              <div className="bg-card hidden overflow-x-auto rounded-lg border shadow-xs md:block">
                <table className="w-full min-w-[550px] text-sm">
                  <thead className="bg-muted/40 text-muted-foreground border-b text-xs font-semibold">
                    <tr>
                      <th className="px-4 py-3 text-left">{"Date & Time"}</th>
                      <th className="px-4 py-3 text-left">{"Unit"}</th>
                      <th className="px-4 py-3 text-left">{"Scope"}</th>
                      <th className="px-4 py-3 text-right">{"Old Price"}</th>
                      <th className="px-4 py-3 text-right">{"New Price"}</th>
                      <th className="px-4 py-3 text-left">{"Changed By"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {priceHistories.map((h) => (
                      <tr key={h.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-mono text-xs">
                          {formatEatDateTime(h.changedAt, true, {
                            calendar: calendarPreference,
                            locale,
                          })}
                        </td>
                        <td className="px-4 py-3 font-medium">
                          {h.productUnit?.name || "—"}
                        </td>
                        <td className="px-4 py-3">
                          {h.warehouse ? (
                            <span className="bg-muted rounded px-2 py-0.5 text-xs font-medium">
                              {h.warehouse.name}
                            </span>
                          ) : (
                            <span className="bg-primary/10 text-primary rounded px-2 py-0.5 text-xs font-medium">
                              {"Global Default"}
                            </span>
                          )}
                        </td>
                        <td className="text-muted-foreground px-4 py-3 text-right font-mono">
                          {formatETB(h.oldPrice as string)}
                        </td>
                        <td className="text-foreground px-4 py-3 text-right font-mono font-bold">
                          {formatETB(h.newPrice as string)}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {h.changedBy.name} ({h.changedBy.email})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3 md:hidden">
                {priceHistories.map((h) => (
                  <div
                    key={h.id}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                          {"Date & Time"}
                        </p>
                        <p className="mt-1 font-mono text-xs">
                          {formatEatDateTime(h.changedAt, true, {
                            calendar: calendarPreference,
                            locale,
                          })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                          {"Scope"}
                        </p>
                        <div className="mt-1">
                          {h.warehouse ? (
                            <span className="bg-muted rounded px-2 py-0.5 text-xs font-medium">
                              {h.warehouse.name}
                            </span>
                          ) : (
                            <span className="bg-primary/10 text-primary rounded px-2 py-0.5 text-xs font-medium">
                              {"Global Default"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Unit"}
                      </p>
                      <p className="mt-1 font-semibold">
                        {h.productUnit?.name || "—"}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0 rounded-md bg-muted/30 p-2.5">
                        <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                          {"Old Price"}
                        </p>
                        <p className="text-muted-foreground mt-1 min-w-0 break-words font-mono text-sm">
                          {formatETB(h.oldPrice as string)}
                        </p>
                      </div>
                      <div className="min-w-0 rounded-md bg-muted/30 p-2.5">
                        <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                          {"New Price"}
                        </p>
                        <p className="mt-1 min-w-0 break-words font-mono text-sm font-bold">
                          {formatETB(h.newPrice as string)}
                        </p>
                      </div>
                    </div>
                    <div className="border-t pt-2">
                      <p className="text-muted-foreground text-[10px] font-semibold uppercase">
                        {"Changed By"}
                      </p>
                      <p className="mt-1 break-words text-xs">
                        {h.changedBy.name} ({h.changedBy.email})
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <ConfirmDialog
        open={showDeactivateDialog}
        onOpenChange={setShowDeactivateDialog}
        title={`Deactivate ${product.name}`}
        description={"Are you sure you want to deactivate this product? It will no longer be available for sales or inventory operations until reactivated."}
        confirmText={"Deactivate"}
        cancelText={"Cancel"}
        variant="default"
        isLoading={isDeactivating}
        onConfirm={async () => {
          setIsDeactivating(true);
          try {
            await handleToggleActive();
          } finally {
            setIsDeactivating(false);
            setShowDeactivateDialog(false);
          }
        }}
      />

      {/* Add Packaging Unit Dialog */}
      <Dialog open={addUnitOpen} onOpenChange={setAddUnitOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{"Add Packaging Unit"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddUnit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="add-unit-name">
                  {"Unit Name"} <RequiredMark />
                </Label>
                <Input
                  id="add-unit-name"
                  placeholder="e.g. box, carton"
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="add-unit-factor">
                  {"Factor"} <RequiredMark />
                </Label>
                <Input
                  id="add-unit-factor"
                  type="number"
                  min={1}
                  value={newUnitFactor}
                  onChange={(e) => setNewUnitFactor(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-unit-price">
                {"Retail Price"} <RequiredMark />
              </Label>
              <Input
                id="add-unit-price"
                placeholder="0.00"
                value={newUnitPrice}
                onChange={(e) => setNewUnitPrice(e.target.value)}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddUnitOpen(false)}
                disabled={isAddingUnit}
              >
                {"Cancel"}
              </Button>
              <Button type="submit" disabled={isAddingUnit}>
                {isAddingUnit ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Warehouse Override Dialog */}
      <Dialog open={addOverrideOpen} onOpenChange={setAddOverrideOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{"Add Warehouse Override"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddBranchOverrideDialog} className="space-y-4">
            <div className="space-y-1.5">
              <Label>{"Warehouse"}</Label>
              <Select
                value={overrideWarehouseId}
                onValueChange={(val) => val && setOverrideBranchId(val)}
              >
                <SelectTrigger className="h-9 w-full">
                  <SelectValue>
                    {warehouses.find((b) => b.id === overrideWarehouseId)?.name}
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
            <div className="space-y-1.5">
              <Label htmlFor="override-reorder">
                {"Reorder Level"} ({product.baseUnitName})
              </Label>
              <Input
                id="override-reorder"
                type="number"
                min={0}
                value={overrideReorder}
                onChange={(e) => setOverrideReorder(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>{"Unit"}</Label>
                <Select
                  value={overrideUnitId}
                  onValueChange={(val) => val && setOverrideUnitId(val)}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue>
                      {product.units.find((u) => u.id === overrideUnitId)?.name}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {product.units.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="override-price">{"Warehouse Price Override"}</Label>
                <Input
                  id="override-price"
                  placeholder="0.00"
                  value={overridePrice}
                  onChange={(e) => setOverridePrice(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOverrideOpen(false)}
                disabled={isSavingPrice}
              >
                {"Cancel"}
              </Button>
              <Button type="submit" disabled={isSavingPrice}>
                {isSavingPrice ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
