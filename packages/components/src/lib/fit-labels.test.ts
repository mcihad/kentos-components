import { describe, expect, it } from "vitest";
import { fitLabels } from "./fit-labels";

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
