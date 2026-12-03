/*
 * Amounts of money as they are typed and shown: the locale's separators and
 * symbol, grouping while typing that keeps the caret, loose reading of pasted
 * text and rounding.
 */

/** How an amount is written. */
export type AmountFormat = {
  decimalSeparator: string;
  /** "" writes no grouping. */
  groupSeparator: string;
  fractionDigits: number;
};

/** What a locale says about a currency. */
export type CurrencyInfo = AmountFormat & {
  code: string;
  symbol: string;
  symbolPosition: "start" | "end";
};

/** An edit of an amount field, as the input event describes it. */
export type AmountEdit = {
  /** The text before the edit. */
  previous: string;
  /** `InputEvent.inputType` and `.data`. */
  inputType?: string;
  data?: string | null;
};

/** Digits an amount can hold and stay exact as a number. */
const maxDigits = 15;

const currencies = new Map<string, CurrencyInfo>();

/** Symbol, symbol side, separators and fraction digits of a currency ("TRY", "USD") in a locale. */
export function currencyInfo(currency = "TRY", locale = "tr-TR"): CurrencyInfo {
  const key = `${locale} ${currency}`;
  let info = currencies.get(key);
  if (!info) {
    const format = new Intl.NumberFormat(locale, { style: "currency", currency });
    const parts = format.formatToParts(1234567.8);
    const at = (type: Intl.NumberFormatPartTypes) => parts.findIndex((p) => p.type === type);
    const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal");
    info = {
      code: currency,
      symbol: parts[at("currency")]?.value ?? currency,
      symbolPosition: at("currency") < at("integer") ? "start" : "end",
      decimalSeparator: parts[at("decimal")]?.value ?? decimal?.value ?? ".",
      groupSeparator: parts[at("group")]?.value ?? "",
      fractionDigits: format.resolvedOptions().maximumFractionDigits ?? 2,
    };
    currencies.set(key, info);
  }
  return info;
}

/**
 * The locale's format with an application's overrides. The two separators
 * never end up equal: the one that was not asked for gives way.
 */
export function amountFormat(base: AmountFormat, overrides: Partial<AmountFormat> = {}): AmountFormat {
  let decimalSeparator = overrides.decimalSeparator ?? base.decimalSeparator;
  let groupSeparator = overrides.groupSeparator ?? base.groupSeparator;
  if (decimalSeparator === groupSeparator) {
    if (overrides.groupSeparator === undefined) groupSeparator = decimalSeparator === "." ? "," : ".";
    else if (overrides.decimalSeparator === undefined) decimalSeparator = groupSeparator === "." ? "," : ".";
    else groupSeparator = "";
  }
  return {
    decimalSeparator,
    groupSeparator,
    fractionDigits: overrides.fractionDigits ?? base.fractionDigits,
  };
}

/** Rounds half away from zero without binary noise: 1.005 → 1.01. */
export function roundAmount(value: number, fractionDigits: number): number {
  const size = Math.abs(value);
  if (size < 0.5 * 10 ** -fractionDigits) return 0;
  const shifted = Math.round(Number(`${size}e${fractionDigits}`));
  if (!Number.isFinite(shifted)) return value;
  const rounded = Number(`${shifted}e${-fractionDigits}`);
  return value < 0 ? -rounded : rounded;
}

/** The digits of an integer with the group separator every three. */
export function groupDigits(integer: string, separator: string): string {
  return integer.replace(/\B(?=(\d{3})+(?!\d))/g, () => separator);
}

/** A number as an amount without its symbol: "1.250,50". */
export function formatAmount(
  value: number,
  format: AmountFormat,
  { padFraction = true }: { padFraction?: boolean } = {},
): string {
  const rounded = roundAmount(value, format.fractionDigits);
  const [integer = "0", fraction = ""] = Math.abs(rounded).toFixed(format.fractionDigits).split(".");
  const shown = padFraction ? fraction : fraction.replace(/0+$/, "");
  const sign = rounded < 0 ? "-" : "";
  return `${sign}${groupDigits(integer, format.groupSeparator)}${shown ? format.decimalSeparator + shown : ""}`;
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/** An amount with its currency, for display: "₺1.250,50". */
export function formatMoney(value: number, currency = "TRY", locale = "tr-TR"): string {
  const key = `${locale} ${currency}`;
  let format = moneyFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, { style: "currency", currency });
    moneyFormats.set(key, format);
  }
  return format.format(value);
}

