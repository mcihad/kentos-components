import { describe, expect, it } from "vitest";
import { isValidTckn, maskTckn, parseTckn, tcknProblem } from "./tckn";

describe("tcknProblem", () => {
  it("accepts a number whose check digits match", () => {
    expect(tcknProblem("10000000146")).toBeNull();
    expect(isValidTckn("10000000146")).toBe(true);
    expect(isValidTckn("100 000 001 46")).toBe(true);
  });

  it("names what is wrong", () => {
    expect(tcknProblem("10000000145")).toBe("checksum");
    expect(tcknProblem("10000000136")).toBe("checksum");
    expect(tcknProblem("01234567890")).toBe("leadingZero");
    expect(tcknProblem("1000000014")).toBe("length");
    expect(tcknProblem("100000001466")).toBe("length");
    expect(tcknProblem("1000000014a")).toBe("length");
    expect(tcknProblem("")).toBe("length");
  });

  it("makes the modulo of the tenth digit non-negative", () => {
    // First nine digits 1,9,0,9,0,9,0,9,0: odd positions add up to 1, even ones to 36.
    // 1·7 − 36 = −29; JavaScript's % gives −9, the tenth digit must be 1.
    const base = "190909090";
    const tenth = 1;
    const eleventh = (1 + 36 + tenth) % 10;
    expect(tcknProblem(`${base}${tenth}${eleventh}`)).toBeNull();
    expect(tcknProblem(`${base}9${eleventh}`)).toBe("checksum");
  });

  it("is not satisfied by a wrong eleventh digit", () => {
    expect(isValidTckn("10000000147")).toBe(false);
    expect(isValidTckn("10000000140")).toBe(false);
  });
});

describe("parseTckn", () => {
  it("keeps the digits, at most 11", () => {
    expect(parseTckn("100 000-001 46")).toBe("10000000146");
    expect(parseTckn("1000000014655")).toBe("10000000146");
    expect(parseTckn("TC: 123")).toBe("123");
    expect(parseTckn("")).toBe("");
  });
});

describe("maskTckn", () => {
  it("shows the first three and last two digits of a whole number", () => {
    expect(maskTckn("10000000146")).toBe("100******46");
    expect(maskTckn("100 000 001 46", "•")).toBe("100••••••46");
  });

  it("keeps only the first three digits of an unfinished number", () => {
    expect(maskTckn("1000000")).toBe("100****");
    expect(maskTckn("10")).toBe("10");
    expect(maskTckn("")).toBe("");
  });
});
