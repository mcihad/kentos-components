import { describe, expect, it } from "vitest";
import { placeTourCard } from "./tour";

const card = { width: 320, height: 160 };
const screen = { width: 1280, height: 800 };

describe("placeTourCard", () => {
  it("stands under the middle of its target", () => {
    expect(placeTourCard({ left: 400, top: 100, width: 200, height: 40 }, card, screen)).toEqual({
      left: 340,
      top: 154,
    });
  });

  it("goes to the wanted side, or to one with room", () => {
    const target = { left: 600, top: 700, width: 100, height: 40 };
    expect(placeTourCard(target, card, screen).top).toBe(526);
    expect(placeTourCard({ ...target, top: 300 }, card, screen, { side: "right" })).toEqual({
      left: 714,
      top: 240,
    });
  });

  it("never leaves the screen", () => {
    expect(placeTourCard({ left: 0, top: 10, width: 30, height: 30 }, card, screen).left).toBe(12);
    expect(placeTourCard({ left: 0, top: 0, width: 1280, height: 800 }, card, screen)).toEqual({
      left: 480,
      top: 628,
    });
  });

  it("stands in the middle without a target", () => {
    expect(placeTourCard(null, card, screen)).toEqual({ left: 480, top: 320 });
  });
});
