export type ProductType = "FOOD" | "BEVERAGE" | "SPICE" | "PACKAGING" | "OTHER";
export type StorageConditionType = "AMBIENT" | "COOL_DRY" | "REFRIGERATED" | "FROZEN";

export interface UnitPreset {
  id: string;
  label: string;
  units: Array<{
    name: string;
    factor: number;
    isBase: boolean;
  }>;
}

export const FOOD_UNIT_PRESETS: UnitPreset[] = [
  {
    id: "bottle-box-carton",
    label: "Bottle → Box (12) → Carton (24)",
    units: [
      { name: "Bottle", factor: 1, isBase: true },
      { name: "Box", factor: 12, isBase: false },
      { name: "Carton", factor: 24, isBase: false },
    ],
  },
  {
    id: "sachet-box",
    label: "Sachet → Box (24)",
    units: [
      { name: "Sachet", factor: 1, isBase: true },
      { name: "Box", factor: 24, isBase: false },
    ],
  },
  {
    id: "piece-pack",
    label: "Piece → Pack (10)",
    units: [
      { name: "Piece", factor: 1, isBase: true },
      { name: "Pack", factor: 10, isBase: false },
    ],
  },
  {
    id: "kg",
    label: "Kilogram (Single Unit)",
    units: [
      { name: "Kg", factor: 1, isBase: true },
    ],
  },
];

export const PRODUCT_TYPES_CONFIG: Record<
  string,
  {
    type: string;
    i18nKey: string;
    label: string;
    defaultBaseUnit: string;
    defaultVatApplicable: boolean;
    defaultTrackExpiry: boolean;
    presets: UnitPreset[];
  }
> = {
  FOOD: {
    type: "FOOD",
    i18nKey: "product",
    label: "Food Product",
    defaultBaseUnit: "Bottle",
    defaultVatApplicable: true,
    defaultTrackExpiry: true,
    presets: FOOD_UNIT_PRESETS,
  },
};

export function getDisplayStrength(
  _name?: string | null,
  strengthOrSize?: string | null
): string | null {
  return strengthOrSize || null;
}

export function buildProductDisplayName(product: {
  name: string;
  brandName?: string | null;
  size?: string | null;
}): string {
  return [product.name, product.size].filter(Boolean).join(" — ");
}

export function parseProductAttributes(
  _typeOrRaw: unknown,
  maybeRaw?: unknown
): Record<string, unknown> {
  const raw = maybeRaw !== undefined ? maybeRaw : _typeOrRaw;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

export const PRODUCT_TYPE_ATTRIBUTES: Record<
  string,
  Array<{ key: string; label: string; labelKey: string; type?: string }>
> = {};

export const STORAGE_CONDITION_LABELS: Record<StorageConditionType, { en: string; am: string }> = {
  AMBIENT: { en: "Ambient", am: "መደበኛ የሙቀት መጠን" },
  COOL_DRY: { en: "Cool & Dry", am: "ቀዝቃዛ እና ደረቅ" },
  REFRIGERATED: { en: "Refrigerated", am: "ማቀዝቀዣ" },
  FROZEN: { en: "Frozen", am: "የቀዘቀዘ" },
};
