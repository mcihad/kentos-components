import type { ComponentProps } from "react";
import { isFaint, type MapMark, type MapShape } from "../lib/map-shapes";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";

/*
 * What something looks like on a MapView, for the words that speak of it: the
 * names of its layers, and a text beside it, such as "at the red triangles" or
 * "the pale lines". Drawn as the map draws it, in the same colour.
 *
 *   <MapSign mark="triangle" color="red" /> Bu uçlar bağlı çizilmemiş.
 *   <MapSign mark="line" look="pale" /> Akış yönü doğrulanmadı.
 *   <MapSign mark="number" label="1" /> Vana Ø150
 */

/** The mark of a layer or a shape of a `MapView` beside the words about it. Those words say everything: it is hidden from screen readers. */
export function MapSign({
  mark = "dot",
  label,
  color,
  look,
  muted = false,
  className,
  style,
  ...props
}: Omit<ComponentProps<"svg">, "color"> & {
  mark?: MapMark;
  /** What stands in a `number`, one to three characters, as on the map. */
  label?: string;
  /** Without it the colour of the map itself, as in `shapes`. */
  color?: TagColor;
  look?: MapShape["look"];
  /** Quiet and hollow, such as for a layer that is switched off. */
  muted?: boolean;
}) {
  const faint = isFaint(look);
  const line = mark === "line";
  const bowtie = mark === "bowtie";
  const hollow = muted || mark === "ring";
  const colours = {
    className: cn(
      "shrink-0 forced-color-adjust-none",
      mark === "number" && label ? "size-5" : "size-2.5",
      muted ? "text-muted-foreground" : color ? undefined : "text-primary",
      className,
    ),
    style: muted || !color ? style : { color: `var(--tag-${color})`, ...style },
  };
  if (mark === "number" && label) {
    // White digits need more contrast than a colour of the map has, so a disc in one of them is white with dark digits.
    const filled = !(muted || color || faint);
    return (
      <svg data-slot="map-sign" aria-hidden viewBox="0 0 20 20" {...colours} {...props}>
        <circle
          cx="10"
          cy="10"
          r="9"
          fill={filled ? "currentColor" : "var(--surface-card)"}
          stroke="currentColor"
          strokeWidth="2"
          strokeOpacity={faint ? 0.5 : undefined}
        />
        {/* The middle of a digit is a third of its size above its line. */}
        <text
          x="10"
          y="10"
          dy="0.35em"
          textAnchor="middle"
          fontSize={label.length > 2 ? 9 : 12}
          fontWeight="700"
          fill={filled ? "var(--primary-foreground)" : muted ? "currentColor" : "var(--text-strong)"}
        >
          {label}
        </text>
      </svg>
    );
  }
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
      {...colours}
      {...props}
    >
      {line ? (
        <>
          {/* White lies under a pale line, on the map too, or a dark ground would make it dark instead of pale. */}
          {faint ? <path d="M2 10 10 2" stroke="var(--media-fg)" /> : null}
          <path
            d="M2 10 10 2"
            strokeOpacity={faint ? 0.5 : undefined}
            strokeDasharray={look === "broken" ? "4.4 2.5" : undefined}
          />
        </>
      ) : (
        <g opacity={faint ? 0.5 : undefined}>
          {mark === "square" ? (
            <path d="M2 2h8v8H2z" />
          ) : mark === "diamond" ? (
            <path d="M6 1.5 10.5 6 6 10.5 1.5 6z" />
          ) : mark === "triangle" ? (
            <path d="M6 2 10.5 10h-9z" />
          ) : bowtie ? (
            <path d="M1 2.5 6 6l5-3.5v7L6 6 1 9.5z" />
          ) : mark === "gauge" ? (
            <>
              <circle cx="6" cy="6" r="4.75" strokeWidth="1.5" />
              <path d="M6 6 8.4 3.6" strokeWidth="1.75" stroke={hollow ? undefined : "var(--surface-card)"} />
            </>
          ) : (
            <circle cx="6" cy="6" r="4.5" />
          )}
        </g>
      )}
    </svg>
  );
}
