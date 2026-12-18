/*
 * Ada and parsel numbers of the land registry (tapu, TKGM). Both are whole
 * numbers kept as digit strings; ada 0 is valid (a village parcel without an
 * ada), parsel must be at least 1. The place (il, ilçe, mahalle) comes from
 * an `AddressPicker` beside the field.
 */

/** An ada and parsel as digit strings ("" while empty). */
export type ParcelValue = { ada: string; parsel: string };

/** Why a parcel is not valid: a number is missing, or parsel is 0. */
export type ParcelProblem = "ada" | "parsel" | "parselZero";

/** Most digits a number holds. */
export const parcelDigits = 6;

/** An empty parcel. */
export const emptyParcel: ParcelValue = Object.freeze({ ada: "", parsel: "" });

/** The digits of a number as typed, at most `parcelDigits`. */
export function parseParcelNumber(text: string): string {
  return text.replace(/\D/g, "").slice(0, parcelDigits);
}

/** A number without leading zeros ("007" → "7", "000" → "0"). */
export function normalizeParcelNumber(text: string): string {
  const digits = parseParcelNumber(text);
  return digits ? String(Number(digits)) : "";
}

/**
 * Reads an ada and parsel written in one piece: "1234/5", "1234-5",
 * "1234 ada 5 parsel", "Ada: 1234 Parsel: 5". null when the text does not
 * hold two numbers.
 */
export function parseParcel(text: string): ParcelValue | null {
  const lower = text.toLocaleLowerCase("tr-TR");
  // "1234 ada 5 parsel" puts the number before its word, "Ada: 1234 Parsel: 5" after it.
  const after = /^\s*\d/.test(lower);
  const find = (word: string) =>
    lower.match(
      after ? new RegExp(`(\\d+)\\s*${word}`) : new RegExp(`${word}\\s*(?:no)?\\s*[:.]?\\s*(\\d+)`),
    )?.[1];
  const ada = find("ada");
  const parsel = find("parsel");
  if (ada !== undefined && parsel !== undefined) {
    return { ada: normalizeParcelNumber(ada), parsel: normalizeParcelNumber(parsel) };
  }
  const [, first, second] = lower.match(/^\D*(\d+)\s*[/\-\s]\s*(\d+)\D*$/) ?? [];
  return first !== undefined && second !== undefined
    ? { ada: normalizeParcelNumber(first), parsel: normalizeParcelNumber(second) }
    : null;
}

/** What is wrong with a parcel, or null when both numbers are there. */
export function parcelProblem(value: ParcelValue): ParcelProblem | null {
  if (!value.ada) return "ada";
  if (!value.parsel) return "parsel";
  return Number(value.parsel) === 0 ? "parselZero" : null;
}

/** "1234 ada 5 parsel", the way tapu documents write it; "" when empty. */
export function formatParcel(value: ParcelValue, { short = false }: { short?: boolean } = {}): string {
  const ada = normalizeParcelNumber(value.ada);
  const parsel = normalizeParcelNumber(value.parsel);
  if (!ada && !parsel) return "";
  if (short) return `${ada || "–"}/${parsel || "–"}`;
  return [ada && `${ada} ada`, parsel && `${parsel} parsel`].filter(Boolean).join(" ");
}
