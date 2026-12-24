"use client"

import * as React from "react"
import { cn } from "../lib/utils"
import { LoaderCircleIcon } from "lucide-react"
import { Switch as SwitchPrimitive } from "radix-ui"

// Sizes are --switch-h and --switch-w: a thumb-sized one for fingers, a
// smaller one for a mouse. The thumb grows a little towards the middle while
// it is held down.
const sizes = {
  sm: "[--switch-h:1.375rem] [--switch-w:2.375rem] [--switch-p:3px] md:pointer-fine:[--switch-h:1rem] md:pointer-fine:[--switch-p:2px] md:pointer-fine:[--switch-w:1.75rem]",
  default:
    "[--switch-h:1.75rem] [--switch-w:3rem] [--switch-p:3px] md:pointer-fine:[--switch-h:1.375rem] md:pointer-fine:[--switch-w:2.5rem]",
  lg: "[--switch-h:2rem] [--switch-w:3.5rem] [--switch-p:4px] md:pointer-fine:[--switch-h:1.75rem] md:pointer-fine:[--switch-p:3px] md:pointer-fine:[--switch-w:3rem]",
} as const

function Switch({
  className,
  size = "default",
  pending = false,
  onIcon: OnIcon,
  offIcon: OffIcon,
  onClick,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root> & {
  size?: keyof typeof sizes
  /** The change is being saved: a spinner in the thumb, and no more changes until it is done. */
  pending?: boolean
  /** Icons in the thumb for the two states (a sun and a moon, a lock). */
  onIcon?: React.ComponentType<{ className?: string }>
  offIcon?: React.ComponentType<{ className?: string }>
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      onClick={(event) => {
        // Not `disabled`: that would drop the keyboard focus.
        if (pending) event.preventDefault()
        else onClick?.(event)
      }}
      className={cn(
        "peer group/switch relative inline-flex h-(--switch-h) w-(--switch-w) shrink-0 cursor-pointer items-center rounded-full bg-(--choice-off) p-(--switch-p) transition-colors duration-(--duration-base) outline-none after:absolute after:-inset-x-1 after:-inset-y-2 after:content-[''] hover:bg-(--choice-off-hover) focus-visible:shadow-(--focus-shadow) disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress aria-invalid:shadow-[0_0_0_1px_var(--danger-ink)] aria-invalid:focus-visible:shadow-(--shadow-focus-danger) data-[state=checked]:bg-primary data-[state=checked]:hover:bg-(--brand-bg-hover)",
        sizes[size],
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none grid h-full w-[calc(var(--switch-h)-var(--switch-p)*2)] place-items-center rounded-full bg-primary-foreground text-primary shadow-(--shadow-sm) transition-[translate,width] duration-(--duration-base) ease-(--ease-out) data-[state=checked]:translate-x-[calc(var(--switch-w)-var(--switch-h))]",
          "group-enabled/switch:group-active/switch:w-[calc(var(--switch-h)-var(--switch-p)*2+0.1875rem)] group-enabled/switch:group-active/switch:data-[state=checked]:translate-x-[calc(var(--switch-w)-var(--switch-h)-0.1875rem)]"
        )}
      >
        {pending ? (
          <LoaderCircleIcon className="size-[72%] motion-safe:animate-spin" />
        ) : (
          <>
            {OnIcon ? <OnIcon className="hidden size-[64%] group-data-[state=checked]/switch:block" /> : null}
            {OffIcon ? <OffIcon className="size-[64%] group-data-[state=checked]/switch:hidden" /> : null}
          </>
        )}
      </SwitchPrimitive.Thumb>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
