import type { ComponentProps } from "react";
import type { MapMark, MapShape } from "../lib/map-shapes";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";

/*
 * What something looks like on a MapView, for the words that speak of it: the
 * names of its layers, and a text beside it, such as "at the red triangles" or
 * "the pale lines". Drawn as the map draws it, in the same colour.
 *
 *   <MapSign mark="triangle" color="red" /> Bu uçlar bağlı çizilmemiş.
 *   <MapSign mark="line" look="pale" /> Akış yönü doğrulanmadı.
 */

/** The mark of a layer or a shape of a `MapView` beside the words about it. Those words say everything: it is hidden from screen readers. */
export function MapSign({
  mark = "dot",
  color,
  look,
  muted = false,
  className,
  style,
  ...props
}: Omit<ComponentProps<"svg">, "color"> & {
  mark?: MapMark;
  /** Without it the colour of the map itself, as in `shapes`. */
  color?: TagColor;
  look?: MapShape["look"];
  /** Quiet and hollow, such as for a layer that is switched off. */
  muted?: boolean;
}) {
  const line = mark === "line";
  const bowtie = mark === "bowtie";
  const hollow = muted || mark === "ring";
  return (
    <svg
      data-slot="map-sign"
      aria-hidden
      viewBox="0 0 12 12"
      fill={hollow || line ? "none" : "currentColor"}
      stroke="currentColor"
      strokeWidth={line ? 2.5 : bowtie ? 1.25 : 2}
      strokeLinecap={look === "broken" ? "butt" : "round"}
      strokeLinejoin="round"
      className={cn(
        "size-2.5 shrink-0 forced-color-adjust-none",
        muted ? "text-muted-foreground" : color ? undefined : "text-primary",
        className,
      )}
      style={muted || !color ? style : { color: `var(--tag-${color})`, ...style }}
      {...props}
    >
      {line ? (
        <>
          {/* The map lifts its lines off the ground with a light rim, which a pale one needs at night. */}
          {look ? (
            <path d="M2 10 10 2" stroke="var(--media-fg)" strokeWidth="4" strokeLinecap="round" />
          ) : null}
          <path
            d="M2 10 10 2"
            strokeOpacity={look ? 0.5 : undefined}
            strokeDasharray={look === "broken" ? "4.4 2.5" : undefined}
          />
        </>
      ) : (
        <g opacity={look ? 0.5 : undefined}>
          {mark === "square" ? (
            <path d="M2 2h8v8H2z" />
          ) : mark === "diamond" ? (
            <path d="M6 1.5 10.5 6 6 10.5 1.5 6z" />
          ) : mark === "triangle" ? (
            <path d="M6 2 10.5 10h-9z" />
          ) : bowtie ? (
            <path d="M1 2.5 6 6l5-3.5v7L6 6 1 9.5z" />
          ) : (
            <circle cx="6" cy="6" r="4.5" />
          )}
        </g>
      )}
    </svg>
  );
}
