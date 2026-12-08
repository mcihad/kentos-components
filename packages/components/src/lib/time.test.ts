import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyDay,
  applyTime,
  clampTime,
  formatTime,
  maskTimeInput,
  nearestTime,
  parseTime,
  roundTime,
  timeBounds,
  timeOfDay,
  timeOptions,
  withTime,
} from "./time";

describe("parseTime", () => {
  it("reads the usual ways of typing a time", () => {
    expect(parseTime("9")).toBe(540);
    expect(parseTime("09")).toBe(540);
    expect(parseTime("17")).toBe(1020);
    expect(parseTime("930")).toBe(570);
    expect(parseTime("0930")).toBe(570);
    expect(parseTime("1745")).toBe(1065);
    expect(parseTime("09:30")).toBe(570);
    expect(parseTime("9:30")).toBe(570);
    expect(parseTime("9.30")).toBe(570);
    expect(parseTime("9,30")).toBe(570);
    expect(parseTime("9 30")).toBe(570);
    expect(parseTime(" 09:30 ")).toBe(570);
    expect(parseTime("0")).toBe(0);
    expect(parseTime("00:00")).toBe(0);
    expect(parseTime("23:59")).toBe(1439);
  });

  it("reads a stored time with seconds and drops them", () => {
    expect(parseTime("09:30:00")).toBe(570);
    expect(parseTime("09:30:45")).toBe(570);
  });

  it("reads a single-digit minute as that minute", () => {
    expect(parseTime("9:5")).toBe(545);
  });

  it("returns null for anything that is not a time of day", () => {
    for (const text of [
      "",
      " ",
      "abc",
      "24:00",
      "25",
      "2400",
      "12:60",
      "9:75",
      "930a",
      "12345",
      "9::30",
      "-1",
    ]) {
      expect(parseTime(text), text).toBeNull();
    }
  });
});

describe("formatTime", () => {
  it("writes 24-hour time with two digits", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(570)).toBe("09:30");
    expect(formatTime(1065)).toBe("17:45");
    expect(formatTime(1439)).toBe("23:59");
  });

  it("keeps odd input inside the day", () => {
    expect(formatTime(-5)).toBe("00:00");
    expect(formatTime(5000)).toBe("23:59");
    expect(formatTime(569.6)).toBe("09:30");
    expect(formatTime(Number.NaN)).toBe("00:00");
  });

  it("round-trips with parseTime", () => {
    for (const m of [0, 1, 59, 60, 570, 1020, 1439]) expect(parseTime(formatTime(m))).toBe(m);
  });
});

describe("maskTimeInput", () => {
  it("adds the colon as digits are typed", () => {
    expect(maskTimeInput("")).toBe("");
    expect(maskTimeInput("0")).toBe("0");
    expect(maskTimeInput("09")).toBe("09");
    expect(maskTimeInput("093")).toBe("09:3");
    expect(maskTimeInput("0930")).toBe("09:30");
    expect(maskTimeInput("1745")).toBe("17:45");
  });

  it("pads an hour that cannot take a second digit", () => {
    expect(maskTimeInput("93")).toBe("09:3");
    expect(maskTimeInput("930")).toBe("09:30");
    expect(maskTimeInput("24")).toBe("02:4");
    expect(maskTimeInput("23")).toBe("23");
  });

  it("turns a typed separator into the colon, padding a one-digit hour", () => {
    expect(maskTimeInput("9.")).toBe("09:");
    expect(maskTimeInput("9.30")).toBe("09:30");
    expect(maskTimeInput("17:")).toBe("17:");
    expect(maskTimeInput("9 3")).toBe("09:3");
    expect(maskTimeInput(":")).toBe("");
  });

  it("limits the length and drops other characters", () => {
    expect(maskTimeInput("09:3099")).toBe("09:30");
    expect(maskTimeInput("a9b3c0")).toBe("09:30");
    expect(maskTimeInput("09:30:15")).toBe("09:30");
    expect(maskTimeInput("09::3")).toBe("09:3");
  });

  it("does not take a second digit after a minute that cannot have one", () => {
    expect(maskTimeInput("09:75")).toBe("09:7");
  });

  it("leaves a finished mask alone", () => {
    expect(maskTimeInput("09:30")).toBe("09:30");
  });
});

