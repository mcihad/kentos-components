// kit-lint-ignore-file hex-colour: colours as data
import { describe, expect, it } from "vitest";
import { colorSwatches, contrastRatio, hexToHsv, hsvToHex, parseColor, textOn } from "./color";

describe("colour", () => {
  it("reads what people type", () => {
    expect(parseColor(" 1A2B3C ")).toBe("#1a2b3c");
    expect(parseColor("#abc")).toBe("#aabbcc");
    expect(parseColor("#12345")).toBeNull();
    expect(parseColor("mavi")).toBeNull();
  });

  it("goes to HSV and back unchanged", () => {
    for (const { value } of colorSwatches) expect(hsvToHex(hexToHsv(value))).toBe(value);
    for (const hex of ["#000000", "#ffffff", "#808080", "#ff0000", "#00ff00", "#0000ff", "#ff00fe"])
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    expect(hexToHsv("#00ff00")).toEqual({ h: 120, s: 1, v: 1 });
  });

  it("writes on a colour in what reads better", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(textOn("#163a70")).toBe("#ffffff");
    expect(textOn("#f2c037")).toBe("#000000");
  });
});
