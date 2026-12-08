import React from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function PageHeader({
  title,
  description,
  actions,
  className,
  children,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "relative isolate flex flex-col gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-[#C8372D] via-[#8F241D] to-[#1F1A17] px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8",
        className
      )}
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/20" />

      <div className="relative z-10 min-w-0 space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-white text-balance sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-4xl text-sm leading-6 text-white/85 text-pretty sm:text-base">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="relative z-10 flex w-full shrink-0 flex-col items-stretch gap-2 rounded-xl bg-white/90 p-2 text-neutral-900 shadow-sm backdrop-blur-sm [&>*]:w-full sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:[&>*]:w-auto sm:max-w-[60%] [&_a]:w-full sm:[&_a]:w-auto [&_button]:w-full sm:[&_button]:w-auto">
          {actions}
        </div>
      )}
      {children && <div className="relative z-10">{children}</div>}
    </div>
  );
}
