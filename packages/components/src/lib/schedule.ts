import { addDays, formatDayLong, formatRange, isSameDay, startOfDay, startOfWeek } from "./date";
import { formatTime, timeOfDay } from "./time";

/*
 * The maths of `common/schedule`: which events share a day, how they sit side
 * by side, the slots of a day, the days of a week, keyboard moves and swipes.
 * Framework-free and tested without a browser. Times are minutes from the top
 * of the grid (the start hour), so a layout is the same whatever the date.
 * Weeks start on Monday.
 */

/** Anything with a start and an end. */
export type TimeSpan = { start: Date; end: Date };

/** The hours a day grid shows. */
export type GridHours = { startHour: number; endHour: number };

/** Hours made legal: whole, 0–24, the end after the start (8–18 when they are not). */
export function gridHours(startHour = 8, endHour = 18): GridHours {
  const start = Math.min(23, Math.max(0, Math.floor(startHour)));
  const end = Math.min(24, Math.max(0, Math.ceil(endHour)));
  return end > start ? { startHour: start, endHour: end } : { startHour: 8, endHour: 18 };
}

/** The minutes a day grid covers: `(endHour - startHour) * 60`. */
export function gridMinutes(hours: GridHours): number {
  return (hours.endHour - hours.startHour) * 60;
}

/** The moment `minutes` after the grid's top on `day` (past the end of the day rolls into the next). */
export function atGridMinute(day: Date, hours: GridHours, minutes: number): Date {
  const d = startOfDay(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hours.startHour, minutes);
}

/** Where a span sits in a day's grid, in minutes from its top. */
export type GridSpan = { start: number; end: number; clippedStart: boolean; clippedEnd: boolean };

/**
 * A span clipped to one day's grid: minutes from the top, and whether the
 * grid cut off its start or end. `null` when it does not touch the grid. A
 * span shorter than `minMinutes` is drawn that long (an event shorter than a
 * slot would be too thin to read or press).
 */
export function clipToGrid(span: TimeSpan, day: Date, hours: GridHours, minMinutes = 0): GridSpan | null {
  const top = atGridMinute(day, hours, 0).getTime();
  const total = gridMinutes(hours);
  const startMin = (span.start.getTime() - top) / 60000;
  const rawEnd = (span.end.getTime() - top) / 60000;
  const endMin = Math.max(rawEnd, startMin + minMinutes);
  if (endMin <= 0 || startMin >= total) return null;
  const start = Math.max(0, startMin);
  const end = Math.min(total, Math.max(endMin, start + minMinutes));
  if (end <= start) return null;
  return { start, end, clippedStart: startMin < 0, clippedEnd: rawEnd > total };
}

/** An item placed in a day: its minutes, and its column among the items it overlaps. */
export type PlacedItem<T> = GridSpan & {
  item: T;
  /** 0-based column, from the left. */
  column: number;
  /** How many columns the group of overlapping items has; each takes `1 / columns` of the width. */
  columns: number;
};

/**
 * Lays out one day of events: overlapping ones sit side by side. Events that
 * touch each other in time (directly or through a third) form a group; inside
 * a group each takes the first column that is free when it starts, and every
 * event of the group is as wide as the group has columns. Ordered by start
 * (the longer first), which is also the order to read and tab through them.
 */
export function layoutDay<T extends TimeSpan>(
  items: readonly T[],
  day: Date,
  hours: GridHours,
  minMinutes = 0,
): PlacedItem<T>[] {
  const spans: { item: T; span: GridSpan; order: number }[] = [];
  items.forEach((item, order) => {
    const span = clipToGrid(item, day, hours, minMinutes);
    if (span) spans.push({ item, span, order });
  });
  spans.sort((a, b) => a.span.start - b.span.start || b.span.end - a.span.end || a.order - b.order);

  const placed: PlacedItem<T>[] = [];
  let group: PlacedItem<T>[] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;
  let columnEnds: number[] = [];
  const closeGroup = () => {
    for (const p of group) p.columns = columnEnds.length;
    group = [];
    columnEnds = [];
    groupEnd = Number.NEGATIVE_INFINITY;
  };

  for (const { item, span } of spans) {
    if (span.start >= groupEnd) closeGroup();
    let column = columnEnds.findIndex((end) => end <= span.start);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = span.end;
    groupEnd = Math.max(groupEnd, span.end);
    const entry: PlacedItem<T> = { ...span, item, column, columns: 1 };
    group.push(entry);
    placed.push(entry);
  }
  closeGroup();
  return placed;
}

/** One bookable slot. */
export type Slot = TimeSpan;

/**
 * The slots of a day, `slotMinutes` each from the grid's top; the last one is
 * shorter when the grid is not a whole number of slots.
 */
