"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, Eye, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { uploadStaffPhotoAction } from "@/features/users/actions";
import {
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MIME_TYPES,
} from "@/lib/staff/profile-photo";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

const MAX_SOURCE_PHOTO_BYTES = 10_000_000;
const PROFILE_PHOTO_MIME_TYPE_SET = new Set<string>(PROFILE_PHOTO_MIME_TYPES);

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

async function normalizeProfilePhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 30_000_000) {
      throw new Error("Image dimensions are too large.");
    }

    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("Could not compress the image.")),
        "image/webp",
        0.82
      );
    });
    if (compressed.type !== "image/webp") {
      throw new Error("WebP image encoding is unavailable.");
    }

    return new File([compressed], "profile.webp", {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export interface StaffProfilePhotoProps {
  userId?: string | null;
  name: string;
  photoUrl?: string | null;
  canEdit?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  onFileSelect?: (file: File, previewUrl: string) => void;
}

export function StaffProfilePhoto({
  userId,
  name,
  photoUrl = null,
  canEdit = true,
  size = "md",
  className,
  onFileSelect,
}: StaffProfilePhotoProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const currentPhotoUrl = uploadedPhotoUrl ?? photoUrl;

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl]
  );

  const activePhotoSrc = previewUrl ?? currentPhotoUrl;
  const initials = getInitials(name || "Staff");

  const sizeClasses = {
    sm: "size-20 sm:size-24 text-xl",
    md: "size-24 sm:size-28 lg:size-32 text-2xl sm:text-3xl",
    lg: "size-28 sm:size-36 lg:size-40 text-3xl sm:text-4xl",
  }[size];

  const cameraBtnSize = {
    sm: "size-7 bottom-0 right-0",
    md: "size-8 sm:size-9 bottom-0 right-0",
    lg: "size-9 sm:size-10 bottom-1 right-1",
  }[size];

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!PROFILE_PHOTO_MIME_TYPE_SET.has(file.type)) {
      toast.error("Choose a valid JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_SOURCE_PHOTO_BYTES) {
      toast.error("Choose an image smaller than 10 MB.");
      return;
    }

    setIsUploading(true);
    let stage: "processing" | "uploading" = "processing";
    try {
      const normalizedFile = await normalizeProfilePhoto(file);
      if (normalizedFile.size > PROFILE_PHOTO_MAX_BYTES) {
        toast.error("The compressed photo must be under 1 MB.");
        return;
      }

      const localUrl = URL.createObjectURL(normalizedFile);
      setPreviewUrl(localUrl);

      if (onFileSelect) {
        onFileSelect(normalizedFile, localUrl);
      }

      if (userId) {
        stage = "uploading";
        const formData = new FormData();
        formData.set("userId", userId);
        formData.set("file", normalizedFile);

        const result = await uploadStaffPhotoAction(formData);
        if (!result.success) {
          setPreviewUrl(null);
          toast.error(
            result.reason === "invalid"
              ? "Choose a valid JPEG, PNG, or WebP image."
              : result.reason === "tooLarge"
                ? "The compressed photo must be under 1 MB."
                : "Could not update profile photo."
          );
          return;
        }

        const newUrl = `/api/users/${encodeURIComponent(userId)}/photo?v=${Date.now()}`;
        setUploadedPhotoUrl(newUrl);
        setPreviewUrl(null);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("app:profile-updated", {
              detail: { photoUrl: newUrl },
            })
          );
        }
        router.refresh();
        toast.success("Profile photo updated.");
      }
    } catch {
      setPreviewUrl(null);
      toast.error(
        (stage === "processing" ? "Could not process this image." : "Could not update profile photo.")
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className={cn("relative group shrink-0 inline-block", className)}>
      <div
        onClick={() => {
          if (activePhotoSrc) {
            setShowPreviewModal(true);
          }
        }}
        className={cn(
          "relative overflow-hidden rounded-full bg-gradient-to-br from-stone-100 to-stone-200 ring-4 ring-stone-100 dark:ring-zinc-800 shadow-sm transition-all duration-200",
          sizeClasses,
          activePhotoSrc
            ? "cursor-pointer group-hover:ring-stone-300 dark:group-hover:ring-zinc-700"
            : ""
        )}
      >
        {activePhotoSrc ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhotoSrc}
              alt={name || "Profile"}
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Eye className="size-6 text-white" />
            </div>
          </>
        ) : (
          <span className="flex size-full items-center justify-center font-semibold text-stone-500">
            {initials}
          </span>
        )}
      </div>

      {canEdit && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept={PROFILE_PHOTO_MIME_TYPES.join(",")}
            onChange={handleFileChange}
            disabled={isUploading}
            className="sr-only"
            aria-label={"Profile photo"}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            aria-label={"Change photo"}
            className={cn(
              "absolute flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md hover:bg-primary/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              cameraBtnSize
            )}
          >
            {isUploading ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4" />
            )}
          </button>
        </>
      )}

      <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
        <DialogContent className="max-w-md p-4">
          <DialogHeader>
            <DialogTitle className="text-base font-medium">{name || "Profile photo"}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center pt-2">
            {activePhotoSrc && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={activePhotoSrc}
                alt={name || "Profile"}
                className="max-h-[70vh] rounded-lg object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
