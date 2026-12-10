import { Font } from "@react-pdf/renderer";
import path from "node:path";

let fontsRegistered = false;

export function registerEthiopicPdfFonts() {
  if (fontsRegistered) return;

  try {
    const regularPath = path.join(process.cwd(), "public", "fonts", "NotoSansEthiopic-Regular.ttf");
    const boldPath = path.join(process.cwd(), "public", "fonts", "NotoSansEthiopic-Bold.ttf");

    Font.register({
      family: "NotoSansEthiopic",
      fonts: [
        { src: regularPath, fontWeight: "normal" },
        { src: boldPath, fontWeight: "bold" },
      ],
    });

    fontsRegistered = true;
  } catch (err) {
    console.error("Failed to register Ethiopic fonts for PDF:", err);
  }
}

/**
 * Returns a logo URL/data-URL safe for `@react-pdf/renderer` `<Image />`
 * (PNG, JPEG, GIF data URLs or http/https/relative paths), or `undefined`.
 */
export function sanitizePdfLogoUrl(logoDataUrl?: string | null): string | undefined {
  if (!logoDataUrl) return undefined;
  const trimmed = logoDataUrl.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("data:image/")) {
    if (
      trimmed.startsWith("data:image/png") ||
      trimmed.startsWith("data:image/jpeg") ||
      trimmed.startsWith("data:image/jpg") ||
      trimmed.startsWith("data:image/gif")
    ) {
      return trimmed;
    }
    return undefined;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return undefined;
}

export function getPdfCompanyNameLines(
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
