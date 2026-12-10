"use client";
import { useCallback, useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PdfActionsProps {
  pdfHref: string;
  downloadLabel?: string;
  printLabel?: string;
}

export function PdfActions({
  pdfHref,
  downloadLabel,
  printLabel,
}: PdfActionsProps) {
  const [printing, setPrinting] = useState(false);

  const downloadHref = pdfHref.includes("?")
    ? `${pdfHref}&download=1`
    : `${pdfHref}?download=1`;

  const handlePrint = useCallback(() => {
    setPrinting(true);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.src = pdfHref;

    const cleanup = () => {
      setPrinting(false);
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 60_000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(pdfHref, "_blank", "noopener,noreferrer");
      } finally {
        cleanup();
      }
    };

    iframe.onerror = () => {
      window.open(pdfHref, "_blank", "noopener,noreferrer");
      cleanup();
    };

    document.body.appendChild(iframe);
  }, [pdfHref]);

  return (
    <>
      <a href={downloadHref} download className="w-full sm:w-auto">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-1.5 sm:w-auto"
        >
          <Download className="h-4 w-4" />
          <span>{downloadLabel ?? "Download PDF"}</span>
        </Button>
      </a>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={printing}
        onClick={handlePrint}
        className="w-full gap-1.5 sm:w-auto"
      >
        <Printer className="h-4 w-4" />
        <span>{printLabel ?? "Print"}</span>
      </Button>
    </>
  );
}
