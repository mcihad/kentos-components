import { cn } from "../lib/utils"

/**
 * The shape of what is still on its way. It is a veil in the colour of the text around it, so it shows on whatever it
 * stands on: the page, a card, a muted part, a dark bar.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-current/10", className)}
      {...props}
    />
  )
}

export { Skeleton }
