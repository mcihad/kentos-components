import { describe, expect, it } from "vitest";
import { fitLabels, fitRow } from "./fit-labels";

/** Labels of one width, centred every `step` pixels. */
const row = (n: number, step: number, width: number) =>
  Array.from({ length: n }, (_, i) => ({ left: i * step - width / 2, right: i * step + width / 2 }));

describe("fitLabels", () => {
  it("shows all that fit", () => {
    expect(fitLabels(row(5, 50, 40))).toEqual([0, 1, 2, 3, 4]);
    expect(fitLabels(row(1, 50, 400))).toEqual([0]);
    expect(fitLabels([])).toEqual([]);
  });

  it("leaves out every second one, or more", () => {
    expect(fitLabels(row(5, 50, 48))).toEqual([0, 2, 4]);
    expect(fitLabels(row(7, 20, 48))).toEqual([0, 3, 6]);
  });

  it("keeps the last, if asked, when there is room for it", () => {
    // Every second one of four, and the fourth stands far enough from the third.
    const boxes = [
      { left: 0, right: 40 },
      { left: 30, right: 70 },
      { left: 80, right: 120 },
      { left: 140, right: 180 },
    ];
    expect(fitLabels(boxes)).toEqual([0, 2]);
    expect(fitLabels(boxes, { keepLast: true })).toEqual([0, 2, 3]);
  });

  it("is left with one when two do not fit", () => {
    expect(fitLabels(row(4, 5, 80))).toEqual([0]);
  });
});

describe("fitRow", () => {
  const room = (room: number, more = false) => ({ room, gap: 4, counter: 30, more });

  it("shows all of them where they fit, without room for a counter", () => {
    expect(fitRow([50, 50, 50], room(158))).toBe(3);
    expect(fitRow([50], room(50))).toBe(1);
    expect(fitRow([], room(100))).toBe(0);
    // As a browser writes the widths of a row that is as wide as what is in it.
    expect(fitRow([57.5938, 84.4531], room(146.0468))).toBe(2);
  });

  it("leaves room for the counter as soon as one does not fit", () => {
    // Two and the counter take 50 + 4 + 50 + 4 + 30.
    expect(fitRow([50, 50, 50], room(157))).toBe(2);
    expect(fitRow([50, 50, 50], room(138))).toBe(2);
    expect(fitRow([50, 50, 50], room(137))).toBe(1);
  });

  it("has the counter beside them when there are more than these", () => {
    expect(fitRow([50, 50], room(104))).toBe(2);
    expect(fitRow([50, 50], room(104, true))).toBe(1);
    expect(fitRow([50, 50], room(138, true))).toBe(2);
  });

  it("always shows one, however narrow it is", () => {
    expect(fitRow([300, 20], room(60))).toBe(1);
    expect(fitRow([300], room(0))).toBe(1);
  });
});
