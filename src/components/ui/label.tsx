"use client"

import * as React from "react"
import { cn } from "cn"

interface LabelProps extends React.ComponentProps<"label"> {
  required?: boolean;
}

function RequiredMark() {
  return (
    <span aria-hidden="true" className="text-destructive">
      *
    </span>
  );
}

function Label({ className, children, required, ...props }: LabelProps) {
  const text = typeof children === "string" ? children : null;
  const hasTextMarker = text?.trimEnd().endsWith("*") ?? false;
  const labelText = hasTextMarker ? text?.trimEnd().slice(0, -1).trimEnd() : children;

  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {labelText}
      {(required || hasTextMarker) && <RequiredMark />}
    </label>
  )
}

export { Label, RequiredMark }
