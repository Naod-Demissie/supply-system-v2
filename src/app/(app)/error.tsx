"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string; code?: string; statusCode?: number };
  reset: () => void;
}) {

  useEffect(() => {
    console.error("Page could not be loaded. See error details for diagnosis.", error);
  }, [error]);

  const isForbidden =
    error.code === "FORBIDDEN" ||
    error.statusCode === 403 ||
    (error.message &&
      (error.message.toLowerCase().includes("forbidden") ||
        error.message.toLowerCase().includes("access denied") ||
        error.message.toLowerCase().includes("not permitted") ||
        error.message.toLowerCase().includes("does not have access")));

  if (isForbidden) {
    return (
      <div className="w-full max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-xs">
        <div className="h-12 w-12 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground tracking-tight">{"Access restricted"}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {"You don't have permission to view this page."}
          </p>
        </div>
        <div className="pt-2">
          <Link href="/dashboard" className="w-full sm:w-auto inline-block">
            <Button variant="outline" size="sm" className="w-full sm:w-auto">
              {"Return to dashboard"}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 mb-4">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>
      <h2 className="text-xl font-bold tracking-tight mb-2">{"We couldn't load this page"}</h2>
      <p className="text-sm text-muted-foreground max-w-sm mb-6">
        {"Please try again. If the problem continues, return to your dashboard or contact support."}
      </p>
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={() => reset()}>
          {"Try again"}
        </Button>
        <Link href="/dashboard">
          <Button variant="outline" size="sm">
            {"Return to dashboard"}
          </Button>
        </Link>
      </div>
    </div>
  );
}
