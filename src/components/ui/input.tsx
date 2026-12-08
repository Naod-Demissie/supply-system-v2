import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "cn"

function Input({ className, type, onFocus, onClick, disabled, ...props }: React.ComponentProps<"input">) {
  const isZeroLike = (val: unknown) =>
    val === "0" || val === "0.00" || val === "0.0" || val === "0.0000" || val === 0;

  const isNumericField =
    type === "number" ||
    props.inputMode === "decimal" ||
    props.inputMode === "numeric";

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (disabled) return;
    const target = e.currentTarget;
    if (isZeroLike(target.value) || isNumericField) {
      setTimeout(() => {
        if (target === document.activeElement) {
          target.select();
        }
      }, 0);
    }
    onFocus?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLInputElement>) => {
    if (disabled) return;
    const target = e.currentTarget;
    if (isZeroLike(target.value) || isNumericField) {
      target.select();
    }
    onClick?.(e);
  };

  return (
    <InputPrimitive
      type={type}
      disabled={disabled}
      data-slot="input"
      onFocus={handleFocus}
      onClick={handleClick}
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-border bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus:placeholder:text-transparent focus-visible:placeholder:text-transparent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:select-none disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        type === "search" && "border-input bg-card shadow-2xs max-sm:h-11 max-sm:min-h-11 max-sm:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
