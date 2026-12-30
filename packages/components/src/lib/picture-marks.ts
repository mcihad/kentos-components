// kit-lint-ignore-file hex-colour: what somebody draws is part of the picture and keeps its colours in every theme
import { contrastRatio } from "./color";
import { fitInside } from "./photo";

/*
 * What somebody draws on a picture to say something about it: lines of a pen,
 * arrows, frames, notes with a number, and covers over what nobody else should
 * see, with the part of the picture that a crop leaves. Plain data in the
 * pixels of the picture, so it can be moved, taken back and drawn at any size.
 * `markShapes` says once what a mark looks like: the editor
 * (common/picture-editor) draws it on the screen, and `drawPicture` into the
 * file that leaves the browser, in which nothing under a cover is left.
 * Framework-free.
 */

/** A place on a picture, in its own pixels. */
export type PicturePoint = readonly [x: number, y: number];

export type PictureSize = { width: number; height: number };

/** A part of a picture, in its own pixels. */
export type PictureBox = PictureSize & { x: number; y: number };

/** One thing that somebody drew. */
export type PictureMark = { id: string } & (
  | { kind: "pen"; color: string; points: readonly PicturePoint[] }
  | { kind: "arrow"; color: string; from: PicturePoint; to: PicturePoint }
  | { kind: "frame"; color: string; box: PictureBox }
  | { kind: "note"; color: string; at: PicturePoint; text: string }
  | { kind: "cover"; box: PictureBox }
);

/** Everything drawn on a picture, the last on top, and the part of it that is left (`null`: all of it). */
export type PictureDrawing = { marks: readonly PictureMark[]; crop: PictureBox | null };

export const emptyDrawing: PictureDrawing = { marks: [], crop: null };

/** The colours of a pen, which stand out on light pages and on maps. */
export const markColors = { red: "#e03131", yellow: "#f5a800", green: "#2a863c", blue: "#1c6fd6" } as const;

const paper = "#ffffff";
const ink = "#1b2430";
const coverColor = "#28313e";

/** What the number of a note is written in on its colour. */
export const numberColor = (color: string) => (contrastRatio(color, paper) >= 4.5 ? paper : ink);

/** One thing to draw for a mark: a path as in an SVG, or a line of text whose `x` is its start or its middle. */
export type MarkShape =
  | { kind: "path"; path: string; fill?: string; stroke?: string; width?: number; opacity?: number }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      size: number;
      weight: number;
      fill: string;
      anchor: "start" | "middle";
    };

/** How wide a text is, in pixels of the picture. */
export type MeasureText = (text: string, size: number, weight: number) => number;

/** What a mark depends on besides itself. */
export type MarkSetting = {
  /** The part of the picture that is seen, in which the text of a note stays. */
  frame: PictureBox;
  measure: MeasureText;
  /** The number of a note, see `noteNumbers`. */
  number?: number;
};

/** The room in which somebody usually looks at a picture: marks have the size that reads well there. */
const usualRoom = { width: 900, height: 560 };

/** How many pixels of the picture one pixel of a mark takes: lines and texts look the same on a large picture and a small one. */
export function markUnit({ width, height }: PictureSize): number {
  return Math.max(1, width / usualRoom.width, height / usualRoom.height);
}

const num = (n: number) => String(Math.round(n * 100) / 100);
const at = ([x, y]: PicturePoint) => `${num(x)} ${num(y)}`;

/** The box between two corners, whichever they are. */
export function boxBetween([ax, ay]: PicturePoint, [bx, by]: PicturePoint): PictureBox {
  return { x: Math.min(ax, bx), y: Math.min(ay, by), width: Math.abs(ax - bx), height: Math.abs(ay - by) };
}

/** The point itself, or the nearest one that is still on the picture. */
export function pointInside([x, y]: PicturePoint, box: PictureBox): PicturePoint {
  return [Math.min(Math.max(x, box.x), box.x + box.width), Math.min(Math.max(y, box.y), box.y + box.height)];
}

