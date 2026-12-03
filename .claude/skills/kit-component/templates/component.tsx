// Template for a kit composite (packages/components/src/common/<name>.tsx).
// Replace Example/example; delete what you do not need.
import type { LucideIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "../lib/utils";

export type ExampleTone = "neutral" | "info" | "warning";

/** One line: what it is and when to use it (copied into the docs). */
export function Example({
  icon: Icon,
  title,
  tone = "neutral",
  value,
  onValueChange,
  clearLabel = "Temizle", // Turkish default, overridable
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  icon?: LucideIcon;
  title: string;
  tone?: ExampleTone;
  value?: string;
  onValueChange?: (value: string) => void;
  clearLabel?: string;
}) {
  return (
    <div
      data-slot="example"
      data-tone={tone}
      className={cn(
        // Phone first: stacked, full width; desktop adds a row.
        "grid gap-3 rounded-lg border bg-card p-(--card-p) md:flex md:items-center",
        tone === "info" && "border-(--status-info-border) bg-(--status-info-bg)",
        tone === "warning" && "border-(--status-warning-border) bg-(--status-warning-bg)",
        className,
      )}
      {...props}
    >
      {Icon ? <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" /> : null}
      <p className="min-w-0 flex-1 font-medium text-sm text-strong">{title}</p>
      {children}
      {value && onValueChange ? (
        <button
          type="button"
          onClick={() => onValueChange("")}
          // Touch size below md, density height from md.
          className="h-[max(var(--control-h-sm),2.25rem)] rounded-md px-(--control-px-sm) text-muted-foreground text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:h-(--control-h-sm)"
        >
          {clearLabel}
        </button>
      ) : null}
    </div>
  );
}
