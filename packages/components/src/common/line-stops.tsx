import type { ComponentProps, CSSProperties, ReactNode } from "react";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";

/*
 * What a line passes from its beginning to its end, drawn as the plan of a tram line draws its stops: the measured points of a
 * pipe, the junctions of a road. It stands beside the map that shows the same line, in the same colour, and says what the map
 * has no room for: a number at each stop, and how far it is to the next one.
 *
 *   <LineStops aria-label="Hattın noktaları" color="amber" direction="assumed">
 *     <LineStop title="101" note="ucu boşta" value="1.283,410" next="20,1 m" />
 *     <LineStop title="102" value="1.283,120" next="20,7 m" />
 *     <LineStop title="106" note="KB6 bacasında" value="1.282,070" full />
 *   </LineStops>
 */

/** The stops of a line, from its beginning to its end, one `LineStop` each. */
export function LineStops({
  color,
  direction,
  className,
  style,
  ...props
}: Omit<ComponentProps<"ol">, "color"> & {
  /** Without it the primary colour, as on a `MapView`. */
  color?: TagColor;
  /** The line runs from the first stop to the last: arrows between them, filled where that is `known`, and hollow where it is `assumed`. */
  direction?: "known" | "assumed";
}) {
  return (
    <ol
      data-slot="line-stops"
      data-direction={direction}
      style={{ "--line": color ? `var(--tag-${color})` : "var(--primary)", ...style } as CSSProperties}
      className={cn("group/line flex flex-col", className)}
      {...props}
    />
  );
}

/** One stop: its name, what stands there, and a number at the end of the row; below it what lies before the next one. */
export function LineStop({
  title,
  note,
  value,
  full = false,
  next,
  broken = false,
  action,
  className,
  ...props
}: Omit<ComponentProps<"li">, "title" | "children"> & {
  title: ReactNode;
  /** A few quiet words after the name, such as what stands there. */
  note?: ReactNode;
  /** At the end of the row, such as its height. */
  value?: ReactNode;
  /** Something stands at the stop: a full disc instead of a ring. */
  full?: boolean;
  /** What lies between this stop and the next one, such as the distance. The last stop has none. */
  next?: ReactNode;
  /** Stops are left out before the next one: a broken line, and `next` says how many. */
  broken?: boolean;
  /** A small button that does something with the stop. A mouse sees it in place of the number, on the row under it. */
  action?: ReactNode;
}) {
  return (
    <li
      data-slot="line-stop"
      className={cn("group/stop relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2", className)}
      {...props}
    >
      {/* From the middle of this stop to that of the next one. */}
      <span
        aria-hidden
        className={cn(
          "absolute top-3.5 -bottom-3.5 left-2.5 -translate-x-1/2 border-(--line) border-l-3 forced-color-adjust-none [li:last-child>&]:hidden",
          broken && "border-dashed",
        )}
      />
      <span aria-hidden className="relative grid h-7 place-items-center">
        <span
          className={cn(
            "size-3 rounded-full border-(--line) border-[2.5px] forced-color-adjust-none",
            full ? "bg-(--line)" : "bg-(--surface-card)",
          )}
        />
      </span>
      <span className="flex min-h-7 min-w-0 items-center gap-2 text-sm">
        {/* Where there is little room, the note goes first, then the end of the name, and never the number. */}
        <span className="min-w-0 truncate font-medium text-strong tabular">{title}</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground text-xs">{note}</span>
        {value === undefined && !action ? null : (
          <span className="relative flex shrink-0 items-center gap-1">
            <span
              className={cn(
                "tabular",
                action &&
                  "transition-opacity duration-(--duration-fast) pointer-fine:group-focus-within/stop:opacity-0 pointer-fine:group-hover/stop:opacity-0",
              )}
            >
              {value}
            </span>
            {action ? (
              <span className="pointer-fine:absolute pointer-fine:right-0 pointer-fine:opacity-0 pointer-fine:transition-opacity pointer-fine:duration-(--duration-fast) pointer-fine:group-focus-within/stop:opacity-100 pointer-fine:group-hover/stop:opacity-100">
                {action}
              </span>
            ) : null}
          </span>
        )}
      </span>
      {next === undefined ? null : (
        <>
          <svg
            aria-hidden
            viewBox="0 0 12 12"
            className="relative m-auto hidden size-3 text-(--line) forced-color-adjust-none group-data-direction/line:block"
          >
            <path
              d="M6 11 1.75 1.5 6 3.75l4.25-2.25z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              className="fill-(--surface-card) group-data-[direction=known]/line:fill-current"
            />
          </svg>
          <span className="col-start-2 flex min-h-5 items-center text-muted-foreground text-xs tabular">
            {next}
          </span>
        </>
      )}
    </li>
  );
}
