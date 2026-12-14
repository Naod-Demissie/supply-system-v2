export const BRAND = {
  name: "Serkalem Import",
  nameAm: "ድርጅትዎ",
  shortName: "SupplySys",
  tagline: "Wholesale Food & Restaurant Supply Distribution",
  taglineAm: "የምግብ እና የሬስቶራንት አቅርቦት ስርጭት",
  description:
    "Reliable B2B wholesale food distribution for restaurants, hotels, cafes, and catering businesses across Ethiopia.",
  contact: {
    phone: "+251 11 000 0000",
    email: "orders@yourcompany.et",
    address: "Bole Subcity, Addis Ababa, Ethiopia",
    addressAm: "ቦሌ ክፍለ ከተማ፣ አዲስ አበባ፣ ኢትዮጵያ",
  },
  social: {
    telegram: "",
    facebook: "",
    instagram: "",
  },
  colors: {
    primary: "#C8372D",
    secondary: "#2F6B3F",
    accent: "#F2A33A",
    background: "#FAF7F2",
    ink: "#1F1A17",
  },
} as const;

export function getCompanyNameLines(
  companyName?: string | null
): [string, string?] {
  const trimmed = (companyName ?? "").trim();
  if (
    !trimmed ||
    /serkalem/i.test(trimmed) ||
    trimmed === "Supply System" ||
    trimmed === "Supply Distribution"
  ) {
    return ["Serkalem Hailu", "Import and Distributor"];
  }
  const idx = trimmed.toLowerCase().indexOf("import and distributor");
  if (idx > 0) {
    return [trimmed.slice(0, idx).trim(), trimmed.slice(idx).trim()];
  }
  return [trimmed, undefined];
}
