import { describe, expect, it } from "vitest";
import {
  atGridMinute,
  clipToGrid,
  daySlots,
  eventLabel,
  formatTimeSpan,
  gridHours,
  gridMinutes,
  layoutDay,
  moveSlotFocus,
  nowMinutes,
  overlapsAny,
  scheduleTitle,
  shiftDate,
  swipeDirection,
  touchesDay,
  weekDays,
} from "./schedule";

// Wednesday 9 December 2026.
const day = new Date(2026, 11, 9);
const at = (h: number, m = 0, d = day) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
const ev = (id: string, from: [number, number], to: [number, number]) => ({
  id,
  start: at(...from),
  end: at(...to),
});
const hours = gridHours(8, 18);

describe("gridHours", () => {
  it("keeps legal hours and repairs the rest", () => {
    expect(gridHours(9, 17)).toEqual({ startHour: 9, endHour: 17 });
    expect(gridHours()).toEqual({ startHour: 8, endHour: 18 });
    expect(gridHours(0, 24)).toEqual({ startHour: 0, endHour: 24 });
    expect(gridHours(18, 8)).toEqual({ startHour: 8, endHour: 18 });
    expect(gridHours(8, 8)).toEqual({ startHour: 8, endHour: 18 });
    expect(gridHours(7.5, 17.2)).toEqual({ startHour: 7, endHour: 18 });
    expect(gridHours(-3, 40)).toEqual({ startHour: 0, endHour: 24 });
  });

  it("counts the minutes of the grid", () => {
    expect(gridMinutes(hours)).toBe(600);
  });
});

describe("clipToGrid", () => {
  it("measures an event in minutes from the top of the grid", () => {
    expect(clipToGrid(ev("a", [9, 30], [10, 0]), day, hours)).toEqual({
      start: 90,
      end: 120,
      clippedStart: false,
      clippedEnd: false,
    });
  });

  it("cuts an event at the edges of the grid and says so", () => {
    expect(clipToGrid(ev("a", [7, 0], [9, 0]), day, hours)).toEqual({
      start: 0,
      end: 60,
      clippedStart: true,
      clippedEnd: false,
    });
    expect(clipToGrid(ev("b", [17, 30], [19, 0]), day, hours)).toEqual({
      start: 570,
      end: 600,
      clippedStart: false,
      clippedEnd: true,
    });
  });

  it("drops events outside the grid or on another day", () => {
    expect(clipToGrid(ev("a", [6, 0], [8, 0]), day, hours)).toBeNull();
    expect(clipToGrid(ev("b", [18, 0], [19, 0]), day, hours)).toBeNull();
    expect(clipToGrid(ev("c", [9, 0], [10, 0]), at(0, 0, new Date(2026, 11, 10)), hours)).toBeNull();
  });

  it("draws a short event at least `minMinutes` tall", () => {
    expect(clipToGrid(ev("a", [9, 0], [9, 15]), day, hours, 30)?.end).toBe(90);
    expect(clipToGrid(ev("a", [9, 0], [9, 0]), day, hours, 30)).toMatchObject({ start: 60, end: 90 });
    // At the bottom edge it stays inside the grid.
    expect(clipToGrid(ev("a", [17, 55], [17, 58]), day, hours, 30)?.end).toBe(600);
  });

  it("clips the part of an event that crosses midnight to each day", () => {
    const night = { start: at(23, 0), end: at(9, 0, new Date(2026, 11, 10)) };
    const all = gridHours(0, 24);
    expect(clipToGrid(night, day, all)).toMatchObject({ start: 1380, end: 1440, clippedEnd: true });
    expect(clipToGrid(night, new Date(2026, 11, 10), all)).toMatchObject({
      start: 0,
      end: 540,
      clippedStart: true,
    });
  });
});

