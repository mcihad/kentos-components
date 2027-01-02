import * as React from "react"
import { cn } from "../lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-[max(var(--control-h-md),2.5rem)] w-full min-w-0 text-ellipsis px-2.5 py-1 text-base file:inline-flex file:h-7 file:border-0 file:bg-transparent file:font-semibold file:text-foreground file:text-sm md:h-(--control-h-md) md:text-sm",
        "rounded-md border border-(--input-border) bg-(--input-bg) text-foreground transition-[color,box-shadow,border-color] duration-(--duration-fast) outline-none placeholder:text-subtle hover:border-(--input-border-hover) focus-visible:border-(--input-border-focus) focus-visible:shadow-(--focus-shadow-bordered) focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-(--surface-muted) disabled:opacity-70 aria-invalid:border-(--input-border-invalid) aria-invalid:bg-(--input-bg-invalid) aria-invalid:focus-visible:border-destructive aria-invalid:focus-visible:shadow-(--shadow-focus-danger-bordered)",
        // The browser's own colour of an autofilled field cannot be replaced, only covered (styles/tokens.css).
        "autofill:inset-shadow-[0_0_0_100rem_var(--input-bg)] aria-invalid:autofill:inset-shadow-[0_0_0_100rem_var(--input-bg-invalid)]",
        className
      )}
      {...props}
    />
  )
}

export { Input }
