import type { InputMask } from "./input-mask";
import { tcknProblem } from "./tckn";

/*
 * Vergi kimlik numarası (VKN, tax number of a company or institution): 10
 * digits, the last a check digit of the nine before it (the Gelir İdaresi
 * algorithm). A sole trader is taxed under their TC kimlik no instead, so a
 * "tax id" field often takes either: 10 digits are a VKN, 11 a TCKN.
 */

/** Why a number is not valid: the wrong number of digits, a TCKN starting with 0, or a check digit that does not match. */
export type VknProblem = "length" | "leadingZero" | "checksum";

/** Which number a tax id is. */
export type TaxIdKind = "vkn" | "tckn";

/** The digits of what was typed or pasted, at most `max` (10 for a VKN, 11 to take a TCKN too). */
export function parseVkn(text: string, max: 10 | 11 = 10): string {
  return text.replace(/\D/g, "").slice(0, max);
}

/** Whether the 10 digits' last one is the check digit of the nine before it. */
function vknChecksum(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const shifted = (Number(digits[i]) + 9 - i) % 10;
    let weighted = (shifted * 2 ** (9 - i)) % 9;
    if (shifted !== 0 && weighted === 0) weighted = 9;
    sum += weighted;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[9]);
}

/**
 * What is wrong with a VKN, or null when it is valid (spaces are ignored).
 * With `allowTckn`, 11 digits are checked as a TC kimlik no.
 */
export function vknProblem(
  text: string,
  { allowTckn = false }: { allowTckn?: boolean } = {},
): VknProblem | null {
  const compact = text.replace(/\s/g, "");
  if (allowTckn && /^\d{11}$/.test(compact)) return tcknProblem(compact);
  if (!/^\d{10}$/.test(compact)) return "length";
  return vknChecksum(compact) ? null : "checksum";
}

/** Whether the text is a valid VKN (or, with `allowTckn`, a valid TCKN). */
export function isValidVkn(text: string, options?: { allowTckn?: boolean }): boolean {
  return vknProblem(text, options) === null;
}

/** "vkn" for 10 digits, "tckn" for 11, else null (validity is not checked). */
export function taxIdKind(text: string): TaxIdKind | null {
  const digits = text.replace(/\s/g, "");
  return /^\d{10}$/.test(digits) ? "vkn" : /^\d{11}$/.test(digits) ? "tckn" : null;
}

/** How a VKN field reads and writes its value: the digits as they are, 10 (or 11 with a TCKN). */
export function vknMask(max: 10 | 11 = 10): InputMask {
  return { parse: (text) => parseVkn(text, max), format: (value) => value, max };
}
