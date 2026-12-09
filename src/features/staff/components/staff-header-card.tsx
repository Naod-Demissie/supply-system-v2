"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatEnumValue } from "@/lib/format-enum";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Eye,
  Mail,
  Phone,
  Building2,
  Briefcase,
  LoaderCircle,
  Pencil,
  UserX,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/shared/Can";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatEthiopianPhone } from "@/lib/constants/ethiopia";
import { uploadStaffPhotoAction, toggleUserActiveAction } from "@/features/users/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTO_MIME_TYPES,
} from "@/lib/staff/profile-photo";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

interface StaffHeaderCardProps {
  employee: {
    id: string;
    userId: string;
    photoUrl: string | null;
    firstName: string;
    lastName: string;
    phone: string | null;
    email: string | null;
    jobTitle: string;
    hireDate: string;
    isActive: boolean;
    warehouse: { id: string; name: string; code: string } | null;
  };
  canEditPhoto: boolean;
  preference: "ETHIOPIAN" | "GREGORIAN";
}

export function StaffHeaderCard({
  employee,
  canEditPhoto,
}: StaffHeaderCardProps) {
  const router = useRouter();

  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [currentPhotoUrl, setCurrentPhotoUrl] = useState(employee.photoUrl);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [isPendingToggle, setIsPendingToggle] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const fullName = `${employee.firstName} ${employee.lastName}`.trim();
  const initials = getInitials(fullName || "Staff");

  const handleToggleActive = async (newActive: boolean) => {
    setIsPendingToggle(true);
    try {
      const result = await toggleUserActiveAction({
        userId: employee.userId,
        isActive: newActive,
      });

      if (!result?.data?.success) {
        toast.error(result?.serverError || "Failed to update staff member status.");
        return;
      }

      toast.success((newActive ? "Staff member activated successfully." : "Staff member deactivated successfully."));
      setShowDeactivateDialog(false);
      router.refresh();
    } catch {
      toast.error("Failed to update staff member status.");
    } finally {
      setIsPendingToggle(false);
    }
  };

  const handleCopyEmail = async () => {
    if (!employee.email) return;
    try {
      await navigator.clipboard.writeText(employee.email);
      setCopiedEmail(true);
      toast.success("Email copied to clipboard");
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      toast.error("Failed to copy email");
    }
  };

  const handleCopyPhone = async () => {
    if (!employee.phone) return;
    try {
      await navigator.clipboard.writeText(employee.phone);
      setCopiedPhone(true);
      toast.success("Phone number copied to clipboard");
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      toast.error("Failed to copy phone");
    }
  };

  const handlePhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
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

    setIsUploadingPhoto(true);
    let stage: "processing" | "uploading" = "processing";
    try {
      const normalizedFile = await normalizeProfilePhoto(file);
      if (normalizedFile.size > PROFILE_PHOTO_MAX_BYTES) {
        toast.error("The compressed photo must be under 1 MB.");
        return;
      }

      const formData = new FormData();
      formData.set("userId", employee.userId);
      formData.set("file", normalizedFile);
      stage = "uploading";

      const result = await uploadStaffPhotoAction(formData);
      if (!result.success) {
        toast.error(
          result.reason === "invalid"
            ? "Choose a valid JPEG, PNG, or WebP image."
            : result.reason === "tooLarge"
              ? "The compressed photo must be under 1 MB."
              : "Could not update profile photo."
        );
        return;
      }

      const newUrl = `/api/users/${encodeURIComponent(employee.userId)}/photo?v=${Date.now()}`;
      setCurrentPhotoUrl(newUrl);
      router.refresh();
      toast.success("Profile photo updated.");
    } catch {
      toast.error(
        (stage === "processing" ? "Could not process this image." : "Could not update profile photo.")
      );
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  return (
    <div className="relative mb-6 rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 font-sans">
      {/* Top action bar: Back link and Status Badge / Actions */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-5 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-3 w-full sm:w-auto">
          <Link
            href="/staff"
            className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="size-4 shrink-0" />
            <span>{"Back to Staff list"}</span>
          </Link>

          <div className="flex items-center gap-1.5 sm:hidden">
            <span className="text-xs uppercase tracking-wider font-semibold text-stone-400 dark:text-zinc-500">
              {"Status"}:
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
                employee.isActive
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/30 dark:text-emerald-400"
                  : "bg-stone-100 text-stone-600 ring-stone-500/20 dark:bg-zinc-800 dark:text-zinc-400"
              )}
            >
              {employee.isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end [&_a]:w-full sm:[&_a]:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          <div className="hidden sm:flex items-center gap-2 mr-1">
            <span className="text-xs uppercase tracking-wider font-semibold text-stone-400 dark:text-zinc-500">
              {"Status"}:
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
                employee.isActive
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/30 dark:text-emerald-400"
                  : "bg-stone-100 text-stone-600 ring-stone-500/20 dark:bg-zinc-800 dark:text-zinc-400"
              )}
            >
              {employee.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <Can permission="user:update">
            <Link href={`/staff/${employee.id}/edit`}>
              <Button variant="outline" size="sm" className="h-9 sm:h-7 w-full sm:w-auto gap-1.5 px-3 text-xs justify-center font-medium">
                <Pencil className="size-3.5" />
                <span>{"Edit staff member"}</span>
              </Button>
            </Link>
          </Can>
          <Can permission="user:deactivate">
            {employee.isActive ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeactivateDialog(true)}
                disabled={isPendingToggle}
                className="h-9 sm:h-7 w-full sm:w-auto gap-1.5 px-3 text-xs justify-center font-medium text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <UserX className="size-3.5" />
                <span>{"Deactivate"}</span>
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleToggleActive(true)}
                disabled={isPendingToggle}
                className="h-9 sm:h-7 w-full sm:w-auto gap-1.5 px-3 text-xs justify-center font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
              >
                <UserCheck className="size-3.5" />
                <span>{"Activate"}</span>
              </Button>
            )}
          </Can>
        </div>
      </div>

      {/* Main Profile Section below divider */}
      <div className="flex flex-col md:flex-row items-center md:items-start text-center md:text-left gap-6 sm:gap-8">
        {/* Large Circular Profile Image with Eye preview overlay and Camera upload */}
        <div className="relative group shrink-0 mx-auto md:mx-0">
          <div
            onClick={() => {
              if (currentPhotoUrl) {
                setShowPreviewModal(true);
              }
            }}
            className={cn(
              "relative size-28 sm:size-36 lg:size-40 overflow-hidden rounded-full bg-gradient-to-br from-stone-100 to-stone-200 ring-4 ring-stone-100 dark:ring-zinc-800 shadow-sm transition-all duration-200",
              currentPhotoUrl
                ? "cursor-pointer group-hover:ring-stone-300 dark:group-hover:ring-zinc-700"
                : ""
            )}
          >
            {currentPhotoUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentPhotoUrl}
                  alt={fullName}
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Eye className="size-6 text-white drop-shadow-md" />
                </div>
              </>
            ) : (
              <div className="flex size-full flex-col items-center justify-center text-stone-600 dark:text-zinc-300">
                <span className="text-3xl sm:text-4xl font-bold tracking-tight">
                  {initials}
                </span>
                <span className="text-xs uppercase font-semibold tracking-wider text-stone-400 dark:text-zinc-500 mt-1">
                  {"Staff"}
                </span>
              </div>
            )}

            {isUploadingPhoto && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-xs font-semibold">
                <LoaderCircle className="size-4 animate-spin mr-1.5" />
                <span>{"Uploading photo..."}</span>
              </div>
            )}
          </div>

          {/* Edit / Change Photo Trigger Button */}
          {canEditPhoto && (
            <>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={isUploadingPhoto}
                title={"Change photo"}
                className="absolute bottom-0 right-0 flex size-9 sm:size-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-4 ring-white transition-transform hover:scale-110 active:scale-95 dark:ring-zinc-900"
              >
                <Camera className="size-4 sm:size-4.5" />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept={PROFILE_PHOTO_MIME_TYPES.join(",")}
                className="hidden"
                disabled={isUploadingPhoto}
                onChange={handlePhotoUpload}
              />
            </>
          )}
        </div>

        {/* Staff Content without ID */}
        <div className="flex-1 space-y-4 min-w-0 w-full">
          {/* Staff Name (NO ID/Reference badge) */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-zinc-100">
              {fullName}
            </h1>
          </div>

          {/* Key Metadata Badges */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-2.5 pt-0.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-50 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-stone-700 border border-stone-200/70 dark:bg-zinc-800/60 dark:border-zinc-700 dark:text-zinc-300">
              <Building2 className="size-3.5 text-stone-400" />
              <span className="font-semibold">{employee.warehouse?.name ?? "HQ"}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-lg bg-stone-50 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-stone-700 border border-stone-200/70 dark:bg-zinc-800/60 dark:border-zinc-700 dark:text-zinc-300">
              <Briefcase className="size-3.5 text-stone-400" />
              <span className="font-semibold">{formatEnumValue(employee.jobTitle)}</span>
            </span>
          </div>

          {/* Copyable Contact Pills */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3 pt-1 w-full">
            {employee.email && (
              <button
                type="button"
                onClick={handleCopyEmail}
                title={"Click to copy email"}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-50 px-3 sm:px-3.5 py-2 border border-stone-200 hover:bg-stone-100 hover:border-stone-300 transition-colors dark:bg-zinc-800/80 dark:border-zinc-700 dark:hover:bg-zinc-800 text-xs sm:text-sm group max-w-full"
              >
                <Mail className="size-4 shrink-0 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-zinc-200" />
                <span className="font-semibold text-stone-800 dark:text-zinc-200 truncate">
                  {employee.email}
                </span>
                {copiedEmail ? (
                  <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400 ml-1" />
                ) : (
                  <Copy className="size-3.5 shrink-0 text-stone-400 opacity-60 group-hover:opacity-100 ml-1" />
                )}
              </button>
            )}

            {employee.phone && (
              <button
                type="button"
                onClick={handleCopyPhone}
                title={"Click to copy phone"}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-50 px-3 sm:px-3.5 py-2 border border-stone-200 hover:bg-stone-100 hover:border-stone-300 transition-colors dark:bg-zinc-800/80 dark:border-zinc-700 dark:hover:bg-zinc-800 text-xs sm:text-sm group max-w-full"
              >
                <Phone className="size-4 shrink-0 text-stone-400 group-hover:text-stone-700 dark:group-hover:text-zinc-200" />
                <span className="font-semibold text-stone-800 dark:text-zinc-200 truncate">
                  {formatEthiopianPhone(employee.phone)}
                </span>
                {copiedPhone ? (
                  <Check className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400 ml-1" />
                ) : (
                  <Copy className="size-3.5 shrink-0 text-stone-400 opacity-60 group-hover:opacity-100 ml-1" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      <Dialog open={showPreviewModal} onOpenChange={setShowPreviewModal}>
        <DialogContent className="sm:max-w-xl rounded-2xl border border-stone-200 dark:border-zinc-800 p-6 shadow-2xl font-sans">
          <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-stone-100 dark:border-zinc-800">
            <DialogTitle className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              {"Profile Photo Preview"} - {fullName}
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center p-4">
            {currentPhotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentPhotoUrl}
                alt={fullName}
                className="max-h-[65vh] w-auto max-w-full rounded-2xl object-contain shadow-md"
              />
            ) : (
              <p className="text-sm text-stone-500">{"No photo available"}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={showDeactivateDialog}
        onOpenChange={setShowDeactivateDialog}
        title={"Deactivate Staff Member"}
        description={`Are you sure you want to deactivate ${fullName}? They will no longer be able to log in or access the system.`}
        confirmText={"Deactivate"}
        cancelText={"Cancel"}
        variant="destructive"
        isLoading={isPendingToggle}
        onConfirm={async () => {
          await handleToggleActive(false);
        }}
      />
    </div>
  );
}
