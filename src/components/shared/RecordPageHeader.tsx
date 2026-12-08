import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

interface RecordPageHeaderProps {
  backHref: string;
  backLabel: string;
  actions?: ReactNode;
  children?: ReactNode;
}

export function RecordPageHeader({
  backHref,
  backLabel,
  actions,
  children,
}: RecordPageHeaderProps) {
  return (
    <div className="bg-card rounded-2xl border border-stone-200/80 p-4 shadow-xs sm:p-5 dark:border-zinc-800">
      <div className="flex flex-col items-stretch justify-between gap-3 border-b border-stone-200/80 pb-3.5 dark:border-zinc-800 sm:flex-row sm:items-center">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground inline-flex min-h-9 items-center gap-2 text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="size-4 shrink-0" />
          <span>{backLabel}</span>
        </Link>
        {actions && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end [&>*]:w-full sm:[&>*]:w-auto [&_a]:w-full sm:[&_a]:w-auto [&_button]:w-full sm:[&_button]:w-auto">
            {actions}
          </div>
        )}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
