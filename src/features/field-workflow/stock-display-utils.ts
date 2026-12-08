interface ProductReference {
  id: string;
  name: string;
  baseUnitName: string;
}

export function groupItemsByProduct<T extends { productId: string }>(
  items: readonly T[]
) {
  const grouped = new Map<string, { productId: string; items: [T, ...T[]] }>();

  for (const item of items) {
    const group = grouped.get(item.productId);
    if (group) {
      group.items.push(item);
    } else {
      grouped.set(item.productId, {
        productId: item.productId,
        items: [item],
      });
    }
  }

  return Array.from(grouped.values());
}

export function aggregateProductQuantities<
  T extends { product: ProductReference },
>(items: readonly T[], getQuantity: (item: T) => number) {
  const grouped = new Map<
    string,
    { product: T["product"]; quantity: number }
  >();

  for (const item of items) {
    const existing = grouped.get(item.product.id);
    if (existing) {
      existing.quantity += getQuantity(item);
    } else {
      grouped.set(item.product.id, {
        product: item.product,
        quantity: getQuantity(item),
      });
    }
  }

  return Array.from(grouped.values());
}
