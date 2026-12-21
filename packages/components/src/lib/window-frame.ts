/*
 * Where a window on the page stands while a person moves and resizes it
 * (WindowDialog). The whole window always stays on the screen, so its header,
 * its close button and its corners can never be dragged out of reach, and a
 * smaller screen brings the window back in.
 */

/** The width a `WindowDialog` opens with on desktop; `windowWidths` has each in rem. */
export type WindowDialogSize = "sm" | "md" | "lg" | "xl";

/** The width of each `WindowDialogSize`, in rem. */
export const windowWidths: Record<WindowDialogSize, number> = { sm: 28, md: 42, lg: 56, xl: 72 };

/** A window in the coordinates of the screen, in pixels. */
export type WindowFrame = { x: number; y: number; width: number; height: number };

/** An edge or a corner that resizes a window, by compass points. */
export type WindowEdge = "n" | "e" | "s" | "w" | "ne" | "nw" | "se" | "sw";

export type WindowLimits = {
  /** The screen the window stands on. */
  area: { width: number; height: number };
  minWidth: number;
  minHeight: number;
  /** The least distance to each edge of the screen. */
  margin: number;
};

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Brings a window onto the screen: no larger than it, no smaller than allowed where there is room, and whole. */
export function fitFrame(
  frame: WindowFrame,
  { area, minWidth, minHeight, margin }: WindowLimits,
): WindowFrame {
  const roomX = Math.max(0, area.width - 2 * margin);
  const roomY = Math.max(0, area.height - 2 * margin);
  const width = Math.min(Math.max(frame.width, minWidth), roomX);
  const height = Math.min(Math.max(frame.height, minHeight), roomY);
  return {
    x: clamp(frame.x, margin, margin + roomX - width),
    y: clamp(frame.y, margin, margin + roomY - height),
    width,
    height,
  };
}

/** The window moved by a distance from where it stood, stopped at the edges of the screen. Its size stays. */
export function moveFrame(
  start: WindowFrame,
  dx: number,
  dy: number,
  { area, margin }: WindowLimits,
): WindowFrame {
  return {
    ...start,
    x: clamp(start.x + dx, margin, Math.max(margin, area.width - margin - start.width)),
    y: clamp(start.y + dy, margin, Math.max(margin, area.height - margin - start.height)),
  };
}

/** One axis of a resize: the moving side follows the pointer, the other side stays where it is. */
function resizeAxis(
  start: number,
  size: number,
  delta: number,
  side: "start" | "end" | undefined,
  min: number,
  margin: number,
  area: number,
): [number, number] {
  if (!side) return [start, size];
  const end = start + size;
  // A window already smaller than the minimum, on a small screen, may keep its size.
  const least = Math.min(min, size);
  if (side === "end") return [start, clamp(end + delta, start + least, Math.max(end, area - margin)) - start];
  const moved = clamp(start + delta, Math.min(start, margin), end - least);
  return [moved, end - moved];
}

/** The window resized by an edge or a corner that moved by a distance; the opposite sides stay in place. */
export function resizeFrame(
  start: WindowFrame,
  edge: WindowEdge,
  dx: number,
  dy: number,
  { area, minWidth, minHeight, margin }: WindowLimits,
): WindowFrame {
  const horizontal = edge.includes("e") ? "end" : edge.includes("w") ? "start" : undefined;
  const vertical = edge.includes("s") ? "end" : edge.includes("n") ? "start" : undefined;
  const [x, width] = resizeAxis(start.x, start.width, dx, horizontal, minWidth, margin, area.width);
  const [y, height] = resizeAxis(start.y, start.height, dy, vertical, minHeight, margin, area.height);
  return { x, y, width, height };
}
