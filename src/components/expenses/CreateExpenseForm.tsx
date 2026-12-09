"use client";

import React, { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/DatePicker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createExpenseAction,
  updateExpenseAction,
} from "@/features/expenses/actions";
import { getAddisAbabaTodayDateOnly } from "@/lib/calendar/date-utils";

type ExpenseTypeOption = { id: string; name: string };

export interface CreateExpenseFormProps {
  warehouseId: string;
  expenseTypes: ExpenseTypeOption[];
  onCancel: () => void;
  onSuccess?: () => void;
  isEdit?: boolean;
  initialData?: {
    id: string;
    expenseTypeId: string;
    amount: string;
    expenseDate: string;
    reference?: string | null;
    note?: string | null;
  };
}

function ExpenseFormFields({
  warehouseId,
  expenseTypes,
  onCancel,
  onSuccess,
  isEdit = false,
  initialData,
}: {
  warehouseId: string;
  expenseTypes: ExpenseTypeOption[];
  onCancel: () => void;
  onSuccess?: () => void;
  isEdit?: boolean;
  initialData?: CreateExpenseFormProps["initialData"];
}) {

  const [expenseTypeId, setExpenseTypeId] = useState(
    initialData?.expenseTypeId ?? expenseTypes[0]?.id ?? ""
  );
  const [amount, setAmount] = useState<string>(initialData?.amount ?? "");
  const [expenseDate, setExpenseDate] = useState<string>(
    initialData?.expenseDate ?? getAddisAbabaTodayDateOnly()
  );
  const [reference, setReference] = useState(initialData?.reference ?? "");
  const [note, setNote] = useState(initialData?.note ?? "");
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      toast.error("Enter a valid amount greater than zero.");
      return;
    }

    startTransition(async () => {
      if (isEdit && initialData?.id) {
        const res = await updateExpenseAction({
          id: initialData.id,
          warehouseId,
          expenseTypeId,
          amount,
          expenseDate,
          reference: reference.trim() || undefined,
          note: note.trim() || undefined,
        });

        if (!res?.data?.success) {
          toast.error(res?.serverError || "Could not update the expense.");
          return;
        }

        toast.success("Expense updated successfully");
        onSuccess?.();
      } else {
        const res = await createExpenseAction({
          warehouseId,
          expenseTypeId,
          amount,
          expenseDate,
          reference: reference.trim() || undefined,
          note: note.trim() || undefined,
        });

        if (!res?.data?.expense) {
          toast.error(res?.serverError || "Could not record the expense.");
          return;
        }

        toast.success("Expense recorded successfully");
        onSuccess?.();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label className="block text-xs" required>
            {"Expense type"}
          </Label>
          <Select
            value={expenseTypeId}
            onValueChange={(val) => val && setExpenseTypeId(val)}
          >
            <SelectTrigger className="h-9 w-full">
              <SelectValue placeholder={"Expense type"}>
                {expenseTypes.find((item) => item.id === expenseTypeId)?.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="min-w-[max(var(--anchor-width,16rem),18rem)]">
              {expenseTypes.map((expenseType) => (
                <SelectItem
                  key={expenseType.id}
                  value={expenseType.id}
                  className="text-xs"
                >
                  {expenseType.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="block text-xs" required>
            {"Amount"}
          </Label>
          <Input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="h-9 w-full font-mono"
            required
            autoFocus
          />
        </div>

        <div className="space-y-1">
          <Label
            htmlFor="expense-date"
            className="block truncate text-xs"
            title={"Expense date"}
            required
          >
            {"Expense date"}
          </Label>
          <DatePicker
            id="expense-date"
            value={expenseDate}
            onChange={setExpenseDate}
            required
            triggerClassName="h-9"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label className="text-xs">{"Reference"}</Label>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="h-9 font-mono"
            maxLength={80}
            placeholder="e.g. Receipt #, invoice number, bank ref"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label className="text-xs">{"Description"}</Label>
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="h-9"
            placeholder="e.g. Monthly rent, utility payment, supplies"
          />
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="bg-primary text-primary-foreground w-full font-medium sm:w-auto"
        >
          {isPending ? "Saving..." : "Save"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          disabled={isPending}
          className="w-full sm:w-auto"
        >
          {"Cancel"}
        </Button>
      </div>
    </form>
  );
}

export function CreateExpenseForm({
  warehouseId,
  expenseTypes,
  onCancel,
  onSuccess,
  isEdit = false,
  initialData,
}: CreateExpenseFormProps) {
  return (
    <ExpenseFormFields
      key={`${warehouseId}-${initialData?.id ?? "new"}`}
      warehouseId={warehouseId}
      expenseTypes={expenseTypes}
      onCancel={onCancel}
      onSuccess={onSuccess}
      isEdit={isEdit}
      initialData={initialData}
    />
  );
}
