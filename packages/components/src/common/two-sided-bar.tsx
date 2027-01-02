import type { ComponentProps, CSSProperties } from "react";
import { clampNumber } from "../lib/range";
import { cn } from "../lib/utils";

/*
 * Two amounts that stand against each other on the two sides of a stem, as in the account of a ledger: what came in
 * and what went out, the debit and the credit. In a column of a table the stems of the rows meet to one line, and with
 * the same `max` in every row the bars can be compared down the whole column.
 *
 *   <TwoSidedBar start={account.debit} end={account.credit} max={largest} />
 */

/** So small an amount still shows that something is there. */
const least = "2px";

/**
 * How far a bar as wide as its half is slid out of it, away from the stem. A transform moves on the GPU, a width does not.
 */
const slid = (amount: number, max: number, towards: -1 | 1) => {
  const hidden = `${Math.round((1 - clampNumber(max > 0 ? amount / max : 0, 0, 1)) * 10_000) / 100}%`;
  const distance = amount > 0 ? `min(${hidden}, 100% - ${least})` : "100%";
  return `translate3d(calc(${towards} * ${distance}), 0, 0)`;
};

/** Two amounts on the two sides of a stem, such as the debit and the credit of an account, each as long as it is large. */
export function TwoSidedBar({
  start,
  end,
  max,
  label,
  startColor = "var(--cat-1)",
  endColor = "var(--cat-4)",
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** The amount at the left of the stem, at least zero. */
  start: number;
  /** The amount at the right of the stem, at least zero. */
  end: number;
  /** The amount that fills one side: the largest one of either side in all rows that people compare. */
  max: number;
  /** What the bar says, "Borç 1.200,00, alacak 800,00". Left out where both amounts stand beside it: then only eyes see it. */
  label?: string;
  /** The colour of each side, that of its series in a chart beside it. */
  startColor?: string;
  endColor?: string;
}) {
  return (
    <div
      data-slot="two-sided-bar"
      role="img"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("relative grid h-2 w-full min-w-16 grid-cols-2", className)}
      {...props}
    >
      <Side color={startColor} at={slid(start, max, 1)} className="rounded-l-full" />
      <Side color={endColor} at={slid(end, max, -1)} className="rounded-r-full" />
      {/* Longer than the bar, so the stems of the rows of a table meet. */}
      <span
        aria-hidden
        data-slot="two-sided-stem"
        className="-translate-x-1/2 -inset-y-(--stem-reach,0.25rem) absolute left-1/2 w-px bg-(--border-strong) forced-colors:bg-[CanvasText]"
      />
    </div>
  );
}

function Side({ color, at, className }: { color: string; at: string; className: string }) {
  return (
    <span className={cn("relative overflow-hidden forced-color-adjust-none", className)}>
      <span
        className={cn(
          "block size-full bg-(--side) transition-transform duration-(--duration-base) ease-(--ease-out) motion-reduce:transition-none",
          className,
        )}
        style={{ transform: at, "--side": color } as CSSProperties}
      />
    </span>
  );
}
