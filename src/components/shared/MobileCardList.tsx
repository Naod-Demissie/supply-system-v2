import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";

export interface MobileCardListProps<T> {
  data: T[];
  keyExtractor: (item: T) => string;
  renderCard: (item: T) => React.ReactNode;
  className?: string;
  emptyState?: React.ReactNode;
  itemHref?: (item: T) => string;
}

export function MobileCardList<T>({
  data,
  keyExtractor,
  renderCard,
  className,
  emptyState,
  itemHref,
}: MobileCardListProps<T>) {
  const router = useRouter();

  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className={cn("flex flex-col gap-3 sm:hidden", className)}>
      {data.map((item) => (
        <Card
          key={keyExtractor(item)}
          className={cn(
            "overflow-hidden border border-border",
            itemHref && "cursor-pointer"
          )}
          onClick={(event) => {
            if (!itemHref) return;
            const target = event.target;
            if (
              target instanceof Element &&
              target.closest(
                "a, button, input, select, textarea, [role='button'], [role='menuitem']"
              )
            ) {
              return;
            }
            router.push(itemHref(item));
          }}
        >
          <CardContent className="p-4">{renderCard(item)}</CardContent>
        </Card>
      ))}
    </div>
  );
}
