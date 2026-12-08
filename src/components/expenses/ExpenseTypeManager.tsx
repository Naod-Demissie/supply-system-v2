"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  createExpenseTypeAction,
  deleteExpenseTypeAction,
  updateExpenseTypeAction,
} from "@/features/staff/actions";

type ExpenseType = {
  id: string;
  name: string;
  _count: { expenses: number };
};

export function ExpenseTypeManager({ types }: { types: ExpenseType[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editingType, setEditingType] = useState<ExpenseType | null>(null);
  const [typeToDelete, setTypeToDelete] = useState<ExpenseType | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function resetForm() {
    setName("");
    setEditingType(null);
    setIsFormOpen(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = name.trim();
    if (!normalizedName) return;

    startTransition(async () => {
      const result = editingType
        ? await updateExpenseTypeAction({
            id: editingType.id,
            name: normalizedName,
          })
        : await createExpenseTypeAction({ name: normalizedName });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Type Save Failed");
        return;
      }

      toast.success("Type Saved");
      resetForm();
      router.refresh();
    });
  }

  function deleteType(type: ExpenseType) {
    startTransition(async () => {
      const result = await deleteExpenseTypeAction({ id: type.id });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Type Delete Failed");
        return;
      }

      toast.success("Type Deleted");
      setTypeToDelete(null);
      if (editingType?.id === type.id) resetForm();
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          className="w-full gap-2 sm:w-auto"
          onClick={() => {
            setEditingType(null);
            setName("");
            setIsFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          {"New Expense Type"}
        </Button>
      </div>

      <Dialog
        open={isFormOpen}
        onOpenChange={(open) => {
          setIsFormOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingType ? "Edit Type" : "New Expense Type"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="expense-type-name" required>
                {"Type Name"}
              </Label>
              <Input
                id="expense-type-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                placeholder="e.g. Utilities, Office Supplies"
                required
                disabled={pending}
                autoFocus
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="submit"
                size="sm"
                disabled={pending || !name.trim()}
              >
                {pending ? "Saving Type" : "Save Type"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetForm}
                disabled={pending}
              >
                {"Cancel Type Edit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((type) => (
          <div
            key={type.id}
            className="bg-card flex items-center justify-between gap-3 rounded-lg border p-4 shadow-xs"
          >
            <span className="min-w-0 flex-1 truncate font-medium">
              {type.name}
            </span>
            <div className="flex shrink-0 gap-1">
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={"Edit Type"}
                disabled={pending}
                onClick={() => {
                  setEditingType(type);
                  setName(type.name);
                  setIsFormOpen(true);
                }}
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={"Delete Type"}
                disabled={pending || type._count.expenses > 0}
                onClick={() => setTypeToDelete(type)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(typeToDelete)}
        onOpenChange={(open) => !open && setTypeToDelete(null)}
        title={"Confirm Delete Type Title"}
        description={"Confirm Delete Type Description"}
        confirmText={pending ? "Deleting Type" : "Delete Type"}
        cancelText={"Cancel Type Edit"}
        variant="destructive"
        isLoading={pending}
        onConfirm={() => {
          if (typeToDelete) deleteType(typeToDelete);
        }}
      >
        {typeToDelete && (
          <p className="bg-muted/30 rounded-lg border p-3 text-sm font-medium">
            {typeToDelete.name}
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
