"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { startStockCountAction } from "@/features/inventory/actions";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface Category {
  id: string;
  name: string;
}

interface StartCountButtonProps {
  warehouseId: string;
  categories: Category[];
}

export function StartCountButton({ warehouseId, categories }: StartCountButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [showOptions, setShowOptions] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  const handleStart = () => {
    startTransition(async () => {
      try {
        const res = await startStockCountAction({
          warehouseId,
          categoryId: selectedCategory || undefined,
        });

        if (res?.data?.success && res.data.stockCountId) {
          toast.success("Stock count started successfully");
          router.push(`/inventory/counts/${res.data.stockCountId}`);
          router.refresh();
        } else if (res?.serverError) {
          toast.error(res.serverError);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to start stock count");
      }
    });
  };

  if (!showOptions) {
    return (
      <Button onClick={() => setShowOptions(true)} size="sm" className="gap-2 w-full sm:w-auto">
        <Plus className="h-4 w-4" />
        {"Start New Count"}
      </Button>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-card border rounded-lg p-3 sm:p-2 shadow-xs w-full sm:w-auto">
      <div className="flex flex-col gap-1 w-full sm:w-auto">
        <label htmlFor="count-category" className="text-xs font-medium text-muted-foreground sm:hidden">
          {"Count Scope"}
        </label>
        <Select
          value={selectedCategory || "ALL"}
          onValueChange={(val) =>
            setSelectedCategory(val === "ALL" ? "" : (val ?? ""))
          }
        >
          <SelectTrigger
            id="count-category"
            className="h-9 sm:h-8 w-full sm:w-auto min-w-[150px] text-xs"
          >
            <SelectValue placeholder={"All Categories"}>
              {categories.find((c) => c.id === selectedCategory)?.name ||
                "All Categories"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-60">
            <SelectItem value="ALL" className="text-xs">
              {"All Categories"}
            </SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id} className="text-xs">
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:items-center">
        <Button onClick={handleStart} size="sm" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? "Starting..." : "Confirm & Start"}
        </Button>

        <Button
          onClick={() => setShowOptions(false)}
          variant="outline"
          size="sm"
          disabled={isPending}
          className="w-full sm:w-auto"
        >
          {"Cancel"}
        </Button>
      </div>
    </div>
  );
}
