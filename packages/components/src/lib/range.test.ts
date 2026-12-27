import { describe, expect, it } from "vitest";
import {
  countBars,
  drawSpan,
  inRange,
  isRangeSet,
  isWholeSpan,
  moveSpan,
  orderRange,
  readNumber,
  resizeSpan,
  snapNumber,
  spanPart,
  stopPosition,
  stopValue,
  writeNumber,
} from "./range";

const year = { min: 0, max: 12, step: 1 };

describe("number ranges", () => {
  it("is open where an end is null", () => {
    expect(inRange(150, { from: 100, to: null })).toBe(true);
    expect(inRange(99, { from: 100, to: null })).toBe(false);
    expect(inRange(5, { from: null, to: 5 })).toBe(true);
    expect(isRangeSet({ from: null, to: null })).toBe(false);
    expect(isRangeSet({ from: 0, to: null })).toBe(true);
  });

  it("turns a reversed range over", () => {
    expect(orderRange({ from: 9, to: 2 })).toEqual({ from: 2, to: 9 });
    expect(orderRange({ from: 9, to: null })).toEqual({ from: 9, to: null });
  });

  it("snaps from the minimum without dust", () => {
    expect(snapNumber(0.31, 0, 0.1)).toBe(0.3);
    expect(snapNumber(17, 5, 10)).toBe(15);
    expect(snapNumber(17.3, 0, 0)).toBe(17.3);
  });
});

describe("numbers as people write them", () => {
  it("reads thousands, decimals and what stands around them", () => {
    expect(readNumber("1.250")).toBe(1250);
    expect(readNumber("₺ 1.250.000")).toBe(1_250_000);
    expect(readNumber("1250,5")).toBe(1250.5);
    expect(readNumber("1.250,5 m²")).toBe(1250.5);
    expect(readNumber("1 250,5")).toBe(1250.5);
    expect(readNumber("2.5")).toBe(2.5);
    // Nobody writes thousands with a zero in front.
    expect(readNumber("0.250")).toBe(0.25);
    expect(readNumber("TL. 5")).toBe(5);
    expect(readNumber("TL.5")).toBe(5);
    expect(readNumber(".5")).toBe(0.5);
  });

  it("reads a minus, also a typographic one and one before the sign of the money", () => {
    for (const t of ["-40", "- 40", "−40", "–40", "-₺40", "₺ -40"]) expect(readNumber(t), t).toBe(-40);
    expect(readNumber("-1.250,5")).toBe(-1250.5);
  });

  it("gives null for nothing and for nonsense", () => {
    for (const t of ["", "  ", "-", "abc", ",", "1-2", "3x5", "1.25E+01", "1.2.3", "1,250.5", "40-"])
      expect(readNumber(t), t).toBeNull();
  });

  it("reads what is typed so far", () => {
    const typed = ["1", "1.", "1.2", "1.25", "1.250", "1.250,", "1.250,5"];
    expect(typed.map(readNumber)).toEqual([1, 1, 1.2, 1.25, 1250, 1250, 1250.5]);
  });

  it("reads back what it writes", () => {
    for (const n of [0, 12, 1250, 1_250_000, 0.25, 1234.5]) expect(readNumber(writeNumber(n))).toBe(n);
    expect(writeNumber(null)).toBe("");
  });
});

describe("uneven stops", () => {
  const stops = [0, 100, 500, 1000, 5000];

  it("finds a value between stops", () => {
    expect(stopPosition(0, stops)).toBe(0);
    expect(stopPosition(300, stops)).toBe(1.5);
    expect(stopPosition(5000, stops)).toBe(4);
    expect(stopPosition(99_999, stops)).toBe(4);
    expect(stopPosition(-5, stops)).toBe(0);
  });

  it("gives the stop at a position", () => {
    expect(stopValue(2, stops)).toBe(500);
    expect(stopValue(9, stops)).toBe(5000);
  });
});

describe("drawSpan", () => {
  it("takes in every bar it touches", () => {
    expect(drawSpan(3.2, 6.1, year, true)).toEqual([3, 7]);
    expect(drawSpan(6.1, 3.2, year, true)).toEqual([3, 7]);
    expect(drawSpan(3.2, 3.4, year, true)).toEqual([3, 4]);
  });

  it("goes to the nearest step otherwise, and over the fixed end", () => {
    expect(drawSpan(3, 6.4, year)).toEqual([3, 6]);
    expect(drawSpan(6, 2.2, year)).toEqual([2, 6]);
    expect(drawSpan(6, 6, year)).toEqual([6, 7]);
  });

  it("stays on the scale and between its limits", () => {
    expect(drawSpan(10, 40, year)).toEqual([10, 12]);
    expect(drawSpan(12, 12, year)).toEqual([11, 12]);
    expect(drawSpan(0, 10, { ...year, maxSpan: 3 })).toEqual([0, 3]);
    expect(drawSpan(10, 0, { ...year, maxSpan: 3 })).toEqual([7, 10]);
    expect(drawSpan(5, 6, { ...year, minSpan: 4 })).toEqual([5, 9]);
  });

  it("works without steps", () => {
    expect(drawSpan(0.25, 0.75, { min: 0, max: 1, step: 0 })).toEqual([0.25, 0.75]);
  });
});

describe("moveSpan and resizeSpan", () => {
  it("keeps the length and stops at the ends", () => {
    expect(moveSpan([3, 6], 2.4, year)).toEqual([5, 8]);
    expect(moveSpan([3, 6], 50, year)).toEqual([9, 12]);
    expect(moveSpan([3, 6], -50, year)).toEqual([0, 3]);
  });

  it("does not let the ends pass each other", () => {
    expect(resizeSpan([3, 6], 0, 9, year)).toEqual([5, 6]);
    expect(resizeSpan([3, 6], 1, 0, year)).toEqual([3, 4]);
    expect(resizeSpan([3, 6], 1, 99, year)).toEqual([3, 12]);
    expect(resizeSpan([3, 6], 0, 0, { ...year, maxSpan: 4 })).toEqual([2, 6]);
  });

  it("knows the whole scale", () => {
    expect(isWholeSpan([0, 12], year)).toBe(true);
    expect(isWholeSpan([0, 11], year)).toBe(false);
  });
});

describe("spanPart", () => {
  it("takes an end from near it", () => {
    expect(spanPart(95, 100, 200, 10)).toBe("start");
    expect(spanPart(105, 100, 200, 10)).toBe("start");
    expect(spanPart(209, 100, 200, 10)).toBe("end");
    expect(spanPart(150, 100, 200, 10)).toBe("inside");
    expect(spanPart(50, 100, 200, 10)).toBe("outside");
  });

  it("leaves the middle of a narrow span to be moved", () => {
    expect(spanPart(108, 100, 116, 22)).toBe("inside");
    expect(spanPart(101, 100, 116, 22)).toBe("start");
    expect(spanPart(115, 100, 116, 22)).toBe("end");
  });
});

describe("countBars", () => {
  it("counts every value once, the last one too", () => {
    const bars = countBars([0, 4, 5, 10, 11, -1], { min: 0, max: 10, bars: 2 });
    expect(bars).toEqual([
      { from: 0, to: 5, count: 2 },
      { from: 5, to: 10, count: 2 },
    ]);
  });
});
