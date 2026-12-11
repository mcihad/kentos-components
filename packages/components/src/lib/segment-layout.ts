/*
 * How a row of choices (common/segmented) uses the room it has. Framework-free.
 */

/** `equal`: the same width each; `auto`: by their texts; `tight`: with less room around them; `wrap`: several rows. */
export type SegmentLayout = { mode: "equal" | "auto" | "tight" | "wrap"; columns: number };

/**
 * The best layout for segments of these natural widths: one row of equal ones
 * if they fit, one row by the texts, then rows as even as they can be (four
 * in two rows of two, not three and one).
 */
export function segmentLayout(
  widths: readonly number[],
  available: number,
  { gap = 2, slack = 0 }: { gap?: number; slack?: number } = {},
): SegmentLayout {
  const n = widths.length;
  const widest = Math.max(0, ...widths);
  const sum = widths.reduce((a, b) => a + b, 0) + gap * (n - 1);
  // Widths are rounded to fractions of a pixel.
  const room = available + 0.1;
  if (widest * n + gap * (n - 1) <= room) return { mode: "equal", columns: n };
  if (sum <= room) return { mode: "auto", columns: n };
  if (sum - slack * n <= room) return { mode: "tight", columns: n };
  const most = Math.min(n, Math.max(1, Math.floor((room + gap) / (widest - slack + gap))));
  return { mode: "wrap", columns: Math.ceil(n / Math.max(2, Math.ceil(n / most))) };
}
