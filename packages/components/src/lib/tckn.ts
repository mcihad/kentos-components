import type { InputMask } from "./input-mask";

/*
 * TC kimlik numarası (Turkish national identity number): 11 digits, the first
 * not 0, the 10th and 11th digits are check digits of the ones before them.
 * Only the number's own checksum is verified; whether the person exists is
 * for the registry to say.
 */

/** Why a number is not valid: not 11 digits, a leading 0, or check digits that do not match. */
export type TcknProblem = "length" | "leadingZero" | "checksum";

const length = 11;

/** The digits of what was typed or pasted, at most 11 ("100 000 001 46" → "10000000146"). */
export function parseTckn(text: string): string {
  return text.replace(/\D/g, "").slice(0, length);
}

/** What is wrong with a number, or null when it is a valid TC kimlik no (spaces are ignored). */
export function tcknProblem(text: string): TcknProblem | null {
  const compact = text.replace(/\s/g, "");
  if (!/^\d{11}$/.test(compact)) return "length";
  if (compact.startsWith("0")) return "leadingZero";
  const d = [...compact].map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  // The modulo is made non-negative: odd · 7 can be smaller than even.
  const tenth = (((odd * 7 - even) % 10) + 10) % 10;
  const eleventh = (odd + even + d[9]) % 10;
  return d[9] === tenth && d[10] === eleventh ? null : "checksum";
}

/** Whether the text is a valid TC kimlik no. */
export function isValidTckn(text: string): boolean {
  return tcknProblem(text) === null;
}

/**
 * The number for display where personal data must not be shown whole (KVKK):
 * "100******46". An unfinished number keeps only its first three digits.
 * `mask` is one character.
 */
export function maskTckn(text: string, mask = "*"): string {
  const digits = [...parseTckn(text)];
  const whole = digits.length === length;
  return digits.map((digit, i) => (i < 3 || (whole && i >= 9) ? digit : mask)).join("");
}

/** How a TC kimlik no field reads and writes its value (see `useMaskedInput`): the digits as they are. */
export const tcknMask: InputMask = { parse: parseTckn, format: (value) => value, max: length };
