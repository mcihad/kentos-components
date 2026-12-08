import type * as React from "react";
import { cn } from "../lib/utils";

export type Stat = { label: string; value: React.ReactNode; note?: React.ReactNode };

/**
 * Columns by count, so that no row ends in a hole: a strip of cards with a gap at the end reads as
 * a card that failed to load. Phones hold two to a row, and an odd last card takes the whole row.
 */
function columns(n: number): string {
  if (n <= 1) return "grid-cols-1";
  if (n === 2) return "grid-cols-2";
  if (n === 3) return "grid-cols-2 sm:grid-cols-3 max-sm:[&>:last-child]:col-span-2";
  // Two by two until four fit side by side; three on a tablet would strand the fourth.
  if (n === 4) return "grid-cols-2 lg:grid-cols-4";
  // Three and two on a tablet, the second row's last card spanning what the first row's two fill.
  if (n === 5)
    return "grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 max-xl:[&>:last-child]:col-span-2 xl:[&>:last-child]:col-span-1";
  if (n === 6) return "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6";
  return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
}

/** Headline numbers, each on its own card (the design system's StatCard). */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <dl className={cn("grid gap-3", columns(stats.length), className)}>
      {stats.map((s) => (
        <div key={s.label} className="card flex min-w-0 flex-col px-4 py-3.5 sm:p-(--card-p)">
          <dt className="font-medium text-muted-foreground text-sm">{s.label}</dt>
          <dd className="mt-2 break-words font-semibold text-2xl text-strong leading-none tracking-(--tracking-tight) tabular lg:text-3xl">
            {s.value}
          </dd>
          {s.note ? <dd className="mt-2 text-muted-foreground text-sm">{s.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}
