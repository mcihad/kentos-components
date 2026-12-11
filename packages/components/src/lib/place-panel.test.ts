import { describe, expect, it } from "vitest";
import { placePanel } from "./place-panel";

const phone = { width: 360, height: 800 };
const button = (left: number, top: number) => ({ left, right: left + 100, top, bottom: top + 40 });

describe("placePanel", () => {
  it("opens below, from the anchor's left edge", () => {
    expect(placePanel(button(16, 100), { width: 280, height: 200 }, phone)).toEqual({
      side: "bottom",
      align: "start",
      left: 0,
      room: 642,
    });
  });

  it("opens above when there is no room below", () => {
    expect(placePanel(button(16, 700), { width: 280, height: 200 }, phone).side).toBe("top");
    expect(placePanel(button(16, 700), { width: 280, height: 30 }, phone).side).toBe("bottom");
  });

  it("takes the side with more room when it fits on neither", () => {
    expect(placePanel(button(16, 300), { width: 280, height: 2000 }, phone)).toMatchObject({
      side: "bottom",
      room: 442,
    });
    expect(placePanel(button(16, 600), { width: 280, height: 2000 }, phone)).toMatchObject({
      side: "top",
      room: 582,
    });
  });

  it("stays inside the sides of the window", () => {
    const panel = { width: 240, height: 200 };
    expect(placePanel(button(200, 100), panel, phone)).toMatchObject({ align: "end", left: -140 });
    // Neither edge fits: moved in from the right.
    expect(placePanel(button(120, 100), panel, phone)).toMatchObject({ align: "shift", left: -12 });
    expect(placePanel(button(200, 100), { width: 400, height: 200 }, phone)).toMatchObject({ left: -188 });
  });
});
