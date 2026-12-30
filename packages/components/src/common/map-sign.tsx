import { type ComponentProps, useId } from "react";
import { type MapPattern, type MapPictogram, mapPatterns } from "../lib/map-looks";
import type { MapMark, MapShape } from "../lib/map-shapes";
import type { TagColor } from "../lib/tag-color";
import { cn } from "../lib/utils";

/*
 * What something looks like on a MapView, for the words that speak of it: the
 * names of its layers, and a text beside it, such as "at the red triangles" or
 * "the hollow arrows". Drawn as the map draws it, in the same colour.
 *
 *   <MapSign mark="triangle" color="red" /> Bu uçlar bağlı çizilmemiş.
 *   <MapSign mark="line" direction="assumed" /> Akış yönü doğrulanmadı.
 *   <MapSign mark="line" direction="known" bearing={270} /> Su batıya akıyor.
 *   <MapSign mark="number" label="1" /> Vana Ø150
 *   <MapSign mark="area" pattern="grass" color="green" /> Çim
 *   <MapSign icon={BenchIcon} color="purple" /> Bank
 */

/** Turns the arrow of a line, which is drawn to the north east, where a square has the most room, to a side of the compass. */
function turnedTo(bearing: number) {
  const angle = (bearing * Math.PI) / 180;
  const scale = Math.min(1, 0.72 / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle))));
  return `translate(6 6) rotate(${bearing - 45}) scale(${scale}) translate(-6 -6)`;
}

/** By the style too, because a menu gives each `svg` in it a size of its own. */
const iconSize = { width: 12, height: 12, style: { width: 12, height: 12 } };

/** The mark of a layer or a shape of a `MapView` beside the words about it. Those words say everything: it is hidden from screen readers. */
export function MapSign({
  pattern,
  mark = pattern ? "area" : "dot",
  label,
  color,
  look,
  direction,
  bearing,
  icon: Icon,
  dashed = false,
  wide = false,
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
  /** A line with the arrow that it has on the map: filled where the way is `known`, and hollow where it is `assumed`. */
  direction?: MapShape["direction"];
  /** Which way that arrow points, in degrees from the north as on a compass. Leave it out where the arrow stands for many lines. */
  bearing?: number;
  /** What an `area` is filled with. */
  pattern?: MapPattern;
  /** The pictogram of an `area`, or in the disc of a point. */
  icon?: MapPictogram;
  /** An `area` with an outline of dashes, as in a `dashed` layer. */
  dashed?: boolean;
  /** An `area` as a field in which its pattern is easy to recognise, as in the key of a map. */
  wide?: boolean;
  /** Quiet and hollow, such as for a layer that is switched off. */
  muted?: boolean;
}) {
  const tile = useId();
  const faint = look === "broken";
  const line = mark === "line";
  const bowtie = mark === "bowtie";
  const hollow = muted || mark === "ring";
  const colours = {
    className: cn(
      "shrink-0 forced-color-adjust-none",
      mark === "area" && wide
        ? "h-5 w-8"
        : (mark === "number" && label) || Icon
          ? "size-5"
          : mark === "area"
            ? "size-3.5"
            : "size-2.5",
      muted ? "text-muted-foreground" : color ? undefined : "text-primary",
      className,
    ),
    style: muted || !color ? style : { color: `var(--tag-${color})`, ...style },
  };
  if (mark === "area") {
    // The pictogram has the room that it has on the map, and a fine pattern is as large as there.
    const [width, height] = wide ? [32, 20] : Icon ? [20, 20] : [14, 14];
    const known = pattern && (wide || !Icon) ? mapPatterns[pattern] : undefined;
    return (
      <svg data-slot="map-sign" aria-hidden viewBox={`0 0 ${width} ${height}`} {...colours} {...props}>
        {known ? (
          <pattern
            id={tile}
            width={known.size}
            height={known.size}
            patternUnits="userSpaceOnUse"
            // Of a large tile only one corner would fit, and a single tuft of grass says nothing.
            patternTransform={known.size > 16 ? "translate(0 -1.5) scale(0.68)" : undefined}
          >
            <path
              d={known.lines}
              fill="none"
              stroke="currentColor"
              strokeWidth={known.width}
              strokeLinecap="round"
            />
          </pattern>
        ) : null}
        {[
          muted || dashed ? "var(--surface-card)" : "currentColor",
          ...(known && !muted ? [`url(#${tile})`] : []),
        ].map((fill) => (
          <rect
            key={fill}
            x="0.75"
            y="0.75"
            width={width - 1.5}
            height={height - 1.5}
            rx="2.5"
            fill={fill}
            fillOpacity={fill === "currentColor" ? 0.22 : 1}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray={dashed ? "3 2" : undefined}
          />
        ))}
        {Icon ? <Icon x={width / 2 - 6} y={4} strokeWidth={2.4} {...iconSize} /> : null}
      </svg>
    );
  }
  if (Icon) {
    return (
      <svg data-slot="map-sign" aria-hidden viewBox="0 0 20 20" {...colours} {...props}>
        <circle
          cx="10"
          cy="10"
          r="9"
          fill={muted ? "var(--surface-card)" : "currentColor"}
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <Icon
          x={4}
          y={4}
          strokeWidth={2.4}
          stroke={muted ? "currentColor" : "var(--media-fg)"}
          {...iconSize}
        />
      </svg>
    );
  }
  if (mark === "number" && label) {
    // White digits need more contrast than a colour of the map has, so a disc in one of them is white with dark digits.
    const filled = !(muted || color);
    return (
      <svg data-slot="map-sign" aria-hidden viewBox="0 0 20 20" {...colours} {...props}>
        <circle
          cx="10"
          cy="10"
          r="9"
          fill={filled ? "currentColor" : "var(--surface-card)"}
          stroke="currentColor"
          strokeWidth="2"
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
      strokeLinecap={faint ? "butt" : "round"}
      strokeLinejoin="round"
      {...colours}
      {...props}
    >
      {line && direction ? (
        <g transform={bearing === undefined ? undefined : turnedTo(bearing)}>
          <path d="M1 11 5 7" />
          <path
            d="M11.2.8 8.4 9.4 6 6 2.6 3.6z"
            strokeWidth={direction === "known" ? 1 : 1.25}
            fill={direction === "known" ? "currentColor" : "var(--surface-card)"}
          />
        </g>
      ) : line ? (
        <>
          {/* White lies under a pale line, on the map too, or a dark ground would make it dark instead of pale. */}
          {faint ? <path d="M2 10 10 2" stroke="var(--media-fg)" /> : null}
          <path
            d="M2 10 10 2"
            strokeOpacity={faint ? 0.5 : undefined}
            strokeDasharray={faint ? "4.4 2.5" : undefined}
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
