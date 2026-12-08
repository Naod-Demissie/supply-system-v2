"use client";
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

  return (
    <>
      <a
        href={pdfHref}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full sm:w-auto"
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-1.5 sm:w-auto"
        >
          <Download className="h-4 w-4" />
          <span>{downloadLabel ?? "Download Pdf"}</span>
        </Button>
      </a>
      <a
        href={pdfHref}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full sm:w-auto"
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-1.5 sm:w-auto"
        >
          <Printer className="h-4 w-4" />
          <span>{printLabel ?? "Print"}</span>
        </Button>
      </a>
    </>
  );
}
