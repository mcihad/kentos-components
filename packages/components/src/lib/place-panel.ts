/*
 * Where a panel drawn in place (a menu under its button, not in a portal)
 * opens so that it can be seen: below its anchor, or above it where there is
 * no room, and never past the sides of the window.
 */

export type PanelPlace = {
  side: "bottom" | "top";
  /** The anchor's edge the panel lines up with; `shift` is neither, see `left`. */
  align: "start" | "end" | "shift";
  /** The panel's left edge, from the anchor's. */
  left: number;
  /** The most height there is for it on either side. */
  room: number;
};

/** Places a panel beside its anchor, both in window coordinates. */
export function placePanel(
  anchor: { left: number; right: number; top: number; bottom: number },
  panel: { width: number; height: number },
  screen: { width: number; height: number },
  { gap = 6, margin = 12 }: { gap?: number; margin?: number } = {},
): PanelPlace {
  const below = screen.height - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;
  const side = panel.height <= below || below >= above ? "bottom" : "top";
  const room = Math.max(0, below, above);
  if (anchor.left + panel.width <= screen.width - margin) return { side, align: "start", left: 0, room };
  const fromEnd = anchor.right - panel.width;
  if (fromEnd >= margin) return { side, align: "end", left: fromEnd - anchor.left, room };
  const left = Math.max(margin, screen.width - margin - panel.width);
  return { side, align: "shift", left: left - anchor.left, room };
}
