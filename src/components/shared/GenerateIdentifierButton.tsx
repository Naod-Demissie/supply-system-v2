"use client";

import { Dices } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generateHumanIdentifier } from "@/lib/human-identifiers";

interface GenerateIdentifierButtonProps {
  kind: "batch" | "supplierInvoice" | "warehouse";
  onGenerate: (identifier: string) => void;
  compact?: boolean;
}

export function GenerateIdentifierButton({
  kind,
  onGenerate,
  compact = false,
}: GenerateIdentifierButtonProps) {

  const handleGenerate = () => {
    try {
      onGenerate(generateHumanIdentifier(kind));
    } catch {
      toast.error("Couldn't generate an ID. Please try again.");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? "icon-sm" : "sm"}
      aria-label={"Generate ID"}
      title={"Generate ID"}
      onClick={handleGenerate}
      className="shrink-0 gap-1.5"
    >
      <Dices className="size-4" />
      {!compact && "Generate ID"}
    </Button>
  );
}