/**
 * Text that arrived in one piece from elsewhere (dictation, a suggestion, a
 * drop, autofill) uses its own separators: rewrites it in the field's. null
 * means it is not one amount and must not be taken.
 */
function readArrival(
  raw: string,
  at: number,
  format: AmountFormat,
  { previous, inputType, data }: AmountEdit,
): { raw: string; at: number } | null {
  let start = 0;
  let piece = raw;
  if (inputType === "insertText" && data && data.length > 1 && raw.slice(at - data.length, at) === data) {
    start = at - data.length;
    piece = data;
  } else if (inputType === "insertFromDrop") {
    while (start < previous.length && raw[start] === previous[start]) start += 1;
    let end = 0;
    while (end < previous.length - start && raw[raw.length - 1 - end] === previous[previous.length - 1 - end])
      end += 1;
    piece = raw.slice(start, raw.length - end);
  } else if (inputType !== undefined && inputType !== "insertReplacementText") {
    return { raw, at };
  }
  if (!/\d/.test(piece) || /^[\d\s]*$/.test(piece)) return { raw, at };
  let written: string;
  if (/^[.,]\d*$/.test(piece)) written = format.decimalSeparator + piece.slice(1);
  else {
    const value = parseAmount(piece, format);
    if (value === null) return null;
    written = formatAmount(value, { ...format, groupSeparator: "" }, { padFraction: false });
    if (/[.,]$/.test(piece)) written += format.decimalSeparator;
  }
  const head = raw.slice(0, start);
  const tail = raw.slice(start + piece.length);
  // A signed amount, or a fraction arriving beside another, replaces the field.
  const whole =
    written.startsWith("-") ||
    (written.includes(format.decimalSeparator) && (head + tail).includes(format.decimalSeparator));
  return whole
    ? { raw: written, at: written.length }
    : { raw: head + written + tail, at: start + written.length };
}

/**
 * Shapes the text of an amount field after an edit: keeps digits, one decimal
 * separator and (with allowNegative) a sign, groups the thousands and returns
 * where the caret belongs. A typed "." or "," always means the decimal
 * separator, because group separators are only ever written by the mask. An
 * insert that would not fit is refused and the previous text returned.
 */
