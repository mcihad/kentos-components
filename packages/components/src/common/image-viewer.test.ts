import { describe, expect, it } from "vitest";
import {
  clampView,
  containSize,
  isDoubleTap,
  pinchView,
  stepScale,
  swipeDecision,
  type ViewBounds,
  zoomAt,
} from "./image-viewer";

// A 400×800 stage showing a picture that fills it.
const tall: ViewBounds = {
  content: { width: 400, height: 800 },
  box: { width: 400, height: 800 },
  maxScale: 4,
};
// The same stage showing a wide picture (400×200 once fitted).
const wide: ViewBounds = {
  content: { width: 400, height: 200 },
  box: { width: 400, height: 800 },
  maxScale: 4,
};
const home = { scale: 1, x: 0, y: 0 };

describe("containSize", () => {
  it("fits a wide picture to the width and a tall one to the height", () => {
    expect(containSize({ width: 2000, height: 1000 }, { width: 400, height: 800 })).toEqual({
      width: 400,
      height: 200,
    });
    expect(containSize({ width: 1000, height: 2000 }, { width: 400, height: 800 })).toEqual({
      width: 400,
      height: 800,
    });
  });

  it("scales a small picture up to fill the stage", () => {
    expect(containSize({ width: 100, height: 100 }, { width: 300, height: 200 })).toEqual({
      width: 200,
      height: 200,
    });
  });

  it("is empty when either size is unknown", () => {
    expect(containSize({ width: 0, height: 0 }, { width: 300, height: 200 })).toEqual({
      width: 0,
      height: 0,
    });
    expect(containSize({ width: 100, height: 100 }, { width: 0, height: 0 })).toEqual({
      width: 0,
      height: 0,
    });
  });
});

describe("clampView", () => {
  it("limits the scale to 1…max", () => {
    expect(clampView({ scale: 9, x: 0, y: 0 }, tall).scale).toBe(4);
    expect(clampView({ scale: 0.4, x: 0, y: 0 }, tall).scale).toBe(1);
  });

  it("stops the pan at the picture's edge", () => {
    // At 2× a 400-wide picture is 800 wide in a 400 stage: 200px either way.
    expect(clampView({ scale: 2, x: 500, y: -999 }, tall)).toEqual({ scale: 2, x: 200, y: -400 });
    expect(clampView({ scale: 2, x: -500, y: 999 }, tall)).toEqual({ scale: 2, x: -200, y: 400 });
    expect(clampView({ scale: 2, x: 120, y: 30 }, tall)).toEqual({ scale: 2, x: 120, y: 30 });
  });

  it("does not pan an axis on which the picture still fits", () => {
    // The wide picture is 400 high at 2×, inside the 800 stage.
    expect(clampView({ scale: 2, x: 500, y: 300 }, wide)).toEqual({ scale: 2, x: 200, y: 0 });
  });

  it("centres an unzoomed picture", () => {
    expect(clampView({ scale: 1, x: 50, y: 50 }, tall)).toEqual(home);
  });
});

describe("zoomAt", () => {
  it("keeps the picture point under the focal point where it was", () => {
    const next = zoomAt(home, 2, { x: 100, y: 0 }, tall);
    expect(next.scale).toBe(2);
    // The point at +100 is still at +100 on screen: 100 × 2 + x.
    expect(100 * next.scale + next.x).toBe(100);
  });

  it("zooms about the centre by default focal point", () => {
    expect(zoomAt(home, 3, { x: 0, y: 0 }, tall)).toEqual({ scale: 3, x: 0, y: 0 });
  });

  it("clamps the result at the picture's edge", () => {
    // Zooming on the far edge would pan past it; the edge wins.
    expect(zoomAt(home, 2, { x: 400, y: 0 }, tall)).toEqual({ scale: 2, x: -200, y: 0 });
  });

  it("returns to the centre at 1×", () => {
    expect(zoomAt({ scale: 3, x: 120, y: -60 }, 1, { x: 40, y: 40 }, tall)).toEqual(home);
  });

  it("never passes the largest zoom", () => {
    expect(zoomAt(home, 99, { x: 0, y: 0 }, tall).scale).toBe(4);
  });
});

