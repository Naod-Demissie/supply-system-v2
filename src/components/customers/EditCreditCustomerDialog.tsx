"use client";

import React, { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { updateCreditAccountAction } from "@/features/customers/actions";

export interface EditCreditCustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: {
    id: string;
    name: string;
    phone?: string | null;
  };
  onSuccess: () => void;
}

export function EditCreditCustomerDialog({
  open,
  onOpenChange,
  account,
  onSuccess,
}: EditCreditCustomerDialogProps) {

  const [prevAccount, setPrevAccount] = useState(account);
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone || "");
  const [isPending, startTransition] = useTransition();

  if (prevAccount !== account) {
    setPrevAccount(account);
    setName(account.name);
    setPhone(account.phone || "");
  }

  const handleUpdate = () => {
    if (!name.trim()) {
      toast.error("Customer name is required");
      return;
    }

    startTransition(async () => {
      const res = await updateCreditAccountAction({
        id: account.id,
        name: name.trim(),
        phone: phone.trim() || undefined,
      });

      if (!res?.data?.account) {
        toast.error(res?.serverError || "Failed to update customer credit account.");
        return;
      }

      toast.success("Credit account updated successfully.");
      onOpenChange(false);
      onSuccess();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{"Edit Credit Customer"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2 text-xs">
          <div>
            <Label htmlFor="edit-credit-account-name" className="text-xs" required>
              {"Customer Name"}
            </Label>
            <Input
              id="edit-credit-account-name"
              placeholder="e.g. Almaz Bekele"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-9 text-xs"
            />
          </div>
          <div>
            <Label htmlFor="edit-credit-account-phone" className="text-xs">
              {"Phone Number"}
            </Label>
            <PhoneInput
              id="edit-credit-account-phone"
              ariaLabel={"Phone Number"}
              value={phone}
              onChange={setPhone}
              className="mt-1 h-9 text-xs"
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            type="button"
            size="sm"
            onClick={handleUpdate}
            disabled={isPending}
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            {"Cancel"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
