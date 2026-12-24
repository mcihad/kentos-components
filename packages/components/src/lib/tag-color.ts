/*
 * The colours of tags that people define, such as "üretim" or "test ortamı". An application stores the name of the
 * colour; what it looks like is a token (`--tag-red`, styles/tokens.css), so a tag reads well in light and in dark.
 * Framework-free.
 */

/** The colours a tag can have: grey, then around the colour wheel. */
export const tagColors = [
  "gray",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "blue",
  "indigo",
  "purple",
  "pink",
] as const;

/** The name of a tag's colour, as an application stores it. */
export type TagColor = (typeof tagColors)[number];

/** What the colours are called, to choose one or to say which one a tag has. */
export const tagColorNames: Readonly<Record<TagColor, string>> = {
  gray: "Gri",
  red: "Kırmızı",
  orange: "Turuncu",
  amber: "Kehribar",
  green: "Yeşil",
  teal: "Turkuaz",
  blue: "Mavi",
  indigo: "Çivit mavisi",
  purple: "Mor",
  pink: "Pembe",
};
