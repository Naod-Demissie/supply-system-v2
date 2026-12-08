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

