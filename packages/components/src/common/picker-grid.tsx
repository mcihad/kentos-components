import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";

/** One button of a `PickerGrid`. */
export type PickerCell = {
  id: string;
  label: string;
  /** Accessible name ("Kasım 2026" for "Kas"). */
  name: string;
  selected: boolean;
  /** Today's: this month, this year. */
  current: boolean;
  disabled: boolean;
};

/** Months or years as a grid of buttons with one tab stop and arrow keys. */
export function PickerGrid({
  slot,
  label,
  cells,
  start,
  onPick,
  autoFocus = false,
  className,
}: {
  slot: string;
  label: string;
  cells: PickerCell[];
  /** Where the cursor starts. */
  start: number;
  onPick: (index: number) => void;
  /** Focuses the cursor's cell on mount. */
  autoFocus?: boolean;
  className?: string;
}) {
  const [cursor, setCursor] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  // The tab stop: the cursor, else the start, else the first pickable cell.
  const pickable = (i: number) => !!cells[i] && !cells[i].disabled;
  const stop = pickable(cursor) ? cursor : pickable(start) ? start : cells.findIndex((c) => !c.disabled);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on mount.
  useEffect(() => {
    if (autoFocus) ref.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }, []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const cols = getComputedStyle(el).gridTemplateColumns.split(" ").length || 1;
    let next = gridStep(e.key, stop, cells.length, cols);
    if (next === null) return;
    e.preventDefault();
    // Skip unpickable cells in the direction of travel.
    const dir = next < stop ? -1 : 1;
    while (cells[next]?.disabled && next + dir >= 0 && next + dir < cells.length) next += dir;
    if (cells[next]?.disabled) return;
    setCursor(next);
    el.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a grid of buttons.
    <div
      ref={ref}
      role="group"
      aria-label={label}
      data-slot={slot}
      onKeyDown={onKeyDown}
      className={cn("grid gap-1.5 p-1", className)}
    >
      {cells.map((c, i) => (
        <button
          key={c.id}
          type="button"
          tabIndex={i === stop ? 0 : -1}
          disabled={c.disabled}
          aria-label={c.name}
          aria-pressed={c.selected}
          onClick={() => onPick(i)}
          className={cn(
            "h-10 rounded-md text-sm capitalize tabular outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) disabled:pointer-events-none disabled:opacity-40",
            c.current && "font-semibold text-(--text-brand)",
            c.selected && "bg-(--brand-bg) font-semibold text-(--brand-fg) hover:bg-(--brand-bg-hover)",
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Where a key moves the cursor in a grid of `count` cells, `cols` wide; null for other keys. */
function gridStep(key: string, i: number, count: number, cols: number): number | null {
  const to = (n: number) => Math.min(count - 1, Math.max(0, n));
  switch (key) {
    case "ArrowLeft":
      return to(i - 1);
    case "ArrowRight":
      return to(i + 1);
    case "ArrowUp":
      return to(i - cols);
    case "ArrowDown":
      return to(i + cols);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "PageUp":
      return to(i - cols * 3);
    case "PageDown":
      return to(i + cols * 3);
    default:
      return null;
  }
}
