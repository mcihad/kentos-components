import * as React from "react"
import { cn } from "../lib/utils"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

const sizes = {
  sm: "[--check:1.25rem] md:pointer-fine:[--check:1rem]",
  default: "[--check:1.375rem] md:pointer-fine:[--check:1.125rem]",
  lg: "[--check:1.625rem] md:pointer-fine:[--check:1.375rem]",
} as const

// The tick and the dash are drawn, not swapped: a line as long as 1 that
// slides into view.
const stroke =
  "opacity-0 transition-[stroke-dashoffset,opacity] duration-(--duration-base) ease-(--ease-out) [stroke-dasharray:1] [stroke-dashoffset:1]"

function Checkbox({
  className,
  size = "default",
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  size?: keyof typeof sizes
}) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      data-size={size}
      className={cn(
        "peer group/check relative size-(--check) shrink-0 cursor-pointer rounded-sm border-[1.5px] border-(--choice-off) bg-(--input-bg) text-primary-foreground transition-colors duration-(--duration-fast) outline-none after:absolute after:-inset-2.5 after:content-[''] hover:border-(--choice-off-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:pointer-fine:after:-inset-1.5 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:hover:border-(--brand-bg-hover) data-[state=checked]:hover:bg-(--brand-bg-hover) data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary",
        sizes[size],
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        forceMount
        data-slot="checkbox-indicator"
        className="pointer-events-none grid size-full place-content-center"
      >
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[calc(var(--check)*0.78)]"
        >
          <path
            d="M3 8.6 6.4 12 13 4.6"
            pathLength={1}
            className={cn(
              stroke,
              "group-data-[state=checked]/check:opacity-100 group-data-[state=checked]/check:[stroke-dashoffset:0]"
            )}
          />
          <path
            d="M3.5 8h9"
            pathLength={1}
            className={cn(
              stroke,
              "group-data-[state=indeterminate]/check:opacity-100 group-data-[state=indeterminate]/check:[stroke-dashoffset:0]"
            )}
          />
        </svg>
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
