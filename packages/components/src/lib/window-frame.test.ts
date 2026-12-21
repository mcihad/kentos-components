import { describe, expect, it } from "vitest";
import { fitFrame, moveFrame, resizeFrame, type WindowEdge, type WindowLimits } from "./window-frame";

const limits: WindowLimits = { area: { width: 1000, height: 800 }, minWidth: 300, minHeight: 200, margin: 8 };
const frame = { x: 200, y: 100, width: 400, height: 300 };

describe("moveFrame", () => {
  it("follows the pointer and keeps the size", () => {
    expect(moveFrame(frame, 30, -40, limits)).toEqual({ x: 230, y: 60, width: 400, height: 300 });
  });

  it("stops at every edge of the screen, so the header never leaves it", () => {
    expect(moveFrame(frame, -5000, -5000, limits)).toMatchObject({ x: 8, y: 8 });
    expect(moveFrame(frame, 5000, 5000, limits)).toMatchObject({ x: 1000 - 8 - 400, y: 800 - 8 - 300 });
  });

  it("keeps a window larger than the screen at its start", () => {
    expect(moveFrame({ ...frame, width: 1200 }, 50, 0, limits).x).toBe(8);
  });
});

describe("resizeFrame", () => {
  it("moves the dragged side and leaves the opposite one", () => {
    expect(resizeFrame(frame, "e", 50, 99, limits)).toEqual({ ...frame, width: 450 });
    expect(resizeFrame(frame, "s", 99, 50, limits)).toEqual({ ...frame, height: 350 });
    expect(resizeFrame(frame, "w", -50, 99, limits)).toEqual({ ...frame, x: 150, width: 450 });
    expect(resizeFrame(frame, "n", 99, -50, limits)).toEqual({ ...frame, y: 50, height: 350 });
    expect(resizeFrame(frame, "se", 10, 20, limits)).toEqual({ ...frame, width: 410, height: 320 });
    expect(resizeFrame(frame, "nw", -10, -20, limits)).toEqual({ x: 190, y: 80, width: 410, height: 320 });
  });

  it("stops at the smallest size without pushing the window away", () => {
    expect(resizeFrame(frame, "w", 5000, 0, limits)).toEqual({ ...frame, x: 300, width: 300 });
    expect(resizeFrame(frame, "n", 0, 5000, limits)).toEqual({ ...frame, y: 200, height: 200 });
    expect(resizeFrame(frame, "se", -5000, -5000, limits)).toEqual({ ...frame, width: 300, height: 200 });
  });

  it("never passes the edges of the screen", () => {
    const edges: WindowEdge[] = ["n", "e", "s", "w", "ne", "nw", "se", "sw"];
    for (const edge of edges) {
      for (const [dx, dy] of [
        [5000, 5000],
        [-5000, -5000],
        [5000, -5000],
        [-5000, 5000],
      ] as const) {
        const next = resizeFrame(frame, edge, dx, dy, limits);
        expect(next.x).toBeGreaterThanOrEqual(8);
        expect(next.y).toBeGreaterThanOrEqual(8);
        expect(next.x + next.width).toBeLessThanOrEqual(992);
        expect(next.y + next.height).toBeLessThanOrEqual(792);
        expect(next.width).toBeGreaterThanOrEqual(300);
        expect(next.height).toBeGreaterThanOrEqual(200);
      }
    }
  });
});

describe("fitFrame", () => {
  it("leaves a window that fits", () => {
    expect(fitFrame(frame, limits)).toEqual(frame);
  });

  it("brings a window back when the screen shrinks, and shrinks it only when it must", () => {
    const small = { ...limits, area: { width: 500, height: 350 } };
    expect(fitFrame(frame, small)).toEqual({ x: 92, y: 42, width: 400, height: 300 });
    const tiny = { ...limits, area: { width: 280, height: 160 } };
    expect(fitFrame(frame, tiny)).toEqual({ x: 8, y: 8, width: 264, height: 144 });
  });
});