describe("layoutDay", () => {
  const cols = (events: ReturnType<typeof ev>[]) =>
    layoutDay(events, day, hours).map((p) => [p.item.id, p.column, p.columns]);

  it("gives a lone event the whole width", () => {
    expect(cols([ev("a", [9, 0], [10, 0])])).toEqual([["a", 0, 1]]);
  });

  it("puts overlapping events side by side", () => {
    expect(cols([ev("a", [9, 0], [10, 0]), ev("b", [9, 30], [10, 30])])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
    ]);
  });

  it("does not widen events that merely touch", () => {
    expect(cols([ev("a", [9, 0], [10, 0]), ev("b", [10, 0], [11, 0])])).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ]);
  });

  it("reuses a free column inside one group", () => {
    // a and b overlap; c starts after a ended but while b still runs: c goes under a, in column 0.
    expect(cols([ev("a", [9, 0], [10, 0]), ev("b", [9, 30], [11, 0]), ev("c", [10, 0], [10, 30])])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 2],
    ]);
  });

  it("opens a third column when three overlap, and separates later groups", () => {
    expect(
      cols([
        ev("a", [9, 0], [11, 0]),
        ev("b", [9, 30], [10, 30]),
        ev("c", [10, 0], [10, 45]),
        ev("d", [13, 0], [14, 0]),
      ]),
    ).toEqual([
      ["a", 0, 3],
      ["b", 1, 3],
      ["c", 2, 3],
      ["d", 0, 1],
    ]);
  });

  it("starts the longer of two events that begin together first", () => {
    expect(cols([ev("short", [9, 0], [9, 30]), ev("long", [9, 0], [11, 0])])).toEqual([
      ["long", 0, 2],
      ["short", 1, 2],
    ]);
  });

  it("orders by time whatever the input order, and ignores other days", () => {
    const other = { id: "x", start: at(9, 0, new Date(2026, 11, 8)), end: at(10, 0, new Date(2026, 11, 8)) };
    expect(cols([ev("late", [15, 0], [16, 0]), other, ev("early", [8, 30], [9, 0])])).toEqual([
      ["early", 0, 1],
      ["late", 0, 1],
    ]);
  });

  it("counts the thin events as slot-tall ones when asked, so they overlap what they would hide", () => {
    const events = [ev("a", [9, 0], [9, 10]), ev("b", [9, 15], [9, 25])];
    expect(layoutDay(events, day, hours).map((p) => p.columns)).toEqual([1, 1]);
    expect(layoutDay(events, day, hours, 30).map((p) => p.columns)).toEqual([2, 2]);
  });
});

describe("daySlots", () => {
  it("cuts the day into slots from the top of the grid", () => {
    const slots = daySlots(day, hours, 30);
    expect(slots).toHaveLength(20);
    expect(formatTimeSpan(slots[0])).toBe("08:00–08:30");
    expect(formatTimeSpan(slots[19])).toBe("17:30–18:00");
  });

  it("shortens the last slot of a grid that is not a whole number of slots", () => {
    const slots = daySlots(day, gridHours(8, 10), 45);
    expect(slots.map(formatTimeSpan)).toEqual(["08:00–08:45", "08:45–09:30", "09:30–10:00"]);
  });

  it("reaches the end of the day with a 24:00 grid", () => {
    const slots = daySlots(day, gridHours(22, 24), 60);
    expect(slots[1].end).toEqual(new Date(2026, 11, 10, 0, 0));
  });
});

describe("overlapsAny and touchesDay", () => {
  const lunch = [{ start: at(12, 0), end: at(13, 0) }];

  it("finds an overlap but not a touch", () => {
    expect(overlapsAny({ start: at(12, 30), end: at(13, 0) }, lunch)).toBe(true);
    expect(overlapsAny({ start: at(11, 30), end: at(12, 0) }, lunch)).toBe(false);
    expect(overlapsAny({ start: at(13, 0), end: at(13, 30) }, lunch)).toBe(false);
    expect(overlapsAny({ start: at(12, 0), end: at(12, 30) }, undefined)).toBe(false);
  });

  it("knows which days an event is on", () => {
    const night = { start: at(23, 0), end: at(1, 0, new Date(2026, 11, 10)) };
    expect(touchesDay(night, day)).toBe(true);
    expect(touchesDay(night, new Date(2026, 11, 10))).toBe(true);
    expect(touchesDay(night, new Date(2026, 11, 11))).toBe(false);
    // Ending exactly at midnight leaves the next day alone.
    expect(
      touchesDay({ start: at(22, 0), end: at(0, 0, new Date(2026, 11, 10)) }, new Date(2026, 11, 10)),
    ).toBe(false);
    expect(touchesDay({ start: at(9, 0), end: at(9, 0) }, day)).toBe(true);
  });
});

