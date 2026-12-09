"use client";

import { useState } from "react";
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
} from "@/features/products/actions";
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
import { Plus, Edit2, Tag, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

interface Category {
  id: string;
  name: string;
  _count?: { products: number };
}

interface CategoryManagerProps {
  categories: Category[];
}

export function CategoryManager({ categories }: CategoryManagerProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [editingItem, setEditingItem] = useState<Category | null>(null);
  const [itemToDelete, setItemToDelete] = useState<Category | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  function resetDialog() {
    setName("");
    setEditingItem(null);
    setDialogError(null);
    setIsDialogOpen(false);
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setDialogError(null);
    setIsSaving(true);
    try {
      if (editingItem) {
        const res = await updateCategoryAction({ id: editingItem.id, name: trimmed });
        if (res?.data?.success) {
          toast.success("Category updated successfully");
          resetDialog();
          router.refresh();
        } else {
          const err = res?.serverError || "Failed to update category";
          setDialogError(err);
          toast.error(err);
        }
      } else {
        const res = await createCategoryAction({ name: trimmed });
        if (res?.data?.success) {
          toast.success("Category created successfully");
          resetDialog();
          router.refresh();
        } else {
          const err = res?.serverError || "Failed to create category";
          setDialogError(err);
          toast.error(err);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : (editingItem ? "Failed to update category" : "Failed to create category");
      setDialogError(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;

    setIsSaving(true);
    try {
      const res = await deleteCategoryAction({ id: itemToDelete.id });
      if (res?.data?.success) {
        toast.success("Category deleted successfully");
        setItemToDelete(null);
        router.refresh();
      } else {
        toast.error(res?.serverError || "Failed to delete category");
      }
    } catch {
      toast.error("Failed to delete category");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-2.5 h-4 w-4" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={"Search categories..."}
            className="h-9 pl-8"
          />
        </div>
        <Button
          onClick={() => {
            setEditingItem(null);
            setName("");
            setIsDialogOpen(true);
          }}
          size="sm"
          className="gap-2 w-full sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          {"Add Category"}
        </Button>
      </div>

      {/* Create / Edit Dialog Box */}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetDialog();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Category" : "Add Category"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {dialogError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive font-medium"
              >
                {dialogError}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="category-name" required>
                {"Category Name"}
              </Label>
              <Input
                id="category-name"
                placeholder="e.g. Antibiotics, Analgesics, Medical Supplies..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                disabled={isSaving}
                className="w-full"
                required
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="submit"
                size="sm"
                disabled={isSaving || !name.trim()}
              >
                {isSaving ? "Loading..." : "Save"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetDialog}
                disabled={isSaving}
              >
                {"Cancel"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(itemToDelete)}
        onOpenChange={(open) => !open && setItemToDelete(null)}
        title={"Delete Category"}
        description={"Are you sure you want to delete this category? Categories assigned to products cannot be deleted."}
        confirmText={isSaving ? "Loading..." : "Delete"}
        cancelText={"Cancel"}
        variant="destructive"
        isLoading={isSaving}
        onConfirm={handleDelete}
      >
        {itemToDelete && (
          <p className="bg-muted/30 rounded-lg border p-3 text-sm font-medium">
            {itemToDelete.name}
          </p>
        )}
      </ConfirmDialog>

      {/* Grid of Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCategories.map((cat) => (
          <div
            key={cat.id}
            className="bg-card border rounded-lg p-4 flex items-center justify-between shadow-xs hover:border-primary/50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
              <div className="p-2 bg-primary/10 rounded-md text-primary shrink-0">
                <Tag className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1 truncate">
                <div className="font-medium text-sm truncate">{cat.name}</div>
                <div className="text-xs text-muted-foreground">
                  {((cat._count?.products ?? 0) === 1 ? `${cat._count?.products ?? 0} product` : `${cat._count?.products ?? 0} products`)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  setEditingItem(cat);
                  setName(cat.name);
                  setIsDialogOpen(true);
                }}
                title={"Edit Category"}
              >
                <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                onClick={() => setItemToDelete(cat)}
                disabled={isSaving || (cat._count?.products ?? 0) > 0}
                title={"Delete Category"}
                className="hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