describe("stepScale", () => {
  it("steps by half again and stops at the maximum", () => {
    expect(stepScale(1, 1, 4)).toBe(1.5);
    expect(stepScale(2.5, 1, 4)).toBe(3.75);
    expect(stepScale(3.5, 1, 4)).toBe(4);
    expect(stepScale(4, 1, 4)).toBe(4);
  });

  it("steps back down and snaps to 1", () => {
    expect(stepScale(4, -1, 4)).toBeCloseTo(2.667, 2);
    expect(stepScale(1.5, -1, 4)).toBe(1);
    expect(stepScale(1, -1, 4)).toBe(1);
  });
});

describe("pinchView", () => {
  const start = { view: home, distance: 100, midpoint: { x: 0, y: 0 } };

  it("scales with the distance between the fingers", () => {
    expect(pinchView(start, { distance: 200, midpoint: { x: 0, y: 0 } }, tall)).toEqual({
      scale: 2,
      x: 0,
      y: 0,
    });
    expect(pinchView(start, { distance: 50, midpoint: { x: 0, y: 0 } }, tall)).toEqual(home);
    expect(pinchView(start, { distance: 900, midpoint: { x: 0, y: 0 } }, tall).scale).toBe(4);
  });

  it("pans with the midpoint when zoomed", () => {
    const zoomed = { view: { scale: 2, x: 0, y: 0 }, distance: 100, midpoint: { x: 0, y: 0 } };
    expect(pinchView(zoomed, { distance: 100, midpoint: { x: 50, y: -20 } }, tall)).toEqual({
      scale: 2,
      x: 50,
      y: -20,
    });
  });

  it("keeps the point between the fingers in place while spreading", () => {
    const next = pinchView(
      { view: home, distance: 100, midpoint: { x: 60, y: 0 } },
      { distance: 200, midpoint: { x: 60, y: 0 } },
      tall,
    );
    expect(60 * next.scale + next.x).toBe(60);
  });

  it("holds the view when the fingers started on one point", () => {
    expect(pinchView({ ...start, distance: 0 }, { distance: 80, midpoint: { x: 0, y: 0 } }, tall)).toEqual(
      home,
    );
  });
});

describe("swipeDecision", () => {
  const both = { previous: true, next: true };
  const drag = (dx: number, dy: number, elapsed: number) => ({ dx, dy, elapsed, width: 360 });

  it("changes picture after a long sideways drag", () => {
    expect(swipeDecision(drag(-120, 10, 400), both)).toBe("next");
    expect(swipeDecision(drag(120, -10, 400), both)).toBe("previous");
  });

  it("changes picture after a short quick flick", () => {
    expect(swipeDecision(drag(-30, 0, 40), both)).toBe("next");
  });

  it("ignores short slow drags and tiny jitters", () => {
    expect(swipeDecision(drag(-30, 0, 400), both)).toBeNull();
    expect(swipeDecision(drag(-10, 0, 5), both)).toBeNull();
  });

  it("ignores mostly vertical drags", () => {
    expect(swipeDecision(drag(-100, 150, 300), both)).toBeNull();
    expect(swipeDecision(drag(-100, 100, 300), both)).toBeNull();
  });

  it("does not go past the first or last picture", () => {
    expect(swipeDecision(drag(120, 0, 300), { previous: false, next: true })).toBeNull();
    expect(swipeDecision(drag(-120, 0, 300), { previous: true, next: false })).toBeNull();
  });
});

describe("isDoubleTap", () => {
  const tap = { x: 100, y: 100, time: 1000 };

  it("needs an earlier tap", () => {
    expect(isDoubleTap(null, tap)).toBe(false);
  });

  it("accepts two quick taps in one place", () => {
    expect(isDoubleTap(tap, { x: 108, y: 96, time: 1200 })).toBe(true);
  });

  it("rejects slow or distant second taps", () => {
    expect(isDoubleTap(tap, { x: 100, y: 100, time: 1400 })).toBe(false);
    expect(isDoubleTap(tap, { x: 220, y: 100, time: 1100 })).toBe(false);
    expect(isDoubleTap(tap, { x: 100, y: 100, time: 900 })).toBe(false);
  });

  it("takes custom limits", () => {
    expect(isDoubleTap(tap, { x: 100, y: 100, time: 1400 }, { interval: 500 })).toBe(true);
  });
});
