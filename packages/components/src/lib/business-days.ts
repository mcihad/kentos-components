import { addDays, addMonths, compareDays, startOfDay } from "./date";

/*
 * Working days and legal deadlines in Turkey. The public holidays of law
 * 2429 are built in: the fixed national days, Ramazan Bayramı (3 days) and
 * Kurban Bayramı (4 days) with their half-day eves, and the afternoon of 28
 * Ekim. Saturdays and Sundays are not working days.
 *
 * The religious holidays follow the Hijri calendar. The years Diyanet has
 * announced are in a table; other years are worked out from the Umm al-Qura
 * calendar the browser knows (`estimated: true`), which has matched Diyanet
 * in every announced year. Days the government adds (idari izin, a bridge
 * day) and local holidays come from the application through `extra`.
 *
 *   const due = legalDeadline(received, 15, "businessDays");   // bilgi edinme
 *   deadlineStatus(due).state;                                  // "open" | "soon" | "today" | "overdue"
 */

/** A day off: a public holiday, its eve, or a day the application adds. */
export type Holiday = {
  /** The day (local midnight). */
  date: Date;
  /** Turkish name ("Ramazan Bayramı 1. gün", "Cumhuriyet Bayramı arifesi"). */
  name: string;
  /** Only the afternoon is off (an eve, 28 Ekim). */
  half?: boolean;
  /** Worked out from the Umm al-Qura calendar, not yet announced by Diyanet. */
  estimated?: boolean;
};

/** Which days count as working days. Make one with `workCalendar`. */
export type WorkCalendar = {
  /** The holiday on a day, if there is one (a full day wins over a half day). */
  holidayOn(day: Date): Holiday | undefined;
  /** Whether a day is a working day: a weekday that is not a holiday. */
  isWorkday(day: Date): boolean;
};

/** Options of `workCalendar`. */
export type WorkCalendarOptions = {
  /** The holidays of a year; `turkishHolidays` by default. */
  holidays?: (year: number) => readonly Holiday[];
  /** Days off besides those: idari izin, local holidays. */
  extra?: readonly Holiday[];
  /** Working weekdays, 0 = Sunday; Monday to Friday by default. */
  workdays?: readonly number[];
  /**
   * A half-day holiday (an eve) is a day off (`"off"`, default: a deadline
   * that ends on it moves to the next working day, as courts read it) or a
   * working day (`"work"`).
   */
  halfDays?: "off" | "work";
};

/** Ramazan and Kurban Bayramı first days as Diyanet announced them, "MM-DD". */
const announced: Record<number, readonly [ramazan: string, kurban: string]> = {
  2024: ["04-10", "06-16"],
  2025: ["03-30", "06-06"],
  2026: ["03-20", "05-27"],
  2027: ["03-09", "05-16"],
};

const fixed: readonly [month: number, day: number, name: string, half?: boolean][] = [
  [1, 1, "Yılbaşı"],
  [4, 23, "Ulusal Egemenlik ve Çocuk Bayramı"],
  [5, 1, "Emek ve Dayanışma Günü"],
  [5, 19, "Atatürk'ü Anma, Gençlik ve Spor Bayramı"],
  [7, 15, "Demokrasi ve Millî Birlik Günü"],
  [8, 30, "Zafer Bayramı"],
  [10, 28, "Cumhuriyet Bayramı arifesi", true],
  [10, 29, "Cumhuriyet Bayramı"],
];

let hijri: Intl.DateTimeFormat | null | undefined;
/** A formatter of the Umm al-Qura calendar, or null where the browser lacks it. */
function hijriFormat(): Intl.DateTimeFormat | null {
  if (hijri !== undefined) return hijri;
  try {
    const format = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" });
    hijri = format.resolvedOptions().calendar === "islamic-umalqura" ? format : null;
  } catch {
    hijri = null;
  }
  return hijri;
}

