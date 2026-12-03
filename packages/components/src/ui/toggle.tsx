"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../lib/utils"
import { Toggle as TogglePrimitive } from "radix-ui"

const toggleVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-[color,box-shadow] outline-none hover:bg-muted hover:text-muted-foreground focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-input bg-transparent shadow-xs hover:bg-accent hover:text-accent-foreground",
      },
      size: {
        // Density heights like Button, never under a touch target below md.
        default:
          "h-[max(var(--control-h-md),2.5rem)] min-w-[max(var(--control-h-md),2.5rem)] px-2 md:h-(--control-h-md) md:min-w-(--control-h-md)",
        sm: "h-[max(var(--control-h-sm),2.25rem)] min-w-[max(var(--control-h-sm),2.25rem)] px-1.5 md:h-(--control-h-sm) md:min-w-(--control-h-sm)",
        lg: "h-[max(var(--control-h-lg),2.75rem)] min-w-[max(var(--control-h-lg),2.75rem)] px-2.5 md:h-(--control-h-lg) md:min-w-(--control-h-lg)",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
