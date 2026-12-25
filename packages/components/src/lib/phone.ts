import type { InputMask } from "./input-mask";

/*
 * Turkish phone numbers as people type, paste and read them. "+90 532 123 45
 * 67", "0532 123 45 67", "(0532) 123-45-67" and "5321234567" are one number,
 * kept as its 10 national digits without the leading 0 ("5321234567").
 */

/** Why a phone number is not valid: too few or too many digits, or a first digit that no number has. */
export type PhoneProblem = "length" | "prefix";

/**
 * Which numbers a text may say. `personal`: the mobiles and landlines of Turkey, as a person gives their own. `any`:
 * every number that somebody can call, also "0850 123 45 67", "444 1 234" and one of another country, which is kept
 * with its code ("+4915112345678").
 */
export type PhoneScope = "personal" | "any";

const length = 10;

/** "444 1 234": seven digits without an area code. */
const shortLength = 7;
const isShort = (digits: string) => digits.startsWith("444") && digits.length <= shortLength;

/** Digits of an international number with its country code (E.164). */
const foreignMin = 8;
const foreignMax = 15;

/** The country codes of one and two digits; every other one has three. */
const shortCountryCode = /^(?:[17]|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58])/;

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

/** "+4915112345678" when the text starts with the code of another country, "+49 …" or "0049 …"; else "". */
function foreignNumber(text: string): string {
  const trimmed = text.trim();
  const digits = trimmed.replace(/\D/g, "");
  const code = trimmed.startsWith("+") ? digits : digits.startsWith("00") ? digits.slice(2) : "";
  return code && !code.startsWith("90") ? `+${code.slice(0, foreignMax)}` : "";
}

/**
 * Reads a number written in any common way ("+90 532 123 45 67", "0532 123
 * 45 67", "(0532) 123-45-67", "5321234567") into its national digits: at most
 * 10, no leading 0. Partial numbers are read as far as they go; "" when there
 * is nothing to read or the number belongs to another country. With the scope
 * `any` such a number is read too, with its code: "+4915112345678".
 */
export function parsePhone(text: string, scope: PhoneScope = "personal"): string {
  return (scope === "any" && foreignNumber(text)) || nationalDigits(text).slice(0, length);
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

/** "444 1 234", as people say it. */
const groupShort = (chars: readonly string[]) =>
  [chars.slice(0, 3), chars.slice(3, 4), chars.slice(4)]
    .map((part) => part.join(""))
    .filter(Boolean)
    .join(" ");

/**
 * "+49 151 123 456 78": the code of the country, and then three digits at a time, because each country groups its own
 * way. A digit that would stand alone at the end joins the group before it: "+1 202 555 0143".
 */
function groupForeign(chars: readonly string[]): string {
  const code = shortCountryCode.exec(chars.join(""))?.[0].length ?? 3;
  const rest = chars.slice(code).join("");
  const parts = rest.match(/.{4}$|.{1,3}/gu) ?? [];
  return [`+${chars.slice(0, code).join("")}`, ...parts].join(" ");
}

/** Writes the characters of a number, which may be masked, by the rules of the number itself. */
function write(number: string, chars: readonly string[], scope: PhoneScope): string {
  if (number.startsWith("+")) return groupForeign(chars);
  return scope === "any" && number.length >= 3 && isShort(number) ? groupShort(chars) : group(chars);
}

/**
 * Writes a number as "0532 123 45 67"; a number still being typed gets as many groups as it has digits. With the scope
 * `any` also "444 1 234" and "+49 151 123 456 78".
 */
export function formatPhone(text: string, scope: PhoneScope = "personal"): string {
  const number = parsePhone(text, scope);
  return write(number, [...number.replace("+", "")], scope);
}

/** What is wrong with a number, or null when it is a valid one: 10 digits, the first one 2–5, or what the scope `any` allows. */
export function phoneProblem(text: string, scope: PhoneScope = "personal"): PhoneProblem | null {
  if (scope === "any") {
    const foreign = text.trim().replace(/[^\d+]/g, "");
    const digits = foreignNumber(text) ? foreign.replace(/^(?:\+|00)/, "") : "";
    if (digits.startsWith("0")) return "prefix";
    if (digits) return digits.length < foreignMin || digits.length > foreignMax ? "length" : null;
    const national = nationalDigits(text);
    if (national.startsWith("444")) return national.length === shortLength ? null : "length";
    if (national.length === length && national.startsWith("8")) return null;
  }
  const digits = nationalDigits(text);
  if (digits.length !== length) return "length";
  if (!/^[2-5]/.test(digits)) return "prefix";
  return null;
}

/** Whether the text is a complete, valid phone number. */
export function isValidPhone(text: string, scope: PhoneScope = "personal"): boolean {
  return phoneProblem(text, scope) === null;
}

/** Whether the text is a valid mobile number (national digits start with 5). */
export function isMobilePhone(text: string): boolean {
  return isValidPhone(text) && parsePhone(text).startsWith("5");
}

/** The number for systems and SMS gateways, "+905321234567"; null when the number is not valid. */
export function phoneE164(text: string, scope: PhoneScope = "personal"): string | null {
  if (!isValidPhone(text, scope)) return null;
  const number = parsePhone(text, scope);
  return number.startsWith("+") ? number : `+90${number}`;
}

/**
 * The number for display where personal data must not be shown whole (KVKK):
 * "0532 *** ** 67". An unfinished number keeps only its first three digits,
 * and one of another country its code. `mask` is one character.
 */
export function maskPhone(text: string, mask = "*", scope: PhoneScope = "personal"): string {
  const number = parsePhone(text, scope);
  const digits = [...number.replace("+", "")];
  const isForeign = number.startsWith("+");
  const whole =
    isForeign || (scope === "any" && isShort(number))
      ? isValidPhone(number, scope)
      : digits.length === length;
  const start = isForeign ? (shortCountryCode.exec(digits.join(""))?.[0].length ?? 3) : 3;
  return write(
    number,
    digits.map((digit, i) => (i < start || (whole && i >= digits.length - 2) ? digit : mask)),
    scope,
  );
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
  parse: (text) => parsePhone(text),
  format: (value) => formatPhone(value),
  max: length,
  blank: (text) => {
    if (/^\s*0+\s*$/.test(text)) return "0";
    const typed = text.replace(/[^\d+]/g, "");
    return countryCodeStart.test(typed) ? typed : "";
  },
};

/**
 * The same for every number that somebody can call. "+", "00" and the start of
 * "+90" stay visible until a digit says which country the number belongs to.
 */
export const anyPhoneMask: InputMask = {
  parse: (text) => parsePhone(text, "any"),
  format: (value) => formatPhone(value, "any"),
  max: foreignMax + 1,
  whole: (value) => isValidPhone(value, "any"),
  blank: (text) => (/^\s*00\s*$/.test(text) ? "00" : (phoneMask.blank?.(text) ?? "")),
};
