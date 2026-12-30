/*
 * How a map tells the kinds of a thing apart besides by colour: a quiet
 * pattern in an area, as on the plan of a garden, and a pictogram in its middle
 * or in the disc of a point. `lib/map` draws both on its canvas and
 * `common/map-sign` beside the map, from the same lines. No map library here.
 */
import type { ComponentType, SVGProps } from "react";

/** What an area is filled with: what grows on it, what it is paved with, or a plain texture. */
export type MapPattern =
  | "grass"
  | "meadow"
  | "shrubs"
  | "flowers"
  | "gravel"
  | "bricks"
  | "slabs"
  | "planks"
  | "steps"
  | "chevrons"
  | "waves"
  | "hatch";

/** A pictogram: an icon of lucide-react, or another component that draws an `svg` of 24 by 24 with lines. */
export type MapPictogram = ComponentType<SVGProps<SVGSVGElement>>;

/** One tile of a pattern, which repeats in both directions: its size in pixels, its lines as in a `path`, and their width. */
export type MapPatternTile = { size: 8 | 16 | 32; lines: string; width: number };

const round = (x: number, y: number, radius: number) =>
  `M${x - radius} ${y}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`;

/** The same lines twice in a tile of 32, the second time between those of the next row, so that they form no columns. */
const scattered = (lines: (x: number, y: number) => string) => lines(8, 8) + lines(24, 24);

/**
 * The tiles. A map keeps a pattern in its place on the ground while it moves, which needs a tile that fits into 512 pixels a
 * whole number of times.
 */
export const mapPatterns: Readonly<Record<MapPattern, MapPatternTile>> = {
  grass: {
    size: 32,
    width: 1.25,
    lines: scattered((x, y) => `M${x - 3.5} ${y - 1}l2 4M${x} ${y - 3}v6M${x + 3.5} ${y - 1}l-2 4`),
  },
  meadow: {
    size: 32,
    width: 1.25,
    lines: `${scattered((x, y) => `M${x - 2} ${y - 3.5}l1.5 7M${x + 3} ${y - 2}l-2 5.5`)}M23.5 7.5h.01M7.5 23.5h.01`,
  },
  shrubs: {
    size: 32,
    width: 1.25,
    lines: scattered((x, y) => `M${x - 5} ${y + 3}a2.8 2.8 0 0 1 1-5.2a4 4 0 0 1 8 0a2.8 2.8 0 0 1 1 5.2z`),
  },
  flowers: {
    size: 32,
    width: 1.1,
    lines: scattered((x, y) =>
      [round(x, y - 2.6, 1.5), round(x + 2.6, y, 1.5), round(x, y + 2.6, 1.5), round(x - 2.6, y, 1.5)].join(
        "",
      ),
    ),
  },
  gravel: {
    size: 16,
    width: 1.5,
    lines: "M3 3.5h.01M10 2h.01M6.5 8h.01M13.5 9h.01M2.5 12.5h.01M10 14h.01",
  },
  bricks: { size: 16, width: 1, lines: "M0 4H16M0 12H16M4 4V12M12 0V4M12 12V16" },
  slabs: { size: 16, width: 1, lines: "M0 8H16M8 0V16" },
  planks: { size: 16, width: 1, lines: "M4 0V16M12 0V16M4 3H12M12 11H16M0 11H4" },
  steps: { size: 8, width: 1.25, lines: "M0 4H8" },
  chevrons: { size: 16, width: 1.5, lines: "M2.5 4.5 6 8 2.5 11.5M10.5 4.5 14 8 10.5 11.5" },
  waves: {
    size: 32,
    width: 1.25,
    lines: scattered((x, y) => `M${x - 7} ${y}c2-2.6 5-2.6 7 0s5 2.6 7 0`),
  },
  hatch: { size: 8, width: 1, lines: "M-1 1 1-1M0 8 8 0M7 9 9 7" },
};

/** What the lines of a part of an icon are read from. */
type Part = Pick<Element, "tagName" | "getAttribute">;

/** The attributes of an element as numbers, 0 where one is missing. */
const numbersOf = (element: Part, ...names: readonly string[]) =>
  names.map((name) => Number.parseFloat(element.getAttribute(name) ?? "") || 0);