/** The part of a box that lies on another one; `null` when none does. */
export function boxInside(box: PictureBox, around: PictureBox): PictureBox | null {
  const x = Math.max(box.x, around.x);
  const y = Math.max(box.y, around.y);
  const width = Math.min(box.x + box.width, around.x + around.width) - x;
  const height = Math.min(box.y + box.height, around.y + around.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

function roundedPath({ x, y, width, height }: PictureBox, corner: number): string {
  const r = Math.min(corner, width / 2, height / 2);
  const turn = (end: PicturePoint) => `A${num(r)} ${num(r)} 0 0 1 ${at(end)}`;
  return [
    `M${at([x + r, y])}`,
    `H${num(x + width - r)}`,
    turn([x + width, y + r]),
    `V${num(y + height - r)}`,
    turn([x + width - r, y + height]),
    `H${num(x + r)}`,
    turn([x, y + height - r]),
    `V${num(y + r)}`,
    turn([x + r, y]),
    "Z",
  ].join("");
}

/** A line through points with its corners rounded; one point is a dot. */
function penPath(points: readonly PicturePoint[]): string {
  const [first, ...rest] = points;
  if (!first) return "";
  const last = rest.at(-1) ?? first;
  let path = `M${at(first)}`;
  // Each point pulls the curve towards it, which ends halfway to the next one.
  for (const [i, point] of rest.entries()) {
    const next = rest[i + 1];
    if (next) path += `Q${at(point)} ${at([(point[0] + next[0]) / 2, (point[1] + next[1]) / 2])}`;
  }
  return `${path}L${at(last)}`;
}

/** An arrow that grows from a thin end to its head. */
function arrowPath(from: PicturePoint, to: PicturePoint, unit: number): string {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / length, dy / length];
  const head = Math.min(17 * unit, length * 0.7);
  /** A point so far before the tip, and so far beside the line. */
  const place = (before: number, beside: number): PicturePoint => [
    to[0] - ux * before - uy * beside,
    to[1] - uy * before + ux * beside,
  ];
  const [wing, neck, tail] = [head * 0.52, head * 0.13, head * 0.06];
  const outline = [
    place(length, tail),
    place(head * 0.82, neck),
    place(head, wing),
    to,
    place(head, -wing),
    place(head * 0.82, -neck),
    place(length, -tail),
  ];
  return `M${outline.map(at).join("L")}Z`;
}

/** Breaks a text into lines of at most `width` pixels, between words where it can. */
export function textLines(text: string, width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer) <= width) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      // A word that is longer than a line breaks where the line ends.
      for (const letter of word) {
        if (line && measure(line + letter) > width) {
          lines.push(line);
          line = "";
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** The sizes of a note, in units: the editor lays its field over the same ones. */
export const noteSizes = {
  text: 14,
  line: 19,
  badge: 9,
  corner: 12.5,
  start: 15,
  end: 10,
  width: 210,
} as const;

/** Where a note stands: its box, its lines, and where they begin. Its number stays on the place that it is about. */
export function noteLayout(
  { at: [x, y], text }: { at: PicturePoint; text: string },
  { frame, measure }: MarkSetting,
): { box: PictureBox; lines: string[]; textX: number; textY: number } {
  const unit = markUnit(frame);
  const { text: size, line, corner, start, end, width: most } = noteSizes;
  const roomAfter = frame.x + frame.width - x - (start + end) * unit;
  const roomBefore = x - frame.x - (start + end) * unit;
  // Its lines are as long as the side of its number with more room lets them be.
  const longest = Math.min(most * unit, Math.max(roomAfter, roomBefore));
  const lines = text.trim() ? textLines(text.trim(), longest, (part) => measure(part, size * unit, 500)) : [];
  const wide = Math.max(0, ...lines.map((part) => measure(part, size * unit, 500)));
  const width = lines.length ? (corner + start + end) * unit + wide : 2 * corner * unit;
  const height = (2 * corner + Math.max(0, lines.length - 1) * line) * unit;
  const left = x - corner * unit;
  const top = y - corner * unit;
  // Beyond the edge it goes on to the other side of its number.
  const isBefore = lines.length > 0 && wide > roomAfter;
  const isAbove = top + height > frame.y + frame.height && y + corner * unit - height >= frame.y;
  const box = {
    x: isBefore ? x + corner * unit - width : left,
    y: isAbove ? y + corner * unit - height : top,
    width,
    height,
  };
  return {
    box,
    lines,
    textX: isBefore ? box.x + end * unit : x + start * unit,
    // The first line is as high as the middle of the number.
    textY: box.y + (corner + size * 0.36) * unit,
  };
}

/** What a mark looks like, from below to above. The first shape is its outline, by which a pointer finds it. */
export function markShapes(mark: PictureMark, setting: MarkSetting): MarkShape[] {
  const unit = markUnit(setting.frame);
  // A light rim, so that a line stands out on a dark picture and on one of its own colour.
  const rim = { stroke: paper, opacity: 0.85 };
  switch (mark.kind) {
    case "pen": {
      const path = penPath(mark.points);
      return [
        { kind: "path", path, ...rim, width: 6.5 * unit },
        { kind: "path", path, stroke: mark.color, width: 3.5 * unit },
      ];
    }
    case "arrow": {
      const path = arrowPath(mark.from, mark.to, unit);
      return [
        { kind: "path", path, fill: paper, ...rim, width: 4.5 * unit },
        { kind: "path", path, fill: mark.color, stroke: mark.color, width: 1.5 * unit },
      ];
    }
    case "frame": {
      const path = roundedPath(mark.box, 4 * unit);
      return [
        { kind: "path", path, ...rim, width: 6 * unit },
        { kind: "path", path, stroke: mark.color, width: 3 * unit },
      ];
    }
    case "cover":
      return [{ kind: "path", path: roundedPath(mark.box, 2 * unit), fill: coverColor }];
    case "note": {
      const { box, lines, textX, textY } = noteLayout(mark, setting);
      const [x, y] = mark.at;
      const { badge, corner, text: size, line } = noteSizes;
      const round = {
        x: x - badge * unit,
        y: y - badge * unit,
        width: 2 * badge * unit,
        height: 2 * badge * unit,
      };
      return [
        {
          kind: "path",
          path: roundedPath(box, corner * unit),
          fill: paper,
          stroke: mark.color,
          width: 1.5 * unit,
        },
        { kind: "path", path: roundedPath(round, badge * unit), fill: mark.color },
        {
          kind: "text",
          text: String(setting.number ?? 1),
          x,
          y: y + 12 * 0.36 * unit,
          size: 12 * unit,
          weight: 700,
          fill: numberColor(mark.color),
          anchor: "middle",
        },
        ...lines.map(
          (text, i): MarkShape => ({
            kind: "text",
            text,
            x: textX,
            y: textY + i * line * unit,
            size: size * unit,
            weight: 500,
            fill: ink,
            anchor: "start",
          }),
        ),
      ];
    }
  }
}

/** The box around a mark. */
export function markBox(mark: PictureMark, setting: MarkSetting): PictureBox {
  switch (mark.kind) {
    case "frame":
    case "cover":
      return mark.box;
    case "note":
      return noteLayout(mark, setting).box;
    default: {
      const points = mark.kind === "pen" ? mark.points : [mark.from, mark.to];
      const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
      const edge = 4 * markUnit(setting.frame);
      const [x, y] = [Math.min(...xs) - edge, Math.min(...ys) - edge];
      return { x, y, width: Math.max(...xs) + edge - x, height: Math.max(...ys) + edge - y };
    }
  }
}

/** The mark so far from where it was. */
export function moveMark(mark: PictureMark, dx: number, dy: number): PictureMark {
  const move = ([x, y]: PicturePoint): PicturePoint => [x + dx, y + dy];
  switch (mark.kind) {
    case "pen":
      return { ...mark, points: mark.points.map(move) };
    case "arrow":
      return { ...mark, from: move(mark.from), to: move(mark.to) };
    case "note":
      return { ...mark, at: move(mark.at) };
    default:
      return { ...mark, box: { ...mark.box, x: mark.box.x + dx, y: mark.box.y + dy } };
  }
}

/** How far a mark may go of what somebody moves it: its middle stays on the picture. */
export function moveInside(box: PictureBox, frame: PictureBox, dx: number, dy: number): PicturePoint {
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const [toX, toY] = pointInside([x + dx, y + dy], frame);
  return [toX - x, toY - y];
}

/** By what a mark changes its size: the corners of a box, and the ends of an arrow. */
export type MarkHandle = "nw" | "ne" | "sw" | "se" | "from" | "to";

/** The handles of a mark, with their places; a line of a pen and a note have none. */
export function markHandles(mark: PictureMark): readonly { handle: MarkHandle; at: PicturePoint }[] {
  if (mark.kind === "arrow")
    return [
      { handle: "from", at: mark.from },
      { handle: "to", at: mark.to },
    ];
  if (mark.kind !== "frame" && mark.kind !== "cover") return [];
  const { x, y, width, height } = mark.box;
  return [
    { handle: "nw", at: [x, y] },
    { handle: "ne", at: [x + width, y] },
    { handle: "sw", at: [x, y + height] },
    { handle: "se", at: [x + width, y + height] },
  ];
}

/** The mark after one of its handles was brought to a place. */
export function resizeMark(mark: PictureMark, handle: MarkHandle, to: PicturePoint): PictureMark {
  if (mark.kind === "arrow") return handle === "from" ? { ...mark, from: to } : { ...mark, to };
  if (mark.kind !== "frame" && mark.kind !== "cover") return mark;
  const { x, y, width, height } = mark.box;
  // The corner across stays where it is.
  const across: PicturePoint = [
    handle.endsWith("w") ? x + width : x,
    handle.startsWith("n") ? y + height : y,
  ];
  return { ...mark, box: boxBetween(across, to) };
}

/** Whether a mark is too small to say anything, as after a press without a drag. */
export function isTiny(mark: PictureMark, unit: number): boolean {
  if (mark.kind === "arrow")
    return Math.hypot(mark.to[0] - mark.from[0], mark.to[1] - mark.from[1]) < 12 * unit;
  if (mark.kind === "frame" || mark.kind === "cover")
    return mark.box.width < 6 * unit || mark.box.height < 6 * unit;
  return false;
}

/** The number of each note, by its id: 1, 2, 3 in the order in which they were written. */
export function noteNumbers(marks: readonly PictureMark[]): ReadonlyMap<string, number> {
  return new Map(marks.filter(({ kind }) => kind === "note").map(({ id }, i) => [id, i + 1]));
}

/** The words of the notes with their numbers, for a reader who does not see the picture. */
export function pictureNotes({ marks }: PictureDrawing): readonly { number: number; text: string }[] {
  return marks
    .flatMap((mark) => (mark.kind === "note" ? [mark.text.trim()] : []))
    .map((text, i) => ({ number: i + 1, text }));
}

/** An id that no mark has yet. */
export function newMarkId(marks: readonly PictureMark[]): string {
  return `m${Math.max(0, ...marks.map(({ id }) => Number(id.slice(1)) || 0)) + 1}`;
}

/** Measures texts in the font of the page; without a browser it estimates them. */
export function textMeasure(): MeasureText {
  const context = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
  if (!context) return (text, size) => text.length * size * 0.55;
  const family = pageFont();
  return (text, size, weight) => {
    context.font = `${weight} ${size}px ${family}`;
    return context.measureText(text).width;
  };
}

const pageFont = () => getComputedStyle(document.body).fontFamily || "sans-serif";

function paint(context: CanvasRenderingContext2D, shape: MarkShape, family: string) {
  if (shape.kind === "text") {
    context.font = `${shape.weight} ${shape.size}px ${family}`;
    context.textAlign = shape.anchor === "middle" ? "center" : "left";
    context.fillStyle = shape.fill;
    context.fillText(shape.text, shape.x, shape.y);
    return;
  }
  const path = new Path2D(shape.path);
  context.globalAlpha = shape.opacity ?? 1;
  if (shape.fill) {
    context.fillStyle = shape.fill;
    context.fill(path);
  }
  if (shape.stroke) {
    context.strokeStyle = shape.stroke;
    context.lineWidth = shape.width ?? 1;
    context.stroke(path);
  }
  context.globalAlpha = 1;
}

/**
 * The finished picture: what the crop leaves of it, with everything drawn on it. What lies under a cover is not in the
 * file. Browser only.
 */
export async function drawPicture(
  picture: Blob,
  { marks, crop }: PictureDrawing,
  {
    name = "resim",
    maxSize = 4096,
    quality = 0.92,
  }: { name?: string; maxSize?: number; quality?: number } = {},
): Promise<File> {
  const bitmap = await createImageBitmap(picture, { imageOrientation: "from-image" });
  const frame = crop ?? { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
  const { width, height } = fitInside(frame.width, frame.height, maxSize);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  const scale = width / frame.width;
  context.setTransform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  context.lineCap = "round";
  context.lineJoin = "round";
  const [family, measure, numbers] = [pageFont(), textMeasure(), noteNumbers(marks)];
  for (const mark of marks)
    for (const shape of markShapes(mark, { frame, measure, number: numbers.get(mark.id) }))
      paint(context, shape, family);
  const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  // A browser that cannot write WebP answers with a PNG, which is far larger than a JPEG.
  const small = await encode("image/webp");
  const file = small?.type === "image/webp" ? small : await encode("image/jpeg");
  if (!file) throw new Error("encode");
  return new File([file], `${name}.${file.type === "image/webp" ? "webp" : "jpg"}`, { type: file.type });
}
