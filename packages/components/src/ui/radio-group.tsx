import * as React from "react"
import { cn } from "../lib/utils"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      // 40px from one to the next under a finger (DESIGN.md M2): --touch-min is 0 for a mouse
      className={cn("grid gap-[max(0.75rem,calc(var(--touch-min)-1.375rem))]", className)}
      {...props}
    />
  )
}

function RadioGroupItem({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "peer group/radio relative size-5.5 shrink-0 cursor-pointer rounded-full border-[1.5px] border-(--choice-off) bg-(--input-bg) transition-colors duration-(--duration-fast) outline-none after:absolute after:-inset-2.5 after:rounded-full after:content-[''] hover:border-(--choice-off-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive md:pointer-fine:size-4.5 md:pointer-fine:after:-inset-1.5 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:hover:border-(--brand-bg-hover) data-[state=checked]:hover:bg-(--brand-bg-hover)",
        className
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator
        forceMount
        data-slot="radio-group-indicator"
        className="pointer-events-none grid size-full place-content-center"
      >
        <span className="size-2 scale-0 rounded-full bg-primary-foreground transition-transform duration-(--duration-base) ease-(--ease-out) group-data-[state=checked]/radio:scale-100 md:pointer-fine:size-1.5" />
      </RadioGroupPrimitive.Indicator>
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
