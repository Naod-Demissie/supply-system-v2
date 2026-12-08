import React from "react";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export interface AccessRestrictedProps {
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}

export function AccessRestricted({
  title = "Access Restricted",
  description = "You do not have permission to view or manage this resource. If you believe this is an error, please contact your system administrator.",
  backHref = "/dashboard",
  backLabel = "Return to Dashboard",
}: AccessRestrictedProps) {
  return (
    <div className="w-full max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-xs">
      <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <div className="pt-2">
        <Link href={backHref} className="w-full sm:w-auto inline-block">
          <Button variant="outline" size="sm" className="w-full sm:w-auto">
            {backLabel}
          </Button>
        </Link>
      </div>
    </div>
  );
}

