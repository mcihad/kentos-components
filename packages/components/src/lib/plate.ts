import type { InputMask } from "./input-mask";

/*
 * Turkish vehicle plates (Karayolları Trafik Yönetmeliği): a two-digit il
 * kodu 01–81, one to three letters, then digits: four or five after one
 * letter, three or four after two, two or three after three. Plates use the
 * 23 letters without Ç, Ğ, İ, Ö, Ş, Ü, Q, W and X. The value is written
 * without spaces ("34ABC123") and shown in groups ("34 ABC 123").
 * Diplomatic, foreign and temporary plates are outside these rules.
 */

/** Why a plate is not valid: unfinished (or the wrong number of digits for its letters), or no such il kodu. */
export type PlateProblem = "incomplete" | "province";

/** The il names by kodu: `plateProvinces[34]` is "İstanbul"; index 0 is empty. */
export const plateProvinces: readonly string[] = [
  "",
  "Adana",
  "Adıyaman",
  "Afyonkarahisar",
  "Ağrı",
  "Amasya",
  "Ankara",
  "Antalya",
  "Artvin",
  "Aydın",
  "Balıkesir",
  "Bilecik",
  "Bingöl",
  "Bitlis",
  "Bolu",
  "Burdur",
  "Bursa",
  "Çanakkale",
  "Çankırı",
  "Çorum",
  "Denizli",
  "Diyarbakır",
  "Edirne",
  "Elazığ",
  "Erzincan",
  "Erzurum",
  "Eskişehir",
  "Gaziantep",
  "Giresun",
  "Gümüşhane",
  "Hakkâri",
  "Hatay",
  "Isparta",
  "Mersin",
  "İstanbul",
  "İzmir",
  "Kars",
  "Kastamonu",
  "Kayseri",
  "Kırklareli",
  "Kırşehir",
  "Kocaeli",
  "Konya",
  "Kütahya",
  "Malatya",
  "Manisa",
  "Kahramanmaraş",
  "Mardin",
  "Muğla",
  "Muş",
  "Nevşehir",
  "Niğde",
  "Ordu",
  "Rize",
  "Sakarya",
  "Samsun",
  "Siirt",
  "Sinop",
  "Sivas",
  "Tekirdağ",
  "Tokat",
  "Trabzon",
  "Tunceli",
  "Şanlıurfa",
  "Uşak",
  "Van",
  "Yozgat",
  "Zonguldak",
  "Aksaray",
  "Bayburt",
  "Karaman",
  "Kırıkkale",
  "Batman",
  "Şırnak",
  "Bartın",
  "Ardahan",
  "Iğdır",
  "Yalova",
  "Karabük",
  "Kilis",
  "Osmaniye",
  "Düzce",
];

const letters = new Set("ABCDEFGHIJKLMNOPRSTUVYZ");
/** Most and fewest digits after one, two or three letters. */
const digitRange: Record<number, readonly [min: number, max: number]> = { 1: [4, 5], 2: [3, 4], 3: [2, 3] };

/** The parts of a plate: il kodu, letters, digits (each possibly unfinished). */
export function plateParts(value: string): { province: string; letters: string; digits: string } {
  const compact = parsePlate(value);
  const province = compact.slice(0, 2);
  const rest = compact.slice(2);
  const letterCount = rest.search(/\d|$/);
  return { province, letters: rest.slice(0, letterCount), digits: rest.slice(letterCount) };
}

/**
 * The value of what was typed or pasted: upper case (i and ı are I), and
 * only what fits the shape of a plate, so "34 abc 123", "34-ABC-123" and
 * "34ABC123" all give "34ABC123". At most 8 characters.
 */
export function parsePlate(text: string): string {
  let province = "";
  let chars = "";
  let digits = "";
  for (const raw of text) {
    const c = raw === "i" || raw === "ı" || raw === "İ" ? "I" : raw.toUpperCase();
    const digit = c >= "0" && c <= "9";
    if (province.length < 2) {
      if (digit) province += c;
    } else if (!digits && digit) {
      if (chars) digits = c;
    } else if (!digits && letters.has(c)) {
      if (chars.length < 3) chars += c;
    } else if (digits && digit) {
      // Digits follow one to three letters, so the range is there.
      const max = digitRange[chars.length]?.[1];
      if (max !== undefined && digits.length < max) digits += c;
    }
  }
  return province + chars + digits;
}

/** "34 ABC 123"; an unfinished value never ends in a space ("34 A"). */
export function formatPlate(value: string): string {
  const { province, letters, digits } = plateParts(value);
  return [province, letters, digits].filter(Boolean).join(" ");
}

/** The il of a plate's kodu ("34…" → "İstanbul"), or undefined. */
export function plateProvince(value: string): string | undefined {
  const code = Number(parsePlate(value).slice(0, 2));
  return code >= 1 && code <= 81 && /^\d{2}/.test(parsePlate(value)) ? plateProvinces[code] : undefined;
}

/** What is wrong with a plate, or null when it is valid. */
export function plateProblem(text: string): PlateProblem | null {
  const { province, letters, digits } = plateParts(text);
  if (province.length === 2 && !plateProvince(province)) return "province";
  // Without letters there is no digit range yet: unfinished.
  const range = digitRange[letters.length];
  if (!range) return "incomplete";
  const [min, max] = range;
  return digits.length >= min && digits.length <= max ? null : "incomplete";
}

/** Whether the text is a valid plate. */
export function isValidPlate(text: string): boolean {
  return plateProblem(text) === null;
}

/** How a plate field reads and writes its value (see `useMaskedInput`). */
export const plateMask: InputMask = { parse: parsePlate, format: formatPlate, max: 8 };
