import { useCallback, useEffect, useState } from "react";

/*
 * Where the card of a guided tour (common/tour) stands, and whether a person
 * has seen it.
 */

export type TourSide = "bottom" | "top" | "right" | "left";
type Size = { width: number; height: number };
type Box = Size & { left: number; top: number };

/** Places a card beside what it explains: on the wanted side, else where there is room, always on the screen. */
export function placeTourCard(
  target: Box | null,
  card: Size,
  screen: Size,
  { side = "bottom", gap = 14, margin = 12 }: { side?: TourSide; gap?: number; margin?: number } = {},
): { left: number; top: number } {
  const within = (n: number, size: number, room: number) =>
    Math.max(margin, Math.min(n, room - size - margin));
  const inside = (left: number, top: number) => ({
    left: within(left, card.width, screen.width),
    top: within(top, card.height, screen.height),
  });
  const middle = inside((screen.width - card.width) / 2, (screen.height - card.height) / 2);
  if (!target) return middle;
  const right = target.left + target.width;
  const bottom = target.top + target.height;
  const room: Record<TourSide, boolean> = {
    bottom: bottom + gap + card.height + margin <= screen.height,
    top: target.top - gap - card.height >= margin,
    right: right + gap + card.width + margin <= screen.width,
    left: target.left - gap - card.width >= margin,
  };
  const sides: TourSide[] = [side, "bottom", "top", "right", "left"];
  const chosen = sides.find((s) => room[s]);
  const x = target.left + target.width / 2 - card.width / 2;
  const y = target.top + target.height / 2 - card.height / 2;
  switch (chosen) {
    case "bottom":
      return inside(x, bottom + gap);
    case "top":
      return inside(x, target.top - gap - card.height);
    case "right":
      return inside(right + gap, y);
    case "left":
      return inside(target.left - gap - card.width, y);
    default:
      // It fills the screen: at the bottom, over it.
      return inside(middle.left, screen.height);
  }
}

/**
 * Opens a tour by itself the first time a person comes, and remembers that
 * they have seen it: `const tour = useTour("basvuru-turu")`, then
 * `<Tour {...tour} steps={…} />`. Start it again with `tour.onOpenChange(true)`.
 */
export function useTour(storageKey: string, { auto = true }: { auto?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!auto) return;
    try {
      if (window.localStorage.getItem(storageKey) === null) setOpen(true);
    } catch {
      // No storage (private mode): it does not open by itself every time.
    }
  }, [auto, storageKey]);
  const onOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) return;
      try {
        window.localStorage.setItem(storageKey, new Date().toISOString());
      } catch {
        // Not remembered.
      }
    },
    [storageKey],
  );
  return { open, onOpenChange };
}
