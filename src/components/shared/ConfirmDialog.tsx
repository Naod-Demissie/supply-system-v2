"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Trash2, AlertTriangle, Loader2 } from "lucide-react";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmText?: string;
  confirmLabel?: string;
  cancelText?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  onConfirm: () => Promise<void> | void;
  isLoading?: boolean;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  confirmLabel,
  cancelText,
  cancelLabel,
  variant = "destructive",
  onConfirm,
  isLoading = false,
  children,
}: ConfirmDialogProps) {
  const [internalLoading, setInternalLoading] = useState(false);

  const loading = isLoading || internalLoading;

  const isDestructive =
    variant === "destructive" ||
    title.toLowerCase().includes("delete") ||
    title.toLowerCase().includes("remove");

  const effectiveConfirmText =
    confirmText || confirmLabel || (isDestructive ? "Delete" : "Confirm");
  const effectiveCancelText = cancelText || cancelLabel || "Cancel";

  const handleConfirm = async () => {
    try {
      setInternalLoading(true);
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      console.error(e);
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] rounded-2xl border border-stone-200 dark:border-zinc-800 p-6 shadow-xl">
        <DialogHeader className="space-y-3">
          {isDestructive ? (
            <div className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400">
              <Trash2 className="size-5" />
            </div>
          ) : (
            <div className="flex size-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <AlertTriangle className="size-5" />
            </div>
          )}
          <div>
            <DialogTitle className="text-lg font-semibold tracking-tight text-stone-900 dark:text-zinc-100">
              {title}
            </DialogTitle>
            {description && (
              <DialogDescription className="mt-1.5 text-sm text-stone-500 dark:text-zinc-400 leading-relaxed">
                {description}
              </DialogDescription>
            )}
          </div>
        </DialogHeader>

        {children}

        <DialogFooter className="mt-6 flex flex-row items-center justify-end gap-2.5">
          <Button
            type="button"
            className={
              isDestructive
                ? "bg-red-600 hover:bg-red-700 text-white font-medium shadow-xs border-transparent transition-colors px-4 py-2"
                : "bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2"
            }
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-4 animate-spin" />
                Processing...
              </span>
            ) : (
              effectiveConfirmText
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full border-stone-200 dark:border-zinc-700 px-4 py-2"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {effectiveCancelText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
