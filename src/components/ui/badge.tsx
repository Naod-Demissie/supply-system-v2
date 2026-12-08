import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { ENUM_LABELS, formatEnumValue } from "@/lib/format-enum"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300 border-transparent",
        secondary:
          "bg-muted text-muted-foreground border-transparent [a]:hover:bg-muted/80",
        destructive:
          "bg-destructive/10 text-destructive border-transparent focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        outline:
          "border-transparent bg-stone-500/10 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300",
        success:
          "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300 border-transparent",
        warning:
          "bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300 border-transparent",
        info:
          "bg-blue-500/15 text-blue-800 dark:bg-blue-500/25 dark:text-blue-300 border-transparent",
        purple:
          "bg-purple-500/15 text-purple-800 dark:bg-purple-500/25 dark:text-purple-300 border-transparent",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  children,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  const badgeText =
    typeof children === "string" &&
    (children in ENUM_LABELS || /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/.test(children))
      ? formatEnumValue(children)
      : children;

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
        children: badgeText,
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