/** The lines of one part of an icon as in a `path`, or nothing for what draws none. */
function linesOf(element: Part): string {
  switch (element.tagName.toLowerCase()) {
    case "path":
      return element.getAttribute("d") ?? "";
    case "circle": {
      const [x = 0, y = 0, radius = 0] = numbersOf(element, "cx", "cy", "r");
      return round(x, y, radius);
    }
    case "ellipse": {
      const [x = 0, y = 0, wide = 0, high = 0] = numbersOf(element, "cx", "cy", "rx", "ry");
      return `M${x - wide} ${y}a${wide} ${high} 0 1 0 ${2 * wide} 0a${wide} ${high} 0 1 0 ${-2 * wide} 0`;
    }
    case "line": {
      const [x = 0, y = 0, toX = 0, toY = 0] = numbersOf(element, "x1", "y1", "x2", "y2");
      return `M${x} ${y}L${toX} ${toY}`;
    }
    case "rect": {
      const [x = 0, y = 0, width = 0, height = 0, rx = 0, ry = 0] = numbersOf(
        element,
        ...["x", "y", "width", "height", "rx", "ry"],
      );
      const corner = Math.min(rx || ry, width / 2, height / 2);
      const [across, down] = [width - 2 * corner, height - 2 * corner];
      const turn = (toX: number, toY: number) => `a${corner} ${corner} 0 0 1 ${toX} ${toY}`;
      return `M${x + corner} ${y}h${across}${turn(corner, corner)}v${down}${turn(-corner, corner)}h${-across}${turn(-corner, -corner)}v${-down}${turn(corner, -corner)}z`;
    }
    case "polyline":
    case "polygon": {
      const places = (element.getAttribute("points") ?? "").trim();
      return places && `M${places}${element.tagName.toLowerCase() === "polygon" ? "z" : ""}`;
    }
    default:
      return "";
  }
}

/** All lines of an icon in one `path`, by which a canvas draws it at once, without a picture that has to load. */
export const iconLines = (icon: { querySelectorAll: (all: "*") => Iterable<Part> }): string =>
  Array.from(icon.querySelectorAll("*"), linesOf).filter(Boolean).join("");

let named = 0;
const names = new WeakMap<object, number>();

/** A number for a pictogram, by which the styles of a map are kept. */
export function iconName(icon: MapPictogram | undefined): string {
  if (!icon) return "";
  const known = names.get(icon);
  if (known !== undefined) return `${known}`;
  named += 1;
  names.set(icon, named);
  return `${named}`;
}

const canvasOf = (size: number, ratio: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil(size * ratio);
  const context = canvas.getContext("2d");
  context?.scale(canvas.width / size, canvas.height / size);
  return [canvas, context];
};

/** A pattern for the fill of a canvas: its lines on a fill, and both on a ground. `ratio` is that of the pixels of the map. */
export function patternFill(
  name: MapPattern,
  { ground, fill, line }: { ground: string; fill: string; line: string },
  ratio: number,
): CanvasPattern | string {
  const { size, lines, width } = mapPatterns[name];
  // A tile of whole pixels, brought to its size on the screen, or a computer at 110 % would show its seams.
  const sharp = Math.ceil(ratio);
  const [canvas, context] = canvasOf(size, sharp);
  if (!context) return fill;
  for (const colour of [ground, fill]) {
    context.fillStyle = colour;
    context.fillRect(0, 0, size, size);
  }
  context.strokeStyle = line;
  context.lineWidth = width;
  context.lineCap = context.lineJoin = "round";
  context.stroke(new Path2D(lines));
  const pattern = context.createPattern(canvas, "repeat");
  pattern?.setTransform(new DOMMatrix().scale(ratio / sharp));
  return pattern ?? fill;
}

/** How a pictogram looks on the map: its lines alone, with a rim that lifts them off the ground, or light ones in a disc. */
export type IconLook = {
  /** The width of the pictogram in pixels, without its rim or its disc. */
  size: number;
  colour: string;
  rim: string;
  /** The radius of a disc in `colour` behind it, whose lines are in the colour of the rim then. */
  disc?: number;
};

/** The picture of a pictogram from its lines, `ratio` times as large as it is shown, so that it stays sharp. */
export function iconImage(
  lines: string,
  { size, colour, rim, disc }: IconLook,
  ratio: number,
): HTMLCanvasElement {
  const whole = disc ? 2 * disc + 3 : size + 6;
  const [canvas, context] = canvasOf(whole, ratio);
  if (!context) return canvas;
  context.translate(whole / 2, whole / 2);
  if (disc) {
    context.beginPath();
    context.arc(0, 0, disc, 0, 2 * Math.PI);
    context.fillStyle = colour;
    context.fill();
    context.strokeStyle = rim;
    context.lineWidth = 1.5;
    context.stroke();
  }
  const scale = size / 24;
  context.scale(scale, scale);
  context.translate(-12, -12);
  context.lineCap = context.lineJoin = "round";
  const path = new Path2D(lines);
  if (!disc) {
    context.strokeStyle = rim;
    context.lineWidth = 2.2 + 5 / scale;
    context.stroke(path);
  }
  context.strokeStyle = disc ? rim : colour;
  // As fine as an icon beside a word, also in a small disc.
  context.lineWidth = Math.max(2.2, 1.3 / scale);
  context.stroke(path);
  return canvas;
}