/** The first days of Ramazan Bayramı (1 Şevval) and Kurban Bayramı (10 Zilhicce) in a Gregorian year, from Umm al-Qura. */
function estimateFeasts(year: number): { ramazan: Date[]; kurban: Date[] } {
  const found = { ramazan: [] as Date[], kurban: [] as Date[] };
  const format = hijriFormat();
  if (!format) return found;
  for (let day = new Date(year, 0, 1); day.getFullYear() === year; day = addDays(day, 1)) {
    const parts = format.formatToParts(day);
    const month = parts.find((p) => p.type === "month")?.value;
    const date = parts.find((p) => p.type === "day")?.value;
    if (month === "10" && date === "1") found.ramazan.push(day);
    if (month === "12" && date === "10") found.kurban.push(day);
  }
  return found;
}

function feast(first: Date, name: string, days: number, estimated: boolean): Holiday[] {
  const flag = estimated ? { estimated } : {};
  return [
    { date: addDays(first, -1), name: `${name} arifesi`, half: true, ...flag },
    ...Array.from({ length: days }, (_, i) => ({
      date: addDays(first, i),
      name: `${name} ${i + 1}. gün`,
      ...flag,
    })),
  ];
}

const byYear = new Map<number, readonly Holiday[]>();

/**
 * The public holidays of a year in Turkey, in date order: fixed national
 * days, both bayrams with their eves (a bayram near New Year can put its eve
 * in the year before). Religious days outside the announced years are
 * `estimated`; where the browser has no Hijri calendar they are left out.
 */