describe("timeOptions", () => {
  it("lists the day by step, 15 minutes by default", () => {
    const all = timeOptions();
    expect(all).toHaveLength(96);
    expect(all[0]).toBe(0);
    expect(all[1]).toBe(15);
    expect(all.at(-1)).toBe(1425);
  });

  it("includes both ends of min and max", () => {
    expect(timeOptions({ min: 480, max: 600, step: 30 })).toEqual([480, 510, 540, 570, 600]);
    expect(timeOptions({ min: 480, max: 1050, step: 30 })).toHaveLength(20);
  });

  it("follows the clock when min is not on the step", () => {
    expect(timeOptions({ min: 490, max: 600, step: 30 })).toEqual([510, 540, 570, 600]);
    expect(timeOptions({ min: 480, max: 590, step: 30 })).toEqual([480, 510, 540, 570]);
  });

  it("is empty when nothing fits", () => {
    expect(timeOptions({ min: 481, max: 489, step: 30 })).toEqual([]);
    expect(timeOptions({ min: 600, max: 500 })).toEqual([]);
  });

  it("adds an off-step time that lies in range, in order", () => {
    expect(timeOptions({ min: 480, max: 600, step: 30, include: 547 })).toEqual([
      480, 510, 540, 547, 570, 600,
    ]);
    expect(timeOptions({ min: 480, max: 600, step: 30, include: 540 })).toEqual([480, 510, 540, 570, 600]);
    expect(timeOptions({ min: 480, max: 600, step: 30, include: 700 })).toEqual([480, 510, 540, 570, 600]);
    expect(timeOptions({ min: 480, max: 600, step: 30, include: null })).toEqual([480, 510, 540, 570, 600]);
  });

  it("treats a bad step as one minute", () => {
    expect(timeOptions({ min: 0, max: 3, step: 0 })).toEqual([0, 1, 2, 3]);
    expect(timeOptions({ min: 0, max: 2, step: Number.NaN })).toEqual([0, 1, 2]);
  });

  it("stays inside the day", () => {
    expect(timeOptions({ min: -50, max: 5000, step: 720 })).toEqual([0, 720]);
  });
});

describe("clampTime and roundTime", () => {
  it("clamps between the bounds, either of which may be missing", () => {
    expect(clampTime(300, 480, 1050)).toBe(480);
    expect(clampTime(1200, 480, 1050)).toBe(1050);
    expect(clampTime(600, 480, 1050)).toBe(600);
    expect(clampTime(300, null, 400)).toBe(300);
    expect(clampTime(300, 400)).toBe(400);
    expect(clampTime(2000)).toBe(1439);
    expect(clampTime(600, 700, 500)).toBe(700);
  });

  it("rounds to the nearest step, halves up, or in one direction", () => {
    expect(roundTime(547, 15)).toBe(540);
    expect(roundTime(548, 15)).toBe(555);
    expect(roundTime(555, 30)).toBe(570);
    expect(roundTime(547, 15, "floor")).toBe(540);
    expect(roundTime(541, 15, "ceil")).toBe(555);
    expect(roundTime(540, 15, "ceil")).toBe(540);
  });

  it("never leaves the day", () => {
    expect(roundTime(1435, 15, "ceil")).toBe(1425);
    expect(roundTime(1439, 30)).toBe(1410);
    expect(roundTime(-4, 15)).toBe(0);
  });
});

describe("nearestTime", () => {
  it("finds the listed time closest to the given one", () => {
    const list = [480, 510, 540, 570];
    expect(nearestTime(list, 500)).toBe(510);
    expect(nearestTime(list, 100)).toBe(480);
    expect(nearestTime(list, 2000)).toBe(570);
    expect(nearestTime(list, 495)).toBe(480);
    expect(nearestTime([], 495)).toBeNull();
  });
});

