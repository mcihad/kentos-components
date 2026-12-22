import { describe, expect, it } from "vitest";
import { overflows } from "./use-scrolls";

const box = (scrollWidth: number, clientWidth: number, scrollHeight: number, clientHeight: number) => ({
  scrollWidth,
  clientWidth,
  scrollHeight,
  clientHeight,
});

describe("overflows", () => {
  it("is false when the content fits", () => {
    expect(overflows(box(300, 300, 200, 200))).toBe(false);
  });
  it("allows a pixel of rounding", () => {
    expect(overflows(box(301, 300, 201, 200))).toBe(false);
  });
  it("is true when either axis overflows", () => {
    expect(overflows(box(640, 300, 200, 200))).toBe(true);
    expect(overflows(box(300, 300, 900, 200))).toBe(true);
  });
  it("can look at the width alone", () => {
    expect(overflows(box(300, 300, 900, 200), "x")).toBe(false);
    expect(overflows(box(640, 300, 200, 200), "x")).toBe(true);
  });
});
