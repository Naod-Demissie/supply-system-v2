import type { Metadata } from "next";
import type { Viewport } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/config/brand";
import "./globals.css";

const ttNormsPro = localFont({
  src: [
    {
      path: "../../public/fonts/TT Norms Pro Light.otf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/TT Norms Pro Regular.otf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/TT Norms Pro Italic.otf",
      weight: "400",
      style: "italic",
    },
    {
      path: "../../public/fonts/TT Norms Pro Medium.otf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/TT Norms Pro Bold.otf",
      weight: "700",
      style: "normal",
    },
    {
      path: "../../public/fonts/TT Norms Pro ExtraBold.otf",
      weight: "800",
      style: "normal",
    },
  ],
  variable: "--font-tt-norms",
  display: "swap",
});

const notoSansEthiopic = localFont({
  src: [
    {
      path: "../../public/fonts/NotoSansEthiopic-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/NotoSansEthiopic-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-ethiopic",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} — ${BRAND.tagline}`,
    template: `%s | ${BRAND.name}`,
  },
  description: BRAND.description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#C8372D",
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="en"
      className={`${ttNormsPro.variable} ${notoSansEthiopic.variable} h-full antialiased`}
    >
      <body className="bg-background text-foreground flex min-h-full flex-col font-sans">
        {children}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  );
}
