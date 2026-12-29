/*
 * Number and date formatting for KentOS interfaces, in Turkish (tr-TR).
 * Plain numbers, bigints and Date values only: applications convert their
 * own types (protobuf Timestamp, ISO strings) to Date first.
 */

const numberFmt = new Intl.NumberFormat("tr-TR");
const compactFmt = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
const percentFmt = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
const wholeFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const tenthFmt = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 });

/** Options of the date formatters. */
export type DateFormatOptions = {
  /**
   * IANA time zone to show the instant in, e.g. "Europe/Istanbul". Default:
   * the runtime's own zone, which differs between a server and a browser.
   * Use "UTC" for calendar days stored as midnight UTC.
   */
  timeZone?: string;
};

/** A tr-TR date formatter that can be rebuilt for a time zone, cached per zone. */
function dateFormatter(options: Intl.DateTimeFormatOptions) {
  const own = new Intl.DateTimeFormat("tr-TR", options);
  const zones = new Map<string, Intl.DateTimeFormat>();
  return ({ timeZone }: DateFormatOptions = {}): Intl.DateTimeFormat => {
    if (!timeZone) return own;
    let zoned = zones.get(timeZone);
    if (!zoned) {
      zoned = new Intl.DateTimeFormat("tr-TR", { ...options, timeZone });
      zones.set(timeZone, zoned);
    }
    return zoned;
  };
}

const dateTimeFmt = dateFormatter({
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dateFmt = dateFormatter({ day: "numeric", month: "short", year: "numeric" });
const shortDateFmt = dateFormatter({ day: "numeric", month: "short" });
const timeFmt = dateFormatter({ hour: "2-digit", minute: "2-digit" });
const clockFmt = dateFormatter({ hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** A number or a bigint (64-bit counters arrive as bigint). */
export type Numeric = number | bigint;

/** 12.345 */
export function formatNumber(n: Numeric): string {
  return numberFmt.format(n);
}

const decimalFmts = new Map<number, Intl.NumberFormat>();

/**
 * 1.284,50: at least so many digits after the comma, so that measured values under one another line up by it. A value that is
 * known more exactly keeps its third digit.
 */
export function formatDecimals(n: Numeric, digits: number): string {
  let format = decimalFmts.get(digits);
  if (!format) {
    format = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: digits,
      maximumFractionDigits: Math.max(digits, 3),
    });
    decimalFmts.set(digits, format);
  }
  return format.format(n);
}

/**
 * How many digits after the comma the most exact of some values has, up to `most`. With `formatDecimals` the values of a
 * column, such as those of one device, then line up by the comma without a zero too many.
 */
export function decimalsOf(values: Iterable<number>, most = 3): number {
  let digits = 0;
  for (const value of values) {
    // Rounded first: a computed 2,87 is often 2,8700000000000045.
    const [, decimals = ""] = value.toFixed(most).split(".");
    digits = Math.max(digits, decimals.replace(/0+$/, "").length);
  }
  return digits;
}

/** 1,2 B / 3,4 Mn for large numbers, exact below 10.000. */
export function formatCompact(n: Numeric): string {
  const v = typeof n === "bigint" ? Number(n) : n;
  return Math.abs(v) < 10_000 ? numberFmt.format(v) : compactFmt.format(v);
}

/** %12,5 */
export function formatPercent(ratio: number): string {
  return percentFmt.format(ratio);
}

/** 26 Eylül 2026 14:32:05 */
export function formatDateTime(d: Date, options?: DateFormatOptions): string {
  return dateTimeFmt(options).format(d);
}

/** 26 Eyl 2026 */
export function formatDate(d: Date, options?: DateFormatOptions): string {
  return dateFmt(options).format(d);
}

/**
 * Compact relative time for lists: "az önce", "5 dk önce", "3 sa önce",
 * "2 gün önce", then a date.
 */
export function formatRelative(date: Date, now = Date.now()): string {
  const diff = Math.round((now - date.getTime()) / 1000);
  const future = diff < 0;
  const s = Math.abs(diff);
  if (s < 45) return future ? "birazdan" : "az önce";
  // Pick the unit by the rounded amount, so 59.6 minutes reads "1 sa", not "60 dk".
  const minutes = Math.max(1, Math.round(s / 60));
  const hours = Math.round(s / 3600);
  const days = Math.round(s / 86_400);
  let text: string;
  if (minutes < 60) text = `${minutes} dk`;
  else if (hours < 24) text = `${hours} sa`;
  else if (days < 30) text = `${days} gün`;
  else return formatDate(date);
  return future ? `${text} sonra` : `${text} önce`;
}

/** 14:32 */
export function formatTime(d: Date, options?: DateFormatOptions): string {
  return timeFmt(options).format(d);
}

/** 14:32:05 */
export function formatClock(d: Date, options?: DateFormatOptions): string {
  return clockFmt(options).format(d);
}

/** 26 Eyl */
export function formatShortDate(d: Date, options?: DateFormatOptions): string {
  return shortDateFmt(options).format(d);
}

/** 1,4 MB */
export function formatBytes(n: Numeric): string {
  let v = typeof n === "bigint" ? Number(n) : n;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${(v < 10 && i > 0 ? tenthFmt : wholeFmt).format(v)} ${units[i]}`;
}

/** 3 sa 12 dk, 42 sn, 850 ms */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} sn`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} dk ${s % 60} sn`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} sa ${m % 60} dk`;
  return `${Math.floor(h / 24)} gün ${h % 24} sa`;
}

/** Initials for avatars: "Ayşe Yılmaz" → "AY". */
export function initials(name: string, fallback = "?"): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toLocaleUpperCase("tr-TR");
}
