"use client";

import { useCart } from "@/components/storefront/CartProvider";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";

export interface ReorderLineItem {
  productId: string;
  slug: string;
  name: string;
  nameAm?: string | null;
  imageUrl?: string | null;
  productUnitId: string;
  unitName: string;
  unitPrice: string;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFeePerUnit?: string | null;
  quantity: number;
}

export function ReorderButton({ items }: { items: ReorderLineItem[] }) {
  const { addItem, setIsOpen } = useCart();

  const handleReorder = () => {
    let added = 0;
    for (const item of items) {
      addItem(
        {
          productId: item.productId,
          slug: item.slug,
          name: item.name,
          nameAm: item.nameAm,
          imageUrl: item.imageUrl,
          productUnitId: item.productUnitId,
          unitName: item.unitName,
          unitPrice: item.unitPrice,
          vatApplicable: item.vatApplicable,
          chargeDelivery: item.chargeDelivery,
          deliveryFeePerUnit: item.deliveryFeePerUnit,
        },
        item.quantity,
        false
      );
      added++;
    }
    if (added > 0) {
      toast.success(`Added ${added} item(s) to your cart`);
      setIsOpen(true);
    }
  };

  return (
    <Button onClick={handleReorder} variant="default" size="sm">
      <RotateCcw className="mr-1.5 h-4 w-4" />
      Reorder All Items
    </Button>
  );
}
