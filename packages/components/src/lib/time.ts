import { clampDay, isSameDay, startOfDay, today } from "./date";

/*
 * Time of day as whole minutes since midnight (0–1439): parsing what people
 * type, 24-hour formatting ("09:30", the Turkish convention), the list of
 * times a picker offers, and the maths that joins a time to a day.
 *
 * Framework-free; the time fields (common/time-picker, common/date-time-picker)
 * are built on it.
 */

/** Minutes in a day; the largest time of day is one minute less. */
export const minutesPerDay = 1440;

const lastMinute = minutesPerDay - 1;

/**
 * Reads a time of day, typed or stored, as minutes since midnight; null when
 * it is not a time. Accepts "9" (09:00), "930" and "0930" (09:30), "09:30",
 * "9.30", "9,30", "9 30" and "09:30:15" (seconds are dropped).
 */
export function parseTime(text: string): number | null {
  const t = text.trim();
  let h: number;
  let m: number;
  const clock = /^(\d{1,2})(?:[:.,\s])(\d{1,2})(?::\d{2}(?:\.\d+)?)?$/.exec(t);
  const digits = /^\d{1,4}$/.exec(t);
  if (clock) {
    [h, m] = [Number(clock[1]), Number(clock[2])];
  } else if (digits) {
    // "9", "09" are hours; "930" is 9:30; "0930" is 09:30.
    if (t.length <= 2) [h, m] = [Number(t), 0];
    else [h, m] = [Number(t.slice(0, -2)), Number(t.slice(-2))];
  } else {
    return null;
  }
  return h < 24 && m < 60 ? h * 60 + m : null;
}

/** Minutes since midnight as "09:30" (24-hour, two digits each); out-of-range values are clamped to the day. */
export function formatTime(minutes: number): string {
  const total = Number.isFinite(minutes) ? Math.min(lastMinute, Math.max(0, Math.round(minutes))) : 0;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Shapes what is typed into a time field as "SS:DD": keeps digits, adds the
 * colon ("930" → "09:30", "9." → "09:") and pads an hour that cannot take a
 * second digit ("93" → "09:3").
 */
export function maskTimeInput(text: string): string {
  let h = "";
  let m = "";
  let colon = false;
  for (const ch of text) {
    if (ch >= "0" && ch <= "9") {
      if (colon) {
        // A first minute digit above 5 cannot take a second one.
        if (m.length === 1 && m > "5") continue;
        if (m.length < 2) m += ch;
      } else if (h.length === 0) {
        h = ch;
      } else if (h.length === 1) {
        if (h > "2" || (h === "2" && ch > "3")) {
          // "93" is 09:3, "24" is 02:4: the first digit was the whole hour.
          h = `0${h}`;
          colon = true;
          m = ch;
        } else {
          h += ch;
        }
      } else {
        colon = true;
        m = ch;
      }
    } else if (":.,;-/ ".includes(ch) && !colon && h.length > 0) {
      if (h.length === 1) h = `0${h}`;
      colon = true;
    }
  }
  return colon ? `${h}:${m}` : h;
}

/**
 * The times a picker offers: multiples of `step` minutes from `min` to `max`
 * (both inclusive, default the whole day; step default 15). The list follows
 * the clock, not `min`: min 08:10 with step 30 starts at 08:30. `include` adds
 * one more time (a typed 09:07) when it lies between min and max.
 */
export function timeOptions({
  min = 0,
  max = lastMinute,
  step = 15,
  include,
}: {
  min?: number;
  max?: number;
  step?: number;
  include?: number | null;
} = {}): number[] {
  const s = Math.max(1, Math.floor(step) || 1);
  const from = Math.max(0, min);
  const to = Math.min(lastMinute, max);
  const out: number[] = [];
  for (let t = Math.ceil(from / s) * s; t <= to; t += s) out.push(t);
  if (include != null && include >= from && include <= to && !out.includes(include)) {
    out.push(include);
    out.sort((a, b) => a - b);
  }
  return out;
}

/** Keeps a time between `min` and `max` (either may be left out); the day's ends by default. */
export function clampTime(minutes: number, min?: number | null, max?: number | null): number {
  const lo = min ?? 0;
  const hi = max ?? lastMinute;
  return Math.min(Math.max(minutes, lo), Math.max(lo, hi));
}

/** Rounds a time to a multiple of `step` ("nearest" by default; halves go up), staying within the day. */
export function roundTime(
  minutes: number,
  step: number,
  mode: "nearest" | "floor" | "ceil" = "nearest",
): number {
  const s = Math.max(1, Math.floor(step) || 1);
  const q = minutes / s;
  const n = mode === "floor" ? Math.floor(q) : mode === "ceil" ? Math.ceil(q) : Math.round(q);
  return Math.min(Math.max(0, n * s), Math.floor(lastMinute / s) * s);
}

/** The listed time closest to `minutes` (the earlier one on a tie); null for an empty list. */
export function nearestTime(options: readonly number[], minutes: number): number | null {
  let best: number | null = null;
  for (const t of options) {
    if (best === null || Math.abs(t - minutes) < Math.abs(best - minutes)) best = t;
  }
  return best;
}

/** The minutes since midnight of a Date's clock time. */
export function timeOfDay(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

/** A new Date on the same day as `day` at the given time (seconds zero). */
export function withTime(day: Date, minutes: number): Date {
  const t = Math.min(lastMinute, Math.max(0, Math.round(minutes)));
  const out = startOfDay(day);
  out.setHours(Math.floor(t / 60), t % 60, 0, 0);
  return out;
}

/**
 * The time limits `min` / `max` (Dates) put on one day: a bound applies only
 * on its own day, every other allowed day has the whole day.
 */
export function timeBounds(day: Date, min?: Date | null, max?: Date | null): { min?: number; max?: number } {
  return {
    min: min && isSameDay(day, min) ? timeOfDay(min) : undefined,
    max: max && isSameDay(day, max) ? timeOfDay(max) : undefined,
  };
}

/**
 * The moment after picking `day` in a date-and-time field: the clock time of
 * `current` stays (`fallback` minutes when there is none yet, 09:00 by
 * default), moved inside what `min` / `max` allow on that day.
 */
export function applyDay(
  current: Date | null,
  day: Date,
  { min, max, fallback = 540 }: { min?: Date | null; max?: Date | null; fallback?: number } = {},
): Date {
  const bounds = timeBounds(day, min, max);
  return withTime(day, clampTime(current ? timeOfDay(current) : fallback, bounds.min, bounds.max));
}

/**
 * The moment after picking a time in a date-and-time field: the day of
 * `current` stays (with no value yet, today or the nearest day `min` / `max`
 * allow), the time moved inside what that day allows.
 */
export function applyTime(
  current: Date | null,
  minutes: number,
  { min, max }: { min?: Date | null; max?: Date | null } = {},
): Date {
  const day = current ? startOfDay(current) : clampDay(today(), min, max);
  const bounds = timeBounds(day, min, max);
  return withTime(day, clampTime(minutes, bounds.min, bounds.max));
}
