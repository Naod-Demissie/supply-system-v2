"use client";

import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { ProductInput } from "@/features/products/schemas";
import { compressAndUploadFile } from "@/lib/upload-client";
import { Button } from "@/components/ui/button";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export function ProductImagesSection() {
  const { watch, setValue } = useFormContext<ProductInput>();
  const images = watch("images") || [];
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await compressAndUploadFile(file, "products");
        uploaded.push(url);
      }
      const next = [...images, ...uploaded];
      setValue("images", next, { shouldDirty: true });
      if (next[0]) {
        setValue("imageUrl", next[0], { shouldDirty: true });
      }
      toast.success(`Uploaded ${uploaded.length} image(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload image");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleSetCover = (idx: number) => {
    if (idx === 0 || !images[idx]) return;
    const next = [images[idx], ...images.filter((_, i) => i !== idx)];
    setValue("images", next, { shouldDirty: true });
    setValue("imageUrl", next[0], { shouldDirty: true });
  };

  const handleRemove = (idx: number) => {
    const next = images.filter((_, i) => i !== idx);
    setValue("images", next, { shouldDirty: true });
    setValue("imageUrl", next[0] || "", { shouldDirty: true });
  };

  return (
    <div className="bg-card space-y-4 rounded-lg border p-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h2 className="text-base font-semibold">Product Images</h2>
          <p className="text-xs text-muted-foreground">
            First image is used as the storefront cover. Images are compressed automatically.
          </p>
        </div>
        <label className="cursor-pointer">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={handleFileChange}
            disabled={isUploading}
          />
          <span className="inline-flex h-9 items-center gap-2 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ImagePlus className="h-3.5 w-3.5" />
            )}
            {isUploading ? "Uploading..." : "Upload Images"}
          </span>
        </label>
      </div>

      {images.length === 0 ? (
        <TableEmptyState title="No product images uploaded yet." />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {images.map((url, idx) => (
            <div
              key={`${url.slice(0, 32)}-${idx}`}
              className="group relative aspect-square overflow-hidden rounded-lg border bg-muted/30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Product ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              {idx === 0 && (
                <span className="absolute top-1.5 left-1.5 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  Cover
                </span>
              )}
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1 opacity-0 transition group-hover:opacity-100">
                {idx > 0 && (
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="secondary"
                    title="Set as cover"
                    onClick={() => handleSetCover(idx)}
                  >
                    <Star className="h-3 w-3" />
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon-xs"
                  variant="destructive"
                  title="Remove"
                  onClick={() => handleRemove(idx)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
