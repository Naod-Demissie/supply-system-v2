export interface ReturnVanStockBatch {
  quantityOnHand: number;
  product: {
    id: string;
    units: Array<{ id: string; factor: number }>;
  };
}

export function buildInventoryReturnItems(
  stockBatches: readonly ReturnVanStockBatch[]
) {
  const products = new Map<
    string,
    { product: ReturnVanStockBatch["product"]; quantity: number }
  >();

  for (const batch of stockBatches) {
    const current = products.get(batch.product.id);
    products.set(batch.product.id, {
      product: current?.product ?? batch.product,
      quantity: (current?.quantity ?? 0) + batch.quantityOnHand,
    });
  }

  return Array.from(products.values()).map(({ product, quantity }) => {
    const baseUnit = product.units.find((unit) => unit.factor === 1);
    if (!baseUnit) {
      throw new Error(`Product ${product.id} is missing its base unit.`);
    }

    return {
      productId: product.id,
      productUnitId: baseUnit.id,
      quantity,
    };
  });
}
