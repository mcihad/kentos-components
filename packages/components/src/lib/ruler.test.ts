import { describe, expect, it } from "vitest";
import { rulerStep, rulerTicks } from "./ruler";

describe("rulerStep", () => {
  it("leaves room for the numbers at every zoom", () => {
    const perMillimetre = 96 / 25.4;
    expect(rulerStep(perMillimetre)).toBe(20);
    expect(rulerStep(perMillimetre * 2)).toBe(10);
    expect(rulerStep(perMillimetre / 4)).toBe(50);
    expect(rulerStep(96)).toBe(0.5);
    expect(rulerStep(0)).toBe(5000);
  });
});

describe("rulerTicks", () => {
  it("numbers every step from zero and draws the rest shorter", () => {
    const ticks = rulerTicks(100, 5);
    expect(ticks.filter((tick) => tick.label !== null).map((tick) => [tick.at, tick.label])).toEqual([
      [0, "0"],
      [50, "10"],
      [100, "20"],
    ]);
    expect(ticks.filter((tick) => tick.size === "middle").map((tick) => tick.at)).toEqual([25, 75]);
    expect(ticks).toHaveLength(21);
  });

  it("writes a part of a unit with a comma", () => {
    expect(rulerTicks(96, 96).find((tick) => tick.at === 48)?.label).toBe("0,5");
  });

  it("does not crowd its lines", () => {
    for (const scale of [0.4, 1, 2.3, 5, 11, 40, 300]) {
      const ticks = rulerTicks(600, scale);
      for (let i = 1; i < ticks.length; i++)
        expect((ticks[i]?.at ?? 0) - (ticks[i - 1]?.at ?? 0)).toBeGreaterThanOrEqual(3.99);
    }
  });
});
