/*
 * Numbers and amounts in Turkish words, as official papers ask for them
 * beside the digits: "15 (on beş) gün", "650,35 (altıyüzelliTL,otuzbeşkr.)".
 */

import { roundAmount } from "./money";

const ones = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const tens = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const thousands = ["", "bin", "milyon", "milyar", "trilyon", "katrilyon", "kentilyon"];

/** The words of a group of three digits: "yüz", not "bir yüz". */
function group(n: number): string[] {
  const hundred = Math.floor(n / 100);
  return [
    ...(hundred ? [hundred > 1 ? (ones[hundred] ?? "") : "", "yüz"] : []),
    tens[Math.floor(n / 10) % 10] ?? "",
    ones[n % 10] ?? "",
  ].filter(Boolean);
}

/** The words of an integer written in digits. */
function words(digits: string): string[] {
  const groups = digits.replace(/^0+/, "").match(/\d{1,3}(?=(?:\d{3})*$)/g) ?? [];
  if (groups.length === 0) return ["sıfır"];
  if (groups.length > thousands.length) throw new RangeError(`No words for a number as large as ${digits}`);
  return groups.flatMap((three, i) => {
    const n = Number(three);
    const name = thousands[groups.length - 1 - i] ?? "";
    // "bin", not "bir bin"; but "bir milyon".
    if (n === 0) return [];
    return [...(n === 1 && name === "bin" ? [] : group(n)), ...(name ? [name] : [])];
  });
}

/**
 * A whole number in words: 1251 → "bin iki yüz elli bir". A fraction is cut
 * off; words for a sum of money: `amountInWords`.
 */
export function numberInWords(value: number | bigint, { joined = false }: { joined?: boolean } = {}): string {
  const whole = typeof value === "bigint" ? value : BigInt(Math.trunc(value));
  const said = words(String(whole < 0n ? -whole : whole)).join(joined ? "" : " ");
  return whole < 0n ? `eksi ${said}` : said;
}

/** How `amountInWords` writes an amount. */
export type AmountWords = {
  /**
   * Written as one word, so that nothing can be added between the words later: the rule of the Turkish
   * Language Association for money on commercial papers (default). `false` for running text.
   */
  joined?: boolean;
  /** Names of the money and of its hundredth; "TL" and "kr.", in running text "lira" and "kuruş". */
  unit?: string;
  subunit?: string;
};

/**
 * An amount of money in words: 650.35 → "altıyüzelliTL,otuzbeşkr.", with
 * `joined: false` "altı yüz elli lira otuz beş kuruş". Rounded to hundredths;
 * a part that is zero is left out. Throws for what is no amount (NaN) or too
 * large for exact hundredths: a wrong sum in words is worse than none.
 */
export function amountInWords(
  value: number,
  { joined = true, unit = joined ? "TL" : "lira", subunit = joined ? "kr." : "kuruş" }: AmountWords = {},
): string {
  if (!(Math.abs(value) < 1e13)) throw new RangeError(`Not an amount that can be written in words: ${value}`);
  const rounded = roundAmount(value, 2);
  const [whole = "0", hundredths = "00"] = Math.abs(rounded).toFixed(2).split(".");
  const say = (digits: string, name: string) =>
    `${words(digits).join(joined ? "" : " ")}${joined ? "" : " "}${name}`;
  const parts = [
    ...(Number(whole) > 0 || Number(hundredths) === 0 ? [say(whole, unit)] : []),
    ...(Number(hundredths) > 0 ? [say(hundredths, subunit)] : []),
  ];
  return `${rounded < 0 ? "eksi " : ""}${parts.join(joined ? "," : " ")}`;
}
