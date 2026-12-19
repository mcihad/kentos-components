import type { ComponentProps, ReactNode } from "react";
import { matchRanges } from "../lib/search";
import { cn } from "../lib/utils";

/**
 * A text with the words of a search marked, ignoring capital letters and Turkish characters as the
 * kit's search does. Use it in a cell or a row of a list that a search narrowed.
 */
export function MarkedText({
  text,
  query,
  className,
  ...props
}: { text: string; query: string } & Omit<ComponentProps<"span">, "children">) {
  const ranges = matchRanges(text, query);
  if (ranges.length === 0) {
    return (
      <span data-slot="marked-text" className={className} {...props}>
        {text}
      </span>
    );
  }
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={start} className="rounded-xs bg-(--status-warning-bg) text-(--status-warning-fg)">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return (
    <span data-slot="marked-text" className={cn(className)} {...props}>
      {parts}
    </span>
  );
}
