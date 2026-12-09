import { describe, expect, it } from "vitest";
import { maskInput } from "./input-mask";
import {
  formatPlate,
  isValidPlate,
  parsePlate,
  plateMask,
  plateParts,
  plateProblem,
  plateProvince,
} from "./plate";

describe("parsePlate", () => {
  it("reads any way of writing a plate", () => {
    expect(parsePlate("34 abc 123")).toBe("34ABC123");
    expect(parsePlate("34-ABC-123")).toBe("34ABC123");
    expect(parsePlate("06 ı 12345")).toBe("06I12345");
    expect(parsePlate("35 İz 4567")).toBe("35IZ4567");
  });

  it("keeps only what fits a plate's shape", () => {
    expect(parsePlate("3A")).toBe("3"); // letters wait for the il kodu
    expect(parsePlate("341")).toBe("34"); // digits wait for a letter
    expect(parsePlate("34ABCD")).toBe("34ABC");
    expect(parsePlate("34QWX")).toBe("34");
    expect(parsePlate("34ÇA")).toBe("34A");
    expect(parsePlate("34A123456")).toBe("34A12345");
    expect(parsePlate("34AB12345")).toBe("34AB1234");
    expect(parsePlate("34ABC1234")).toBe("34ABC123");
    expect(parsePlate("34AB12C3")).toBe("34AB123");
  });

  it("gives the same value for its own output", () => {
    for (const v of ["34ABC123", "06A1234", "3", "34AB"]) expect(parsePlate(formatPlate(v))).toBe(v);
  });
});

describe("formatPlate", () => {
  it("groups the parts and never ends in a space", () => {
    expect(formatPlate("34ABC123")).toBe("34 ABC 123");
    expect(formatPlate("34A")).toBe("34 A");
    expect(formatPlate("34")).toBe("34");
    expect(formatPlate("")).toBe("");
  });

  it("splits a value into its parts", () => {
    expect(plateParts("06AB1234")).toEqual({ province: "06", letters: "AB", digits: "1234" });
  });
});

describe("plateProblem", () => {
  it("accepts each shape", () => {
    for (const p of ["34 A 1234", "34 A 12345", "06 AB 123", "06 AB 1234", "35 ABC 12", "35 ABC 123"]) {
      expect(isValidPlate(p)).toBe(true);
    }
  });

  it("names what is wrong", () => {
    expect(plateProblem("34 A 123")).toBe("incomplete");
    expect(plateProblem("34 ABC 1")).toBe("incomplete");
    expect(plateProblem("34")).toBe("incomplete");
    expect(plateProblem("")).toBe("incomplete");
    expect(plateProblem("82 ABC 123")).toBe("province");
    expect(plateProblem("00 A 1234")).toBe("province");
  });
});

describe("plateProvince", () => {
  it("names the il of the kodu", () => {
    expect(plateProvince("34ABC123")).toBe("İstanbul");
    expect(plateProvince("01")).toBe("Adana");
    expect(plateProvince("81")).toBe("Düzce");
    expect(plateProvince("82")).toBeUndefined();
    expect(plateProvince("3")).toBeUndefined();
  });
});

describe("plateMask", () => {
  it("keeps the caret after the same character while typing", () => {
    expect(maskInput("34A", 3, plateMask)).toEqual({ text: "34 A", caret: 4, value: "34A" });
    expect(maskInput("34 ABC1", 7, plateMask)).toEqual({ text: "34 ABC 1", caret: 8, value: "34ABC1" });
  });
});
