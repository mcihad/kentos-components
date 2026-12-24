import { type RefObject, useLayoutEffect } from "react";

/*
 * Labels along a scale (slider marks, brush ticks): when they do not all fit,
 * every second, third… one shows, so what is left is still evenly spaced.
 * And items in a row, where a counter ("+3") stands for the ones without room.
 */

/**
 * Which labels to show, given where each one starts and ends. The first is
 * always among them; with `keepLast` (it marks the scale's end) the last is
 * too, when it fits beside the rest.
 */
export function fitLabels(
  boxes: readonly { left: number; right: number }[],
  { gap = 6, keepLast = false }: { gap?: number; keepLast?: boolean } = {},
): number[] {
  const last = boxes.length - 1;
  const apart = (a: number, b: number) => (boxes[b]?.left ?? 0) - (boxes[a]?.right ?? 0) >= gap;
  for (let stride = 1; stride <= last; stride++) {
    const shown = boxes.map((_, i) => i).filter((i) => i % stride === 0);
    if (!shown.every((i, k) => k === 0 || apart(shown[k - 1] as number, i))) continue;
    const end = shown[shown.length - 1] as number;
    return keepLast && end !== last && apart(end, last) ? [...shown, last] : shown;
  }
  return last < 0 ? [] : [0];
}

/** Hides the children of `ref` that do not fit beside each other; `key` changes when the labels do. */
export function useFitLabels(ref: RefObject<HTMLElement | null>, key: string, keepLast = false) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: new labels are measured again.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const hideOthers = () => {
      const labels = [...box.children] as HTMLElement[];
      const shown = new Set(
        fitLabels(
          labels.map((label) => label.getBoundingClientRect()),
          { keepLast },
        ),
      );
      labels.forEach((label, i) => {
        label.style.visibility = shown.has(i) ? "" : "hidden";
      });
    };
    hideOthers();
    const observer = new ResizeObserver(hideOthers);
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref, key, keepLast]);
}

/**
 * How many items of a row have room beside each other, when a counter ("+3") takes the place of the rest: all of them,
 * or as many as leave room for the counter, and at least one, however narrow the row is. With `more` there are items
 * beyond these, so the counter is always there.
 */
export function fitRow(
  widths: readonly number[],
  { room, gap, counter, more = false }: { room: number; gap: number; counter: number; more?: boolean },
): number {
  // A row that is as wide as its items fits them exactly, but for the last digits of the numbers.
  const limit = room + 0.1;
  const all = widths.reduce((sum, width) => sum + width + gap, -gap);
  if (!more && all <= limit) return widths.length;
  let used = 0;
  let count = 0;
  for (const width of widths) {
    if (used + width + gap + counter > limit) break;
    used += width + gap;
    count++;
  }
  return Math.min(widths.length, Math.max(1, count));
}
