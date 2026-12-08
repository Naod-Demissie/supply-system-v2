"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Mail, Check } from "lucide-react";
import { resendInviteAction } from "../actions";
import { toast } from "sonner";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

export function ResendInviteButton({
  userId,
  email,
  asMenuItem = false,
}: {
  userId: string;
  email: string;
  asMenuItem?: boolean;
}) {
  const [isPending, setIsPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleResend() {
    setIsPending(true);
    try {
      const res = await resendInviteAction({ userId });
      if (res?.data?.success) {
        setSent(true);
        toast.success(`Invite resent to ${email}`);
        setTimeout(() => setSent(false), 3000);
      } else {
        toast.error(res?.serverError || "Failed to resend invite.");
      }
    } catch {
      toast.error("Failed to resend invite.");
    } finally {
      setIsPending(false);
    }
  }

  const content = sent ? (
    <>
      <Check className="h-3.5 w-3.5 text-emerald-600" />
      <span>Sent!</span>
    </>
  ) : (
    <>
      <Mail className="h-3.5 w-3.5 text-muted-foreground" />
      <span>Resend Invite</span>
    </>
  );

  if (asMenuItem) {
    return (
      <DropdownMenuItem
        disabled={isPending || sent}
        onClick={handleResend}
        title="Resend 48h invitation email"
      >
        {content}
      </DropdownMenuItem>
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={isPending || sent}
      onClick={handleResend}
      title="Resend 48h invitation email"
      className="h-8 gap-1 text-xs"
    >
      {content}
    </Button>
  );
}
