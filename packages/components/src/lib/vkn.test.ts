import { describe, expect, it } from "vitest";
import { isValidVkn, parseVkn, taxIdKind, vknProblem } from "./vkn";

/** A VKN with the check digit the Gelir İdaresi algorithm gives for nine digits. */
function withCheck(nine: string): string {
  for (let d = 0; d <= 9; d++) if (isValidVkn(`${nine}${d}`)) return `${nine}${d}`;
  throw new Error("no check digit");
}

describe("vknProblem", () => {
  it("accepts numbers whose check digit matches", () => {
    expect(vknProblem("1234567890")).toBeNull();
    expect(isValidVkn("0000000001")).toBe(true);
    expect(isValidVkn("123 456 7890")).toBe(true);
  });

  it("finds exactly one check digit for any nine digits", () => {
    for (const nine of ["987654321", "000000001", "472915306", "555555555"]) {
      const valid = [...Array(10).keys()].filter((d) => isValidVkn(`${nine}${d}`));
      expect(valid).toHaveLength(1);
      expect(withCheck(nine)).toHaveLength(10);
    }
  });

  it("names what is wrong", () => {
    expect(vknProblem("1234567891")).toBe("checksum");
    expect(vknProblem("123456789")).toBe("length");
    expect(vknProblem("12345678901")).toBe("length");
    expect(vknProblem("12345678a0")).toBe("length");
  });

  it("checks 11 digits as a TC kimlik no when asked", () => {
    expect(vknProblem("10000000146", { allowTckn: true })).toBeNull();
    expect(vknProblem("10000000145", { allowTckn: true })).toBe("checksum");
    expect(vknProblem("01234567890", { allowTckn: true })).toBe("leadingZero");
    expect(vknProblem("1234567890", { allowTckn: true })).toBeNull();
  });
});

describe("parseVkn and taxIdKind", () => {
  it("keeps the digits up to the field's length", () => {
    expect(parseVkn("123-456 78901")).toBe("1234567890");
    expect(parseVkn("123-456 78901", 11)).toBe("12345678901");
  });

  it("tells a VKN from a TCKN by length", () => {
    expect(taxIdKind("1234567890")).toBe("vkn");
    expect(taxIdKind("10000000146")).toBe("tckn");
    expect(taxIdKind("123")).toBeNull();
  });
});
