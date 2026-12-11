// kit-lint-ignore-file hex-colour: the colours a person picks are data, not the theme's
/*
 * Colours as data: a map layer's, a tag's, a category's. "#rrggbb" in lower
 * case. Framework-free.
 */

/** Hue 0–360, saturation and value (brightness) 0–1. */
export type Hsv = { h: number; s: number; v: number };

/** A colour to choose, with its name. */
export type ColorSwatch = { value: string; name: string };

/** Colours that tell map layers and categories apart, on light and dark ground. */
export const colorSwatches: readonly ColorSwatch[] = [
  { value: "#163a70", name: "Lacivert" },
  { value: "#2f6fd0", name: "Mavi" },
  { value: "#4fb0e5", name: "Gök mavisi" },
  { value: "#1aa6a6", name: "Turkuaz" },
  { value: "#00706f", name: "Petrol" },
  { value: "#1e7c43", name: "Yeşil" },
  { value: "#7cb342", name: "Fıstık yeşili" },
  { value: "#f2c037", name: "Sarı" },
  { value: "#e09200", name: "Kehribar" },
  { value: "#e8711a", name: "Turuncu" },
  { value: "#c9362f", name: "Kırmızı" },
  { value: "#8b1e2d", name: "Bordo" },
  { value: "#d6478f", name: "Pembe" },
  { value: "#6a45b8", name: "Mor" },
  { value: "#a58be0", name: "Lavanta" },
  { value: "#7b5436", name: "Kahverengi" },
  { value: "#7a828e", name: "Gri" },
  { value: "#2e353f", name: "Antrasit" },
];

/** Reads "#1A2B3C", "1a2b3c" or "#abc"; null when it is not a colour. */
export function parseColor(text: string): string | null {
  const hex = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`;
  return null;
}

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A colour's hue, saturation and brightness; a grey has hue 0. */
export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex).map((c) => c / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const turn = d === 0 ? 0 : max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (turn * 60 + 360) % 360, s: max === 0 ? 0 : d / max, v: max };
}

/** Back to "#rrggbb". */
export function hsvToHex({ h, s, v }: Hsv): string {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    const c = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${part(5)}${part(3)}${part(1)}`;
}

/** WCAG contrast of two colours, 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = channels(hex).map((c) => {
      const x = c / 255;
      return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Black or white, whichever reads better on the colour. */
export function textOn(hex: string): "#000000" | "#ffffff" {
  return contrastRatio(hex, "#ffffff") >= contrastRatio(hex, "#000000") ? "#ffffff" : "#000000";
}
