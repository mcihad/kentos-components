import { describe, expect, it } from "vitest";
import { flowArrowAt, flowArrowAtEnd, flowArrows, flowRuns, flowShift, flowTime } from "./map-flow";

const everywhere = [-1e6, -1e6, 1e6, 1e6] as const;
const straight = (from: number, to: number) => [
  [from, 0],
  [to, 0],
];
const placesOf = (lines: Parameters<typeof flowRuns>[0]) => flowRuns(lines).map(({ places }) => places);

describe("flowRuns", () => {
  it("joins lines that go on from each other, whatever their order", () => {
    const [run, ...others] = flowRuns([straight(10, 30), straight(0, 10), straight(30, 35)]);
    expect(others).toEqual([]);
    expect(run?.places).toEqual([
      [0, 0],
      [10, 0],
      [30, 0],
      [35, 0],
    ]);
    expect(run?.along).toEqual([0, 10, 30, 35]);
    expect(run).toMatchObject({ length: 35, box: [0, 0, 35, 0] });
  });

  it("follows the longest way, and lets a shorter one end where it meets that", () => {
    const aside = [
      [10, 5],
      [10, 0],
    ];
    expect(placesOf([aside, straight(10, 20), straight(0, 10)])).toEqual([
      [
        [0, 0],
        [10, 0],
        [20, 0],
      ],
      aside,
    ]);
  });

  it("does not join lines that run against each other", () => {
    expect(placesOf([straight(0, 10), straight(20, 10)])).toEqual([straight(0, 10), straight(20, 10)]);
  });

  it("goes round a circle once, and loses no line of it", () => {
    const corners = [
      [0, 0],
      [10, 0],
      [10, 10],
    ];
    const circle = corners.map((corner, at) => [corner, corners[(at + 1) % 3] ?? []]);
    const runs = flowRuns([...circle, straight(-5, 0)]);
    expect(runs.reduce((count, { places }) => count + places.length - 1, 0)).toBe(4);
  });

  it("takes thousands of pieces in a row", () => {
    const pieces = Array.from({ length: 20_000 }, (_, at) => straight(at, at + 1)).reverse();
    expect(flowRuns(pieces).map(({ length }) => length)).toEqual([20_000]);
  });
});

describe("flowArrowAt", () => {
  const [corner] = flowRuns([
    [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
  ]);

  it("points along the line, and lies across a corner", () => {
    if (!corner) throw new Error("no run");
    expect(flowArrowAt(corner, 4, 2)).toEqual({ x: 4, y: 0, angle: 0 });
    expect(flowArrowAt(corner, 15, 2)).toMatchObject({ x: 10, y: 5, angle: Math.PI / 2 });
    expect(flowArrowAt(corner, 10, 2)).toMatchObject({ x: 10, y: 0, angle: Math.PI / 4 });
  });
});

describe("flowArrowAtEnd", () => {
  const endOf = (x: number, y: number) => {
    const [run] = flowRuns([
      [
        [0, 0],
        [x, y],
      ],
    ]);
    if (!run) throw new Error("no run");
    const arrow = flowArrowAtEnd(run, { size: 10, gap: 12, label: 30 });
    return Math.round(Math.hypot(x - arrow.x, y - arrow.y));
  };

  it("stands near the end of a line that comes from the side or from below", () => {
    expect([endOf(100, 0), endOf(-100, 0), endOf(0, 100), endOf(100, -20)]).toEqual([12, 12, 12, 12]);
  });

  it("waits before the label of the point there when it comes from above", () => {
    expect(endOf(0, -100)).toBe(30);
    // Beside the label it has a longer way to go along a slope.
    expect(endOf(100, -100)).toBe(42);
  });

  it("stands near the beginning of a line that is shorter than that", () => {
    expect(endOf(0, -36)).toBe(24);
  });
});

describe("flowArrows", () => {
  const [run] = flowRuns([straight(0, 100)]);
  const across = (options: Partial<Parameters<typeof flowArrows>[1]>) =>
    run
      ? flowArrows(run, { spacing: 30, size: 4, box: everywhere, ...options }).map(({ x }) => Math.round(x))
      : [];

  it("stand as far from the beginning as from the end", () => {
    expect(across({})).toEqual([20, 50, 80]);
    expect(across({ spacing: 300 })).toEqual([50]);
  });

  it("are only those in the box", () => {
    expect(across({ box: [40, -5, 60, 5] })).toEqual([20, 50, 80]);
    expect(across({ box: [40, 5, 60, 10] })).toEqual([]);
    expect(across({ box: [140, -5, 160, 5] })).toEqual([]);
  });

  it("are none on a line that is too short", () => {
    expect(across({ size: 60 })).toEqual([]);
    expect(across({ least: 101 })).toEqual([]);
  });

  it("glide along the line, one coming in while another goes out", () => {
    expect(across({ shift: 0.5 })).toEqual([5, 35, 65, 95]);
    expect(across({ shift: 1 })).toEqual([20, 50, 80]);
    // One that is half on its line is half seen, and one that only touches it not at all.
    const [first] = run ? flowArrows(run, { spacing: 30, size: 4, shift: 13 / 30, box: everywhere }) : [];
    expect(first?.x).toBeCloseTo(3);
    expect(first?.strength).toBeCloseTo(0.5);
    expect(across({ shift: 0.4 })).toEqual([32, 62, 92]);
  });
});

describe("flowShift", () => {
  it("ends where the arrows stand without it", () => {
    expect([flowShift(-1), flowShift(0)]).toEqual([0, 0]);
    expect(flowShift(flowTime)).toBeCloseTo(2);
    expect(flowShift(Number.POSITIVE_INFINITY)).toBeCloseTo(2);
  });

  it("never goes back, and slows down at the end", () => {
    const steps = Array.from({ length: 51 }, (_, at) => flowShift((at * flowTime) / 50));
    const ways = steps.slice(1).map((shift, at) => shift - (steps[at] ?? 0));
    expect(Math.min(...ways)).toBeGreaterThanOrEqual(0);
    expect(ways.at(-1)).toBeLessThan((ways[0] ?? 0) / 10);
  });
});
