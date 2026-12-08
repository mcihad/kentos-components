import type { InputMask } from "./input-mask";

/*
 * IBAN as Turkish applications meet it: "TR" and 24 digits (26 characters),
 * written in groups of four ("TR33 0006 1005 1978 6457 8413 26"). The check
 * digits are verified with ISO 13616 / ISO 7064 mod 97-10; bank names are
 * not looked up.
 */

/** Why an IBAN is not valid: another country, not 26 characters, a letter among the digits, or wrong check digits. */
export type IbanProblem = "country" | "length" | "format" | "checksum";

const length = 26;

/** The characters an IBAN is made of, capitalised: "tr33 0006" → "TR330006". */
export function normalizeIban(text: string): string {
  // Plain toUpperCase on purpose: "i" must become "I", not Turkish "İ".
  return text.replace(/[^0-9a-z]/gi, "").toUpperCase();
}

/** Groups of four, with no trailing space: a number still being typed is written as far as it goes. */
function group(chars: string): string {
  return chars.replace(/(.{4})(?=.)/g, "$1 ");
}

/** Writes an IBAN in groups of four ("TR33 0006 1005 1978 6457 8413 26"). */
export function formatIban(text: string): string {
  return group(normalizeIban(text));
}

/**
 * Whether the check digits of an IBAN of any country match (ISO 7064 mod
 * 97-10: the first four characters go to the end, letters become 10–35, the
 * remainder of the whole number by 97 must be 1). Says nothing about length.
 */
export function hasValidIbanChecksum(text: string): boolean {
  const iban = normalizeIban(text);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(iban)) return false;
  let rest = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    const code = char.charCodeAt(0);
    // A letter is two digits of the number, a digit one; the remainder is kept small as we go.
    rest = code >= 65 ? (rest * 100 + code - 55) % 97 : (rest * 10 + code - 48) % 97;
  }
  return rest === 1;
}

/** What is wrong with a Turkish IBAN, or null when it is valid ("TR" + 24 digits with matching check digits). */
export function ibanProblem(text: string): IbanProblem | null {
  const iban = normalizeIban(text);
  if (iban.length >= 2 && !iban.startsWith("TR")) return "country";
  if (iban.length !== length) return "length";
  if (!/^TR\d{24}$/.test(iban)) return "format";
  return hasValidIbanChecksum(iban) ? null : "checksum";
}

/** Whether the text is a valid Turkish IBAN. */
export function isValidIban(text: string): boolean {
  return ibanProblem(text) === null;
}

/** The 5-digit bank code of a Turkish IBAN ("00061"); null until it is typed or when the IBAN is not Turkish. */
export function ibanBankCode(text: string): string | null {
  return /^TR\d{2}(\d{5})/.exec(normalizeIban(text))?.[1] ?? null;
}

/**
 * The digits after "TR" (at most 24) of what was typed or pasted, with or
 * without "TR", spaces and lower case. "" for the IBAN of another country
 * ("DE89 3704 …"), so it is never taken for a Turkish one.
 */
export function ibanDigits(text: string): string {
  let iban = normalizeIban(text);
  if (iban.startsWith("TR")) iban = iban.slice(2);
  else if (/^[A-Z]{2}\d{2}/.test(iban)) return "";
  return iban.replace(/\D/g, "").slice(0, length - 2);
}

/**
 * The IBAN for display where personal data must not be shown whole (KVKK):
 * "TR33 **** **** **** **** **13 26" keeps the first four and last four
 * characters. An unfinished IBAN keeps only its first four. `mask` is one
 * character.
 */
export function maskIban(text: string, mask = "*"): string {
  const iban = normalizeIban(text);
  const whole = iban.length === length;
  return group([...iban].map((char, i) => (i < 4 || (whole && i >= length - 4) ? char : mask)).join(""));
}

/**
 * How an IBAN field reads and writes its value (see `useMaskedInput`): the
 * 24 digits after "TR", shown in the groups of the whole IBAN
 * ("33 0006 1005 1978 6457 8413 26"), so a field can carry "TR" beside it.
 */
export const ibanMask: InputMask = {
  parse: ibanDigits,
  format: (value) => formatIban(`TR${value}`).slice(2),
  max: length - 2,
};