export function daySlots(day: Date, hours: GridHours, slotMinutes: number): Slot[] {
  const step = Math.max(1, Math.round(slotMinutes));
  const total = gridMinutes(hours);
  const slots: Slot[] = [];
  for (let at = 0; at < total; at += step) {
    slots.push({
      start: atGridMinute(day, hours, at),
      end: atGridMinute(day, hours, Math.min(at + step, total)),
    });
  }
  return slots;
}

/** Whether a span overlaps any of the `ranges` (touching ends do not overlap). */
export function overlapsAny(span: TimeSpan, ranges: readonly TimeSpan[] | undefined): boolean {
  return !!ranges?.some((r) => span.start < r.end && span.end > r.start);
}

/** Whether a span touches the calendar day `day` (an event that crosses midnight touches both days). */
export function touchesDay(span: TimeSpan, day: Date): boolean {
  const from = startOfDay(day);
  const to = addDays(from, 1);
  return span.start < to && (span.end > from || span.start >= from);
}

/** The seven days of the week containing `date`, Monday first. */
export function weekDays(date: Date): Date[] {
  const monday = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** The day `date` moved `direction` units on: a day for the day view, a week for the week view. */
export function shiftDate(date: Date, view: "day" | "week", direction: 1 | -1): Date {
  return addDays(startOfDay(date), (view === "week" ? 7 : 1) * direction);
}

/** The header text: "Çarşamba, 9 Aralık 2026" for a day, "7 – 13 Ara 2026" for a week. */
export function scheduleTitle(date: Date, view: "day" | "week"): string {
  if (view === "day") return formatDayLong(date);
  const monday = startOfWeek(date);
  return formatRange(monday, addDays(monday, 6));
}

/** "09:30–10:00": the time span of an event or slot (clock times only; the day is named elsewhere). */
export function formatTimeSpan(span: TimeSpan): string {
  return `${formatTime(timeOfDay(span.start))}–${formatTime(timeOfDay(span.end))}`;
}

/** The accessible name of an event: "09:30–10:00, Nikah işlemi, Salon 2". */
export function eventLabel(event: TimeSpan & { title: string; subtitle?: string }): string {
  return [formatTimeSpan(event), event.title, event.subtitle].filter(Boolean).join(", ");
}

/** The minutes from the grid's top to `now`, when `now` falls on `day` within the grid; otherwise `null`. */
export function nowMinutes(now: Date, day: Date, hours: GridHours): number | null {
  if (!isSameDay(now, day)) return null;
  const minutes = timeOfDay(now) + now.getSeconds() / 60 - hours.startHour * 60;
  return minutes >= 0 && minutes <= gridMinutes(hours) ? minutes : null;
}

/** A position in the grid of slots: which day column and which slot of it. */
export type SlotPosition = { day: number; slot: number };

/**
 * Where a key moves the focus among the slots: ↑ ↓ one slot, ← → one day,
 * Home and End the first and last slot of the day, PageUp and PageDown a
 * quarter of the day. Stays inside the grid; `null` for any other key.
 */
export function moveSlotFocus(
  at: SlotPosition,
  key: string,
  size: { days: number; slots: number },
): SlotPosition | null {
  const lastDay = Math.max(0, size.days - 1);
  const lastSlot = Math.max(0, size.slots - 1);
  const page = Math.max(1, Math.round(size.slots / 4));
  const clampDay = (n: number) => Math.min(lastDay, Math.max(0, n));
  const clampSlot = (n: number) => Math.min(lastSlot, Math.max(0, n));
  switch (key) {
    case "ArrowUp":
      return { day: at.day, slot: clampSlot(at.slot - 1) };
    case "ArrowDown":
      return { day: at.day, slot: clampSlot(at.slot + 1) };
    case "ArrowLeft":
      return { day: clampDay(at.day - 1), slot: at.slot };
    case "ArrowRight":
      return { day: clampDay(at.day + 1), slot: at.slot };
    case "Home":
      return { day: at.day, slot: 0 };
    case "End":
      return { day: at.day, slot: lastSlot };
    case "PageUp":
      return { day: at.day, slot: clampSlot(at.slot - page) };
    case "PageDown":
      return { day: at.day, slot: clampSlot(at.slot + page) };
    default:
      return null;
  }
}

/**
 * What a finished touch drag does on the phone's day view: `1` (the next day)
 * for a clear leftward swipe, `-1` for a rightward one, `0` for anything
 * short or more vertical than horizontal (that is scrolling).
 */
export function swipeDirection(drag: { dx: number; dy: number }, threshold = 48): -1 | 0 | 1 {
  if (Math.abs(drag.dx) < threshold || Math.abs(drag.dx) < Math.abs(drag.dy) * 1.5) return 0;
  return drag.dx < 0 ? 1 : -1;
}
