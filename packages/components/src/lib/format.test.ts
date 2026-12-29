import { describe, expect, it } from "vitest";
import { decimalsOf, formatDate, formatDateTime, formatDecimals, formatTime } from "./format";

// 22:30 UTC on 28 November is already 29 November in Istanbul (UTC+3).
const instant = new Date("2026-11-28T22:30:00Z");

describe("date formatting with a time zone", () => {
  it("shows the instant in the given zone, whatever the runtime's zone is", () => {
    expect(formatDate(instant, { timeZone: "Europe/Istanbul" })).toBe("29 Kas 2026");
    expect(formatDate(instant, { timeZone: "UTC" })).toBe("28 Kas 2026");
    expect(formatTime(instant, { timeZone: "Europe/Istanbul" })).toBe("01:30");
    expect(formatDateTime(instant, { timeZone: "Europe/Istanbul" })).toContain("29 Kasım 2026");
  });

  it("keeps calendar days stored as midnight UTC on the same day", () => {
    expect(formatDate(new Date("2024-04-05T00:00:00Z"), { timeZone: "UTC" })).toBe("5 Nis 2024");
  });
});

describe("measured values", () => {
  it("writes the zeros that a column needs, and a third digit where there is one", () => {
    expect(formatDecimals(1284.5, 2)).toBe("1.284,50");
    expect(formatDecimals(1284, 2)).toBe("1.284,00");
    expect(formatDecimals(1284.512, 2)).toBe("1.284,512");
    expect(formatDecimals(0.00125, 4)).toBe("0,0013");
  });

  it("finds the digits of the most exact value", () => {
    expect(decimalsOf([19.1, 18.47, 0])).toBe(2);
    expect(decimalsOf([100, 20])).toBe(0);
    expect(decimalsOf([])).toBe(0);
    // A sum of what is written with two digits.
    expect(decimalsOf([0.1 + 0.2, 1276.462 - 1273.592])).toBe(2);
    expect(decimalsOf([0.0005])).toBe(3);
    expect(decimalsOf([0.0005], 4)).toBe(4);
  });
});