export function turkishHolidays(year: number): readonly Holiday[] {
  const cached = byYear.get(year);
  if (cached) return cached;
  const list: Holiday[] = fixed
    .filter(([month, day]) => !(month === 7 && day === 15 && year < 2017))
    .map(([month, day, name, half]) => ({
      date: new Date(year, month - 1, day),
      name,
      ...(half ? { half } : {}),
    }));
  const known = announced[year];
  if (known) {
    const at = (md: string) => new Date(year, Number(md.slice(0, 2)) - 1, Number(md.slice(3)));
    list.push(
      ...feast(at(known[0]), "Ramazan Bayramı", 3, false),
      ...feast(at(known[1]), "Kurban Bayramı", 4, false),
    );
  } else {
    const { ramazan, kurban } = estimateFeasts(year);
    for (const d of ramazan) list.push(...feast(d, "Ramazan Bayramı", 3, true));
    for (const d of kurban) list.push(...feast(d, "Kurban Bayramı", 4, true));
  }
  const sorted = list
    .filter((h) => h.date.getFullYear() === year)
    .sort((a, b) => compareDays(a.date, b.date));
  byYear.set(year, sorted);
  return sorted;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A working-day calendar: Turkish public holidays and Monday–Friday unless told otherwise. */
export function workCalendar({
  holidays = turkishHolidays,
  extra = [],
  workdays = [1, 2, 3, 4, 5],
  halfDays = "off",
}: WorkCalendarOptions = {}): WorkCalendar {
  const years = new Map<number, Map<string, Holiday>>();
  const put = (map: Map<string, Holiday>, h: Holiday) => {
    const key = dayKey(h.date);
    const had = map.get(key);
    if (!had || (had.half && !h.half)) map.set(key, h);
  };
  const ofYear = (year: number) => {
    let map = years.get(year);
    if (!map) {
      map = new Map();
      for (const h of holidays(year)) put(map, h);
      for (const h of extra) if (h.date.getFullYear() === year) put(map, h);
      years.set(year, map);
    }
    return map;
  };
  const holidayOn = (day: Date) => ofYear(day.getFullYear()).get(dayKey(day));
  return {
    holidayOn,
    isWorkday(day) {
      if (!workdays.includes(day.getDay())) return false;
      const h = holidayOn(day);
      return !h || (h.half === true && halfDays === "work");
    },
  };
}

/** The default calendar: Turkish public holidays, Monday to Friday, eves off. */
export const turkeyWorkCalendar: WorkCalendar = workCalendar();

// A year has about 250 working days; no real span needs more steps than this.
const maxSteps = 20_000;

/** Whether a day is a working day. */
export function isBusinessDay(day: Date, calendar: WorkCalendar = turkeyWorkCalendar): boolean {
  return calendar.isWorkday(startOfDay(day));
}

/** The day itself when it is a working day, else the first working day after it. */
export function nextBusinessDay(day: Date, calendar: WorkCalendar = turkeyWorkCalendar): Date {
  let d = startOfDay(day);
  for (let i = 0; i < maxSteps && !calendar.isWorkday(d); i++) d = addDays(d, 1);
  return d;
}

/**
 * The working day `n` working days after a day (before it for a negative
 * `n`); the day itself does not count. `n = 0` gives the day itself, or the
 * next working day.
 */
export function addBusinessDays(day: Date, n: number, calendar: WorkCalendar = turkeyWorkCalendar): Date {
  if (n === 0) return nextBusinessDay(day, calendar);
  const step = n > 0 ? 1 : -1;
  let d = startOfDay(day);
  let left = Math.abs(Math.trunc(n));
  for (let i = 0; i < maxSteps && left > 0; i++) {
    d = addDays(d, step);
    if (calendar.isWorkday(d)) left--;
  }
  return d;
}

/**
 * Working days after `from` up to and including `to`: Monday → Thursday of
 * the same week is 3. Negative when `to` is before `from`, 0 on the same day.
 */
export function businessDaysBetween(
  from: Date,
  to: Date,
  calendar: WorkCalendar = turkeyWorkCalendar,
): number {
  const order = compareDays(to, from);
  if (order === 0) return 0;
  const step = order > 0 ? 1 : -1;
  const end = startOfDay(to);
  let d = startOfDay(from);
  let count = 0;
  for (let i = 0; i < maxSteps && compareDays(d, end) !== 0; i++) {
    // Going back, the day being left counts (from is "after" to).
    if (step < 0 && calendar.isWorkday(d)) count++;
    d = addDays(d, step);
    if (step > 0 && calendar.isWorkday(d)) count++;
  }
  return count * step;
}

/** How a deadline is counted. */
export type DeadlineUnit = "businessDays" | "days" | "weeks" | "months";

/**
 * The last day of a period that starts on a day (the day itself does not
 * count). `businessDays` counts working days only. Days, weeks and months
 * run on the calendar; when the last day is not a working day, the period
 * ends on the next working day (HMK 93, İYUK 8).
 */
export function legalDeadline(
  start: Date,
  amount: number,
  unit: DeadlineUnit,
  calendar: WorkCalendar = turkeyWorkCalendar,
): Date {
  if (unit === "businessDays") return addBusinessDays(start, amount, calendar);
  const end =
    unit === "months"
      ? addMonths(startOfDay(start), amount)
      : addDays(startOfDay(start), unit === "weeks" ? amount * 7 : amount);
  return nextBusinessDay(end, calendar);
}

/** Where a deadline stands: well ahead, close, its last day, or past it. */
export type DeadlineState = "open" | "soon" | "today" | "overdue";

/** The result of `deadlineStatus`. */
export type DeadlineStatus = {
  state: DeadlineState;
  /** Working days left after today up to the last day; negative once past. */
  businessDays: number;
  /** Calendar days from today to the last day; negative once past (−2: two days late). */
  days: number;
};

/**
 * Where a deadline stands today. `soon` when at most `soonWithin` working
 * days are left (3 by default).
 */
export function deadlineStatus(
  due: Date,
  {
    now = new Date(),
    soonWithin = 3,
    calendar = turkeyWorkCalendar,
  }: { now?: Date; soonWithin?: number; calendar?: WorkCalendar } = {},
): DeadlineStatus {
  const days = Math.round(compareDays(due, now) / 86_400_000);
  const businessDays = businessDaysBetween(now, due, calendar);
  const state: DeadlineState =
    days < 0 ? "overdue" : days === 0 ? "today" : businessDays <= soonWithin ? "soon" : "open";
  return { state, businessDays, days };
}
