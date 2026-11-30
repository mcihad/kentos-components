import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatTime } from "./format";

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
