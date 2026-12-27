/*
 * Sums behind the range controls (common/range-input, common/range-brush,
 * charts/range-chart): number ranges, uneven scales, spans drawn and moved
 * with a pointer, bars of a distribution. Framework-free.
 */

/** A range of numbers; null where it is open: `{ from: 100, to: null }` is "100 and more". */
export type NumberRange = { from: number | null; to: number | null };

/** Whether a range limits anything. */
export function isRangeSet(range: NumberRange): boolean {
  return range.from !== null || range.to !== null;
}

/** Whether a number is in a range, ends included. */
export function inRange(n: number, range: NumberRange): boolean {
  return (range.from === null || n >= range.from) && (range.to === null || n <= range.to);
}

/** A range the right way round. */
export function orderRange({ from, to }: NumberRange): NumberRange {
  return from !== null && to !== null && from > to ? { from: to, to: from } : { from, to };
}

export const clampNumber = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** The nearest step counted from `min`, without the dust of floating point: 0.1 × 3 is 0.3. */
export function snapNumber(n: number, min: number, step: number): number {
  if (!(step > 0)) return n;
  return Number((min + Math.round((n - min) / step) * step).toFixed(6));
}

/** Where a value stands on a scale of uneven stops, counted in stops: 1.5 is halfway from the second to the third. */
export function stopPosition(value: number, stops: readonly number[]): number {
  const last = stops.length - 1;
  if (last < 1 || value <= (stops[0] as number)) return 0;
  if (value >= (stops[last] as number)) return last;
  const at = stops.findIndex((s) => s > value) - 1;
  const low = stops[at] as number;
  return at + (value - low) / ((stops[at + 1] as number) - low);
}

/** The stop at a position. */
export function stopValue(position: number, stops: readonly number[]): number {
  return stops[clampNumber(Math.round(position), 0, stops.length - 1)] ?? 0;
}

const written = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 6 });

/** A number as people write it: "1.250,5". */
export function writeNumber(n: number | null): string {
  return n === null ? "" : written.format(n);
}

// Dots before groups of three are thousands, unless a zero stands before them; any other is a decimal point.
const inThousands = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d*)?$/;
const plain = /^(?:\d+[.,]?\d*|[.,]\d+)$/;

/**
 * Reads a number as people write it: "1.250", "1250,5", "₺ 1.250.000", "2.5", "0.250". Null when there is none, and
 * when something else stands between its digits, such as in "3x5", or its commas stand between thousands.
 */
export function readNumber(text: string): number | null {
  // Its unit may stand on either side, and a minus on either side of the unit: "-₺40". The dot of "TL. 5" is not its own.
  const found = /^(\D*?)((?:(?<!\p{L})[.,])?\d[\d.,\s]*)(?!\s*[-−–])\D*$/u.exec(text);
  const [, before = "", digits = ""] = found ?? [];
  const t = digits.replace(/\s/g, "");
  const whole = inThousands.test(t) ? t.replaceAll(".", "") : t;
  if (!plain.test(whole)) return null;
  const n = Number(whole.replace(",", "."));
  return /[-−–]/.test(before) ? -n : n;
}

/** A stretch of a scale, `[start, end]`. */
export type Span = readonly [start: number, end: number];

/** What a span may be. */
export type SpanLimits = {
  min: number;
  max: number;
  /** The scale's smallest part; 0 for none. */
  step: number;
  /** Shortest and longest span; by default one step and the whole scale. */
  minSpan?: number;
  maxSpan?: number;
};

const widths = ({ min, max, step, minSpan, maxSpan }: SpanLimits) => {
  const whole = max - min;
  const widest = Math.min(whole, maxSpan ?? whole);
  return { narrow: Math.min(widest, Math.max(step, minSpan ?? 0)), widest };
};

/**
 * The span from a fixed end to the pointer. It turns over when the pointer
 * passes the fixed end and keeps between the shortest and the longest span.
 * `whole` takes in every step it touches, as when drawing over bars; without
 * it the pointer's end goes to the nearest step.
 */
export function drawSpan(anchor: number, at: number, limits: SpanLimits, whole = false): Span {
  const { min, max, step } = limits;
  const { narrow, widest } = widths(limits);
  const cell = step > 0 ? step : 1;
  const down = (n: number) =>
    step > 0 ? Number((min + Math.floor((n - min) / cell + 1e-9) * cell).toFixed(6)) : n;
  const up = (n: number) =>
    step > 0 ? Number((min + Math.ceil((n - min) / cell - 1e-9) * cell).toFixed(6)) : n;
  const point = clampNumber(at, min, max);
  const fixed = clampNumber(anchor, min, max);
  const back = point < fixed;
  const near = whole ? (back ? up(fixed) : down(fixed)) : snapNumber(fixed, min, step);
  const far = whole ? (back ? down(point) : up(point)) : snapNumber(point, min, step);
  const width = clampNumber(Math.abs(far - near), narrow, widest);
  const start = clampNumber(back ? near - width : near, min, max - width);
  return [start, Number((start + width).toFixed(6))];
}

/** A span pushed along the scale, as long as before. */
export function moveSpan(span: Span, by: number, { min, max, step }: SpanLimits): Span {
  const width = span[1] - span[0];
  const start = clampNumber(snapNumber(span[0] + by, min, step), min, max - width);
  return [start, Number((start + width).toFixed(6))];
}

/** A span with one end somewhere else; the ends do not pass each other. */
export function resizeSpan(span: Span, end: 0 | 1, at: number, limits: SpanLimits): Span {
  const { narrow, widest } = widths(limits);
  const fixed = span[end === 0 ? 1 : 0];
  const point = snapNumber(at, limits.min, limits.step);
  return end === 0
    ? [clampNumber(point, Math.max(limits.min, fixed - widest), fixed - narrow), fixed]
    : [fixed, clampNumber(point, fixed + narrow, Math.min(limits.max, fixed + widest))];
}

/** Whether a span is the whole scale. */
export function isWholeSpan(span: Span, { min, max }: Pick<SpanLimits, "min" | "max">): boolean {
  return span[0] <= min && span[1] >= max;
}

/** What a pointer at `x` takes hold of. All in pixels; `reach` is how near an end it must be. */
export function spanPart(
  x: number,
  start: number,
  end: number,
  reach: number,
): "start" | "end" | "inside" | "outside" {
  // Inside a narrow span the ends leave its middle free to be moved.
  const inner = Math.min(reach, (end - start) / 4);
  const toStart = x >= start - reach && x <= start + inner;
  const toEnd = x <= end + reach && x >= end - inner;
  if (toStart && toEnd) return x - start < end - x ? "start" : "end";
  if (toStart) return "start";
  if (toEnd) return "end";
  return x > start && x < end ? "inside" : "outside";
}

/** Counts values in bars of equal width: the distribution behind a range control. */
export function countBars(
  values: readonly number[],
  { min, max, bars }: { min: number; max: number; bars: number },
): { from: number; to: number; count: number }[] {
  const width = (max - min) / bars;
  const out = Array.from({ length: bars }, (_, i) => ({
    from: min + i * width,
    to: min + (i + 1) * width,
    count: 0,
  }));
  for (const v of values) {
    if (v < min || v > max) continue;
    const bar = out[Math.min(bars - 1, Math.floor((v - min) / width))];
    if (bar) bar.count += 1;
  }
  return out;
}
