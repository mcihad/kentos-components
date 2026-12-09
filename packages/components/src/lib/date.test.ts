import { describe, expect, it, vi } from "vitest";
import {
  addMonths,
  daysInRange,
  formatDayNumeric,
  formatRange,
  groupByDay,
  isBetween,
  maskDayInput,
  monthGrid,
  parseDay,
  startOfWeek,
  weekdayNames,
} from "./date";

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe("addMonths", () => {
  it("clamps the day to the target month", () => {
    expect(addMonths(day(2026, 1, 31), 1)).toEqual(day(2026, 2, 28));
    expect(addMonths(day(2024, 1, 31), 1)).toEqual(day(2024, 2, 29));
    expect(addMonths(day(2026, 3, 15), -3)).toEqual(day(2025, 12, 15));
  });
});

describe("weeks", () => {
  it("start on Monday", () => {
    expect(startOfWeek(day(2026, 11, 26))).toEqual(day(2026, 11, 23));
    expect(startOfWeek(day(2026, 11, 29))).toEqual(day(2026, 11, 23));
    expect(weekdayNames()[0]).toBe("Pzt");
  });

  it("fill a 6×7 month grid starting on a Monday", () => {
    const grid = monthGrid(day(2026, 11, 1));
    expect(grid).toHaveLength(42);
    expect(grid[0]).toEqual(day(2026, 10, 26));
    expect(grid[6]).toEqual(day(2026, 11, 1));
  });
});

describe("ranges", () => {
  it("include both ends in either order", () => {
    expect(isBetween(day(2026, 11, 5), day(2026, 11, 9), day(2026, 11, 1))).toBe(true);
    expect(isBetween(day(2026, 11, 10), day(2026, 11, 1), day(2026, 11, 9))).toBe(false);
    expect(daysInRange(day(2026, 11, 1), day(2026, 11, 7))).toBe(7);
  });

  it("are written with the shared month and year once", () => {
    expect(formatRange(day(2026, 11, 3), day(2026, 11, 9))).toBe("3 – 9 Kas 2026");
    expect(formatRange(day(2026, 10, 28), day(2026, 11, 3))).toBe("28 Eki – 3 Kas 2026");
    expect(formatRange(day(2025, 12, 28), day(2026, 1, 3))).toBe("28 Ara 2025 – 3 Oca 2026");
    expect(formatRange(day(2026, 11, 3), day(2026, 11, 3))).toBe("3 Kas 2026");
  });
});

describe("parseDay", () => {
  it("reads Turkish and ISO forms", () => {
    expect(parseDay("26.11.2026")).toEqual(day(2026, 11, 26));
    expect(parseDay("6/1/26")).toEqual(day(2026, 1, 6));
    expect(parseDay("2026-11-26")).toEqual(day(2026, 11, 26));
  });

  it("rejects impossible dates and other text", () => {
    expect(parseDay("31.02.2026")).toBeNull();
    expect(parseDay("yarın")).toBeNull();
    expect(parseDay("")).toBeNull();
  });

  it("puts two-digit years in this or the previous century", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 1));
    try {
      expect(parseDay("15.03.87")).toEqual(day(1987, 3, 15));
      expect(parseDay("1.1.00")).toEqual(day(2000, 1, 1));
      // Up to 20 years ahead stays in this century.
      expect(parseDay("1.1.46")).toEqual(day(2046, 1, 1));
      expect(parseDay("1.1.47")).toEqual(day(1947, 1, 1));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("formatDayNumeric", () => {
  it("pads day and month", () => {
    expect(formatDayNumeric(day(1987, 3, 5))).toBe("05.03.1987");
    expect(formatDayNumeric(day(2026, 11, 26))).toBe("26.11.2026");
  });
});

describe("maskDayInput", () => {
  it("adds the dots while typing digits", () => {
    expect(maskDayInput("1")).toBe("1");
    expect(maskDayInput("15")).toBe("15");
    expect(maskDayInput("150")).toBe("15.0");
    expect(maskDayInput("15031987")).toBe("15.03.1987");
    expect(maskDayInput("15.03.19871")).toBe("15.03.1987");
  });

  it("pads a one-digit part closed with a separator", () => {
    expect(maskDayInput("5.")).toBe("05.");
    expect(maskDayInput("5.3.")).toBe("05.03.");
    expect(maskDayInput("5/3/87")).toBe("05.03.87");
  });

  it("drops other characters and repeated separators", () => {
    expect(maskDayInput("1a5..03")).toBe("15.03");
    expect(maskDayInput("..")).toBe("");
    expect(maskDayInput("15.03.")).toBe("15.03.");
  });
});

describe("groupByDay", () => {
  // 8 Aralık 2026 14:30, local time.
  const now = new Date(2026, 11, 8, 14, 30);
  const entry = (id: string, time: Date) => ({ id, time, extra: id.toUpperCase() });

  it("groups any dated items by local day, newest first, and keeps their own fields", () => {
    const groups = groupByDay(
      [
        entry("a", new Date(2026, 11, 7, 9)),
        entry("b", new Date(2026, 11, 8, 8)),
        entry("c", new Date(2026, 11, 8, 14)),
        entry("d", new Date(2026, 10, 30, 9)),
      ],
      now,
    );
    expect(groups.map((g) => [g.kind, g.key])).toEqual([
      ["today", "2026-12-08"],
      ["yesterday", "2026-12-07"],
      ["date", "2026-11-30"],
    ]);
    expect(groups[0]?.items.map((i) => i.extra)).toEqual(["C", "B"]);
  });

  it("counts a time ahead of the clock as today and puts invalid times last", () => {
    const groups = groupByDay(
      [entry("bad", new Date(Number.NaN)), entry("ahead", new Date(2026, 11, 8, 23, 0))],
      now,
    );
    expect(groups.map((g) => g.key)).toEqual(["2026-12-08", "invalid"]);
  });
});
