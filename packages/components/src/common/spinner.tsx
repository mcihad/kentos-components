import { Loader2Icon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";

/**
 * A spinning indicator for work in progress (rotates with transform, so it
 * stays smooth while the main thread is busy). Give it a label when it is
 * the only sign of the work.
 */
export function Spinner({
  label: ownLabel,
  className,
  ...props
}: ComponentProps<"svg"> & {
  /** Read out by screen readers, "Yükleniyor" by default; null when text beside it says the same. */
  label?: string | null;
}) {
  const say = useKitWords();
  const label = ownLabel === undefined ? say("Yükleniyor") : ownLabel;
  return (
    <Loader2Icon
      role={label ? "status" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      data-slot="spinner"
      className={cn("size-4 shrink-0 animate-spin will-change-transform", className)}
      {...props}
    />
  );
}