describe("weeks and titles", () => {
  it("lists the week from Monday to Sunday", () => {
    const days = weekDays(day);
    expect(days.map((d) => d.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(weekDays(new Date(2026, 11, 13)).map((d) => d.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13]);
    expect(weekDays(new Date(2026, 11, 14))[0].getDate()).toBe(14);
  });

  it("moves a day or a week", () => {
    expect(shiftDate(day, "day", 1).getDate()).toBe(10);
    expect(shiftDate(day, "day", -1).getDate()).toBe(8);
    expect(shiftDate(day, "week", 1).getDate()).toBe(16);
    expect(shiftDate(new Date(2026, 11, 30), "day", 1)).toEqual(new Date(2026, 11, 31));
    expect(shiftDate(new Date(2026, 11, 28), "week", 1)).toEqual(new Date(2027, 0, 4));
  });

  it("titles a week as a range and a day by its name", () => {
    expect(scheduleTitle(day, "week")).toBe("7 – 13 Ara 2026");
    expect(scheduleTitle(new Date(2026, 11, 30), "week")).toBe("28 Ara 2026 – 3 Oca 2027");
    expect(scheduleTitle(day, "day")).toBe("9 Aralık 2026 Çarşamba");
  });
});

describe("labels", () => {
  it("writes the time span and the accessible name of an event", () => {
    const event = { ...ev("a", [9, 30], [10, 0]), title: "Nikah işlemi" };
    expect(formatTimeSpan(event)).toBe("09:30–10:00");
    expect(eventLabel(event)).toBe("09:30–10:00, Nikah işlemi");
    expect(eventLabel({ ...event, subtitle: "Salon 2" })).toBe("09:30–10:00, Nikah işlemi, Salon 2");
  });
});

describe("nowMinutes", () => {
  it("is the distance from the top of the grid, on that day only", () => {
    expect(nowMinutes(at(9, 30), day, hours)).toBe(90);
    expect(nowMinutes(at(9, 30), new Date(2026, 11, 10), hours)).toBeNull();
  });

  it("is hidden outside the grid", () => {
    expect(nowMinutes(at(7, 59), day, hours)).toBeNull();
    expect(nowMinutes(at(18, 1), day, hours)).toBeNull();
    expect(nowMinutes(at(8, 0), day, hours)).toBe(0);
  });
});

describe("atGridMinute", () => {
  it("counts from the start hour", () => {
    expect(atGridMinute(day, hours, 90)).toEqual(at(9, 30));
    expect(atGridMinute(at(15, 0), hours, 0)).toEqual(at(8, 0));
  });
});

describe("moveSlotFocus", () => {
  const size = { days: 7, slots: 20 };

  it("moves by slot and by day, and stays inside", () => {
    expect(moveSlotFocus({ day: 2, slot: 5 }, "ArrowDown", size)).toEqual({ day: 2, slot: 6 });
    expect(moveSlotFocus({ day: 2, slot: 5 }, "ArrowUp", size)).toEqual({ day: 2, slot: 4 });
    expect(moveSlotFocus({ day: 2, slot: 5 }, "ArrowRight", size)).toEqual({ day: 3, slot: 5 });
    expect(moveSlotFocus({ day: 0, slot: 0 }, "ArrowLeft", size)).toEqual({ day: 0, slot: 0 });
    expect(moveSlotFocus({ day: 6, slot: 19 }, "ArrowDown", size)).toEqual({ day: 6, slot: 19 });
  });

  it("jumps to the ends of the day and by a quarter of it", () => {
    expect(moveSlotFocus({ day: 1, slot: 7 }, "Home", size)).toEqual({ day: 1, slot: 0 });
    expect(moveSlotFocus({ day: 1, slot: 7 }, "End", size)).toEqual({ day: 1, slot: 19 });
    expect(moveSlotFocus({ day: 1, slot: 7 }, "PageDown", size)).toEqual({ day: 1, slot: 12 });
    expect(moveSlotFocus({ day: 1, slot: 7 }, "PageUp", size)).toEqual({ day: 1, slot: 2 });
  });

  it("leaves other keys alone", () => {
    expect(moveSlotFocus({ day: 0, slot: 0 }, "Tab", size)).toBeNull();
    expect(moveSlotFocus({ day: 0, slot: 0 }, "a", size)).toBeNull();
  });
});

describe("swipeDirection", () => {
  it("turns a clear leftward swipe into the next day and a rightward one into the previous", () => {
    expect(swipeDirection({ dx: -80, dy: 10 })).toBe(1);
    expect(swipeDirection({ dx: 80, dy: -10 })).toBe(-1);
  });

  it("ignores short drags and scrolling", () => {
    expect(swipeDirection({ dx: -30, dy: 0 })).toBe(0);
    expect(swipeDirection({ dx: -60, dy: 50 })).toBe(0);
    expect(swipeDirection({ dx: 10, dy: 200 })).toBe(0);
  });
});
