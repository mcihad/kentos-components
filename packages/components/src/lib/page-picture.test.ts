import { describe, expect, it } from "vitest";
import { absoluteUrls, fontFaces, pictureCss, unicodeRanges, usedFonts } from "./page-picture";

describe("absoluteUrls", () => {
  it("writes the address of a file out in full and leaves the others", () => {
    const base = "https://kent.example/app/assets/style.css";
    expect(absoluteUrls("a{background:url(../a.png)}", base)).toBe(
      'a{background:url("https://kent.example/app/a.png")}',
    );
    expect(absoluteUrls("a{background:url( 'b.png' )}", base)).toBe(
      'a{background:url("https://kent.example/app/assets/b.png")}',
    );
    const kept = 'a{mask:url("data:image/svg+xml,%3Csvg/%3E")}b{fill:url(#shade)}';
    expect(absoluteUrls(kept, base)).toBe(kept);
  });
});

const latin = '@font-face{font-family:"Inter";font-style:normal;src:url(a.woff2);unicode-range:U+0-FF,U+131}';
const cyrillic = "@font-face{font-family:Inter;font-style:normal;src:url(b.woff2);unicode-range:U+4??}";
const whole = "@font-face { font-family: 'Hesap'; src: url(c.woff2); }";

describe("the fonts of a page", () => {
  it("finds the faces in a style sheet", () => {
    expect(fontFaces(`a{}${latin}b{}${cyrillic}\n${whole}`)).toEqual([latin, cyrillic, whole]);
    expect(fontFaces("a{color:red}")).toEqual([]);
  });

  it("reads the letters of a face", () => {
    expect(unicodeRanges("U+0-FF, U+131, U+4??")).toEqual([
      [0, 255],
      [0x131, 0x131],
      [0x400, 0x4ff],
    ]);
  });

  it("takes only those that the page has loaded, however the browser writes them", () => {
    const loaded = [
      { family: "Inter", style: "normal", weight: "400", unicodeRange: "U+0-FF, U+131" },
      { family: '"Hesap"', style: "normal", weight: "400", unicodeRange: "U+0-10FFFF" },
    ];
    expect(usedFonts([latin, cyrillic, whole], loaded)).toEqual([latin, whole]);
  });
});

describe("pictureCss", () => {
  it("lets the rules of the root apply inside a picture", () => {
    expect(pictureCss(":root{--a:1}:root[data-x] b{}", () => false)).toBe(
      ":is(html,._root){--a:1}:is(html,._root)[data-x] b{}",
    );
  });

  it("answers what a picture cannot ask, and leaves the other questions", () => {
    const css =
      "@media (pointer: coarse){a{}}@media (hover:hover){b{}}@media (prefers-color-scheme: dark) and (min-width: 40rem){c{}}";
    const matches = (query: string) => query.includes("coarse") || query.includes("dark");
    expect(pictureCss(css, matches)).toBe(
      "@media (min-width: 0px){a{}}@media (max-width: 0px){b{}}@media (min-width: 0px) and (min-width: 40rem){c{}}",
    );
  });

  it("leaves the fonts to those that are used", () => {
    expect(pictureCss(`a{}${latin}b{}`, () => false)).toBe("a{}b{}");
  });
});
