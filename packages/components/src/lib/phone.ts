import type { InputMask } from "./input-mask";

/*
 * Turkish phone numbers as people type, paste and read them. "+90 532 123 45
 * 67", "0532 123 45 67", "(0532) 123-45-67" and "5321234567" are one number,
 * kept as its 10 national digits without the leading 0 ("5321234567").
 */

/** Why a phone number is not valid: not 10 digits, or a first digit outside 2–5. */
export type PhoneProblem = "length" | "prefix";

const length = 10;

/** The national digits of what was typed, however many (country code and trunk 0 removed). */
function nationalDigits(text: string): string {
  const trimmed = text.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // Another country's number is not one of ours.
    if (!digits.startsWith("90")) return "";
    digits = digits.slice(2);
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
    if (digits.startsWith("90")) digits = digits.slice(2);
  } else if (digits.length >= 12 && digits.startsWith("90")) {
    digits = digits.slice(2);
  }
  return digits.replace(/^0/, "");
}

/**
 * Reads a number written in any common way ("+90 532 123 45 67", "0532 123
 * 45 67", "(0532) 123-45-67", "5321234567") into its national digits: at most
 * 10, no leading 0. Partial numbers are read as far as they go; "" when there
 * is nothing to read or the number belongs to another country.
 */
export function parsePhone(text: string): string {
  return nationalDigits(text).slice(0, length);
}

/** "0532 123 45 67" from a list of characters; shorter lists are written as far as they go. */
function group(chars: readonly string[]): string {
  const first = chars.slice(0, 3).join("");
  if (!first) return "";
  const rest = [chars.slice(3, 6), chars.slice(6, 8), chars.slice(8, 10)]
    .map((part) => part.join(""))
    .filter(Boolean);
  return [`0${first}`, ...rest].join(" ").trim();
}

/** Writes a number as "0532 123 45 67"; a number still being typed gets as many groups as it has digits. */
export function formatPhone(text: string): string {
  return group([...parsePhone(text)]);
}

/** What is wrong with a number, or null when it is a valid Turkish number (10 digits, first one 2–5). */
export function phoneProblem(text: string): PhoneProblem | null {
  const digits = nationalDigits(text);
  if (digits.length !== length) return "length";
  if (!/^[2-5]/.test(digits)) return "prefix";
  return null;
}

/** Whether the text is a complete, valid Turkish phone number. */
export function isValidPhone(text: string): boolean {
  return phoneProblem(text) === null;
}

/** Whether the text is a valid mobile number (national digits start with 5). */
export function isMobilePhone(text: string): boolean {
  return isValidPhone(text) && parsePhone(text).startsWith("5");
}

/** The number for systems and SMS gateways, "+905321234567"; null when the number is not valid. */
export function phoneE164(text: string): string | null {
  return isValidPhone(text) ? `+90${parsePhone(text)}` : null;
}

/**
 * The number for display where personal data must not be shown whole (KVKK):
 * "0532 *** ** 67". An unfinished number keeps only its first three digits.
 * `mask` is one character.
 */
export function maskPhone(text: string, mask = "*"): string {
  const digits = [...parsePhone(text)];
  const whole = digits.length === length;
  return group(digits.map((digit, i) => (i < 3 || (whole && i >= 8) ? digit : mask)));
}

/** "+", "+9" or "+90" (what is left once separators go): a country code still being typed. */
const countryCodeStart = /^\+(?:90?)?$/;

/**
 * How a phone field reads and writes its value (see `useMaskedInput`): the
 * national digits, shown as "0532 123 45 67". Before the number starts, a lone
 * "0" or the start of a "+90" country code stays visible, so the code can be
 * typed key by key ("+90 532 …") as well as pasted; its first national digit
 * replaces it with the written form.
 */
export const phoneMask: InputMask = {
  parse: parsePhone,
  format: formatPhone,
  max: length,
  blank: (text) => {
    if (/^\s*0+\s*$/.test(text)) return "0";
    const typed = text.replace(/[^\d+]/g, "");
    return countryCodeStart.test(typed) ? typed : "";
  },
};