describe("times and Dates", () => {
  const day = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s);

  it("reads the clock time of a Date", () => {
    expect(timeOfDay(day(2026, 11, 26, 14, 45, 30))).toBe(885);
    expect(timeOfDay(day(2026, 11, 26))).toBe(0);
  });

  it("puts a time on a day and zeroes the seconds", () => {
    expect(withTime(day(2026, 11, 26, 8, 15, 59), 885)).toEqual(day(2026, 11, 26, 14, 45));
    expect(withTime(day(2026, 11, 26), 1439)).toEqual(day(2026, 11, 26, 23, 59));
    expect(withTime(day(2026, 11, 26, 8), 99999)).toEqual(day(2026, 11, 26, 23, 59));
  });

  it("bounds the time only on the day of min and max", () => {
    const min = day(2026, 11, 26, 13, 30);
    const max = day(2026, 11, 28, 17, 0);
    expect(timeBounds(day(2026, 11, 26), min, max)).toEqual({ min: 810, max: undefined });
    expect(timeBounds(day(2026, 11, 27), min, max)).toEqual({ min: undefined, max: undefined });
    expect(timeBounds(day(2026, 11, 28), min, max)).toEqual({ min: undefined, max: 1020 });
    expect(timeBounds(day(2026, 11, 26), null, undefined)).toEqual({ min: undefined, max: undefined });
    const same = day(2026, 11, 26, 9);
    expect(timeBounds(day(2026, 11, 26), same, day(2026, 11, 26, 17))).toEqual({ min: 540, max: 1020 });
  });
});

describe("applyDay and applyTime", () => {
  const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

  afterEach(() => vi.useRealTimers());

  it("keeps the clock time when the day changes", () => {
    expect(applyDay(at(2026, 11, 26, 14, 45), at(2026, 12, 3))).toEqual(at(2026, 12, 3, 14, 45));
  });

  it("starts a first pick at 09:00, or at the given fallback", () => {
    expect(applyDay(null, at(2026, 12, 3))).toEqual(at(2026, 12, 3, 9, 0));
    expect(applyDay(null, at(2026, 12, 3), { fallback: 810 })).toEqual(at(2026, 12, 3, 13, 30));
  });

  it("moves the time into what the new day allows", () => {
    const min = at(2026, 12, 3, 13, 30);
    const max = at(2026, 12, 5, 11, 0);
    expect(applyDay(at(2026, 11, 26, 9, 0), at(2026, 12, 3), { min, max })).toEqual(at(2026, 12, 3, 13, 30));
    expect(applyDay(at(2026, 11, 26, 15, 0), at(2026, 12, 5), { min, max })).toEqual(at(2026, 12, 5, 11, 0));
    expect(applyDay(at(2026, 11, 26, 15, 0), at(2026, 12, 4), { min, max })).toEqual(at(2026, 12, 4, 15, 0));
  });

  it("keeps the day when the time changes", () => {
    expect(applyTime(at(2026, 11, 26, 8, 0), 885)).toEqual(at(2026, 11, 26, 14, 45));
  });

  it("moves a time into the bounds of the day it lands on", () => {
    const min = at(2026, 11, 26, 13, 30);
    expect(applyTime(at(2026, 11, 26, 15, 0), 600, { min })).toEqual(at(2026, 11, 26, 13, 30));
    expect(applyTime(at(2026, 11, 27, 15, 0), 600, { min })).toEqual(at(2026, 11, 27, 10, 0));
  });

  it("puts a time picked first on today, or on the nearest allowed day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(at(2026, 11, 26, 12, 0));
    expect(applyTime(null, 600)).toEqual(at(2026, 11, 26, 10, 0));
    expect(applyTime(null, 600, { min: at(2026, 12, 1, 8, 0) })).toEqual(at(2026, 12, 1, 10, 0));
    expect(applyTime(null, 300, { min: at(2026, 12, 1, 8, 0) })).toEqual(at(2026, 12, 1, 8, 0));
    expect(applyTime(null, 600, { max: at(2026, 11, 20, 17, 0) })).toEqual(at(2026, 11, 20, 10, 0));
  });
});
