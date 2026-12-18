import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  businessDaysBetween,
  deadlineStatus,
  isBusinessDay,
  legalDeadline,
  nextBusinessDay,
  turkishHolidays,
  workCalendar,
} from "./business-days";

const day = (text: string) => {
  const [y, m, d] = text.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

describe("turkishHolidays", () => {
  it("lists the fixed days and both bayrams with their eves", () => {
    const list = turkishHolidays(2026).map((h) => `${iso(h.date)} ${h.name}${h.half ? " (yarım)" : ""}`);
    expect(list).toEqual([
      "2026-01-01 Yılbaşı",
      "2026-03-19 Ramazan Bayramı arifesi (yarım)",
      "2026-03-20 Ramazan Bayramı 1. gün",
      "2026-03-21 Ramazan Bayramı 2. gün",
      "2026-03-22 Ramazan Bayramı 3. gün",
      "2026-04-23 Ulusal Egemenlik ve Çocuk Bayramı",
      "2026-05-01 Emek ve Dayanışma Günü",
      "2026-05-19 Atatürk'ü Anma, Gençlik ve Spor Bayramı",
      "2026-05-26 Kurban Bayramı arifesi (yarım)",
      "2026-05-27 Kurban Bayramı 1. gün",
      "2026-05-28 Kurban Bayramı 2. gün",
      "2026-05-29 Kurban Bayramı 3. gün",
      "2026-05-30 Kurban Bayramı 4. gün",
      "2026-07-15 Demokrasi ve Millî Birlik Günü",
      "2026-08-30 Zafer Bayramı",
      "2026-10-28 Cumhuriyet Bayramı arifesi (yarım)",
      "2026-10-29 Cumhuriyet Bayramı",
    ]);
  });

  it("works out unannounced years from the Hijri calendar and marks them", () => {
    const list = turkishHolidays(2030);
    const ramazan = list.find((h) => h.name === "Ramazan Bayramı 1. gün");
    expect(ramazan?.estimated).toBe(true);
    expect(ramazan && iso(ramazan.date)).toBe("2030-02-04");
    expect(list.find((h) => h.name === "Yılbaşı")?.estimated).toBeUndefined();
  });

  it("agrees with the announced table where both exist", () => {
    // The table wins for 2024–2027; the estimate must give the same days, or it is not to be trusted later.
    for (const [year, ramazan] of [
      [2024, "2024-04-10"],
      [2025, "2025-03-30"],
      [2026, "2026-03-20"],
      [2027, "2027-03-09"],
    ] as const) {
      expect(
        iso(turkishHolidays(year).find((h) => h.name === "Ramazan Bayramı 1. gün")?.date ?? new Date(0)),
      ).toBe(ramazan);
    }
  });

  it("has no 15 Temmuz before 2017", () => {
    expect(turkishHolidays(2016).some((h) => h.name.startsWith("Demokrasi"))).toBe(false);
  });
});

describe("working days", () => {
  it("skips weekends and holidays, eves off by default", () => {
    expect(isBusinessDay(day("2026-03-18"))).toBe(true); // Wednesday
    expect(isBusinessDay(day("2026-03-19"))).toBe(false); // eve
    expect(isBusinessDay(day("2026-03-21"))).toBe(false); // Saturday and bayram
    expect(isBusinessDay(day("2026-03-23"))).toBe(true);
    expect(isBusinessDay(day("2026-03-19"), workCalendar({ halfDays: "work" }))).toBe(true);
  });

  it("takes days off the application adds", () => {
    const calendar = workCalendar({ extra: [{ date: day("2026-03-18"), name: "İdari izin" }] });
    expect(calendar.isWorkday(day("2026-03-18"))).toBe(false);
    expect(calendar.holidayOn(day("2026-03-18"))?.name).toBe("İdari izin");
  });

  it("finds the next working day", () => {
    expect(iso(nextBusinessDay(day("2026-03-19")))).toBe("2026-03-23");
    expect(iso(nextBusinessDay(day("2026-03-23")))).toBe("2026-03-23");
  });

  it("adds working days in both directions", () => {
    expect(iso(addBusinessDays(day("2026-03-16"), 3))).toBe("2026-03-23"); // Mon + Tue, Wed, (eve, bayram, weekend) Mon
    expect(iso(addBusinessDays(day("2026-03-23"), -2))).toBe("2026-03-17");
    expect(iso(addBusinessDays(day("2026-03-21"), 0))).toBe("2026-03-23");
  });

  it("counts working days between two days", () => {
    expect(businessDaysBetween(day("2026-12-07"), day("2026-12-10"))).toBe(3);
    expect(businessDaysBetween(day("2026-12-10"), day("2026-12-07"))).toBe(-3);
    expect(businessDaysBetween(day("2026-12-07"), day("2026-12-07"))).toBe(0);
    expect(businessDaysBetween(day("2026-03-16"), day("2026-03-23"))).toBe(3);
  });
});

describe("legalDeadline", () => {
  it("counts working days", () => {
    // Bilgi edinme: 15 working days from 1 December 2026.
    expect(iso(legalDeadline(day("2026-12-01"), 15, "businessDays"))).toBe("2026-12-22");
  });

  it("moves a calendar deadline that ends on a day off", () => {
    expect(iso(legalDeadline(day("2026-12-02"), 30, "days"))).toBe("2027-01-04"); // 1 Jan holiday, then weekend
    expect(iso(legalDeadline(day("2026-12-02"), 2, "weeks"))).toBe("2026-12-16");
    expect(iso(legalDeadline(day("2026-01-31"), 1, "months"))).toBe("2026-03-02"); // 28 Feb is a Saturday
  });
});

describe("deadlineStatus", () => {
  const now = day("2026-12-07"); // Monday
  it("says how far a deadline is", () => {
    expect(deadlineStatus(day("2026-12-18"), { now })).toEqual({ state: "open", businessDays: 9, days: 11 });
    expect(deadlineStatus(day("2026-12-10"), { now })).toEqual({ state: "soon", businessDays: 3, days: 3 });
    expect(deadlineStatus(day("2026-12-07"), { now }).state).toBe("today");
    expect(deadlineStatus(day("2026-12-04"), { now })).toEqual({
      state: "overdue",
      businessDays: -1,
      days: -3,
    });
  });

  it("ignores the time of day", () => {
    expect(deadlineStatus(new Date(2026, 11, 7, 23, 59), { now: new Date(2026, 11, 7, 0, 1) }).state).toBe(
      "today",
    );
  });
});