export function maskAmount(
  text: string,
  caret: number,
  options: AmountFormat & { allowNegative?: boolean; grouping?: boolean },
  edit?: AmountEdit,
): { text: string; caret: number; value: number | null } {
  const {
    decimalSeparator,
    groupSeparator,
    fractionDigits,
    allowNegative = false,
    grouping = true,
  } = options;
  const deleting = edit?.inputType?.startsWith("delete") ?? false;
  // Nothing taken: the field stays as it was, the caret where the edit began.
  const refuse = (previous: string) => {
    const began = caret - (text.length - previous.length);
    return {
      text: previous,
      caret: Math.min(previous.length, Math.max(0, began)),
      value: maskAmount(previous, 0, options).value,
    };
  };
  let raw = text;
  let at = caret;
  if (edit && !deleting) {
    const read = readArrival(raw, at, options, edit);
    if (!read) return refuse(edit.previous);
    ({ raw, at } = read);
  }

  const typed = edit?.inputType?.startsWith("insert") ? edit.data?.slice(-1) : undefined;
  if (typed && (typed === "." || typed === "," || typed === decimalSeparator) && raw[at - 1] === typed) {
    const without = raw.slice(0, at - 1) + raw.slice(at);
    // A second separator (or one in a currency without fractions) is not taken.
    if (fractionDigits === 0 || without.includes(decimalSeparator)) {
      raw = without;
      at -= 1;
    } else {
      raw = raw.slice(0, at - 1) + decimalSeparator + raw.slice(at);
    }
  }

  // Deleting only a group separator would bring it straight back: take the digit beside it.
  if (edit && groupSeparator && raw.length === edit.previous.length - groupSeparator.length) {
    const bare = (s: string) => s.split(groupSeparator).join("");
    if (bare(raw) === bare(edit.previous)) {
      let digit = -1;
      if (edit.inputType === "deleteContentBackward") {
        digit = raw.slice(0, at).search(/\d(?=\D*$)/);
        if (digit >= 0) at = digit;
      } else if (edit.inputType === "deleteContentForward") {
        const after = raw.slice(at).search(/\d/);
        if (after >= 0) digit = at + after;
      }
      if (digit >= 0) raw = raw.slice(0, digit) + raw.slice(digit + 1);
    }
  }

  // Digits and the decimal point, counting how many stand before the caret.
  let digits = "";
  let before = 0;
  let minus = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charAt(i);
    let keep = "";
    if (ch >= "0" && ch <= "9") keep = ch;
    else if (ch === decimalSeparator && fractionDigits > 0 && !digits.includes(".")) keep = ".";
    else if (ch === "-" || ch === "−") minus += 1;
    if (!keep) continue;
    digits += keep;
    if (i < at) before += 1;
  }

  const decimal = digits.includes(".");
  let [integer = "", fraction = ""] = digits.split(".");
  // Zeros a deletion uncovers stay until typing goes on: deleting the 1 of
  // "1.000" and typing 2 must give "2.000", not "20".
  const zeros = deleting ? 0 : (/^0+(?=\d)/.exec(integer)?.[0].length ?? 0);
  integer = integer.slice(zeros);
  before -= Math.min(zeros, before);
  if (decimal && !integer) {
    // The caret goes after the zero written for the missing integer, so the
    // next digit replaces it instead of standing before it.
    integer = "0";
    before += 1;
  }
  const room = maxDigits - fractionDigits;
  if (integer.length > room) {
    if (edit && !deleting) return refuse(edit.previous);
    if (before > room) before = Math.max(room, before - (integer.length - room));
    integer = integer.slice(0, room);
  }
  fraction = fraction.slice(0, fractionDigits);

  const sign = allowNegative && minus % 2 === 1 ? "-" : "";
  const written = grouping ? groupDigits(integer, groupSeparator) : integer;
  const masked = `${sign}${written}${decimal ? decimalSeparator + fraction : ""}`;

  let position = sign.length;
  for (let seen = 0; seen < before && position < masked.length; position += 1) {
    if (!(grouping && masked.charAt(position) === groupSeparator)) seen += 1;
  }

  const value = integer ? Number(`${sign}${integer}.${fraction}`) || 0 : null;
  return { text: masked, caret: position, value };
}

/**
 * Reads an amount written elsewhere (pasted): "₺1.250,50", "1,250.50 USD",
 * "1 250,5". A single separator followed by exactly three digits counts as
 * grouping unless it is the field's decimal separator or follows a leading
 * zero. null for text that is not one amount, such as a sum.
 */
export function parseAmount(text: string, format: AmountFormat): number | null {
  let { decimalSeparator } = format;
  let source = text;
  if (decimalSeparator !== "." && decimalSeparator !== ",") {
    source = source.split(decimalSeparator).join(",");
    decimalSeparator = ",";
  }
  if (/\d\s*[-−+*/×÷=xX]\s*\d/.test(source)) return null;
  // "1.250,-" says there are no kuruş; it is not a minus.
  source = source.replace(/([.,])\s*[-−–—]+(\D*)$/, "$1$2");
  const negative = /[-−]/.test(source);
  const body = source.replace(/[^\d.,]/g, "").replace(/[.,]+$/, "");
  const dots = body.split(".").length - 1;
  const commas = body.split(",").length - 1;
  let point = -1;
  if (dots && commas) point = Math.max(body.lastIndexOf("."), body.lastIndexOf(","));
  else if (dots + commas === 1) {
    const at = body.search(/[.,]/);
    const grouped =
      body.charAt(at) !== decimalSeparator &&
      body.charAt(0) !== "0" &&
      body.length - at === 4 &&
      at >= 1 &&
      at <= 3;
    if (!grouped) point = at;
  }
  const integer = (point < 0 ? body : body.slice(0, point)).replace(/\D/g, "");
  const fraction = point < 0 ? "" : body.slice(point + 1).replace(/\D/g, "");
  if (!integer && !fraction) return null;
  const size = Number(`${integer || "0"}.${fraction}`);
  return negative && size ? -size : size;
}
