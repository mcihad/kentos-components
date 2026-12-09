import { describe, expect, it } from "vitest";
import { formatParcel, normalizeParcelNumber, parcelProblem, parseParcel, parseParcelNumber } from "./parcel";

describe("parseParcel", () => {
  it("reads an ada and parsel written in one piece", () => {
    expect(parseParcel("1234/5")).toEqual({ ada: "1234", parsel: "5" });
    expect(parseParcel(" 1234 - 05 ")).toEqual({ ada: "1234", parsel: "5" });
    expect(parseParcel("1234 ada 5 parsel")).toEqual({ ada: "1234", parsel: "5" });
    expect(parseParcel("ADA: 1234 PARSEL: 5")).toEqual({ ada: "1234", parsel: "5" });
    expect(parseParcel("Parsel no 5, Ada no 0")).toEqual({ ada: "0", parsel: "5" });
  });

  it("is null without two numbers", () => {
    expect(parseParcel("1234")).toBeNull();
    expect(parseParcel("ada")).toBeNull();
    expect(parseParcel("12/3/4")).toBeNull();
  });
});

describe("parcel numbers", () => {
  it("keeps digits and drops leading zeros on demand", () => {
    expect(parseParcelNumber("12a34567")).toBe("123456");
    expect(normalizeParcelNumber("007")).toBe("7");
    expect(normalizeParcelNumber("000")).toBe("0");
    expect(normalizeParcelNumber("")).toBe("");
  });

  it("names what is missing", () => {
    expect(parcelProblem({ ada: "", parsel: "5" })).toBe("ada");
    expect(parcelProblem({ ada: "0", parsel: "" })).toBe("parsel");
    expect(parcelProblem({ ada: "12", parsel: "00" })).toBe("parselZero");
    expect(parcelProblem({ ada: "0", parsel: "5" })).toBeNull();
  });

  it("writes a parcel as tapu documents do", () => {
    expect(formatParcel({ ada: "01234", parsel: "5" })).toBe("1234 ada 5 parsel");
    expect(formatParcel({ ada: "1234", parsel: "5" }, { short: true })).toBe("1234/5");
    expect(formatParcel({ ada: "", parsel: "5" }, { short: true })).toBe("–/5");
    expect(formatParcel({ ada: "", parsel: "" })).toBe("");
  });
});
