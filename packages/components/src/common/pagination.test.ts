import { describe, expect, it } from "vitest";
import { pageSizeChoices, pageWindow } from "./pagination";

describe("pageWindow", () => {
  it("lists every page when there are few", () => {
    expect(pageWindow(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("keeps the ends and the current page's neighbours", () => {
    expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
  });

  it("does not leave a gap of one page", () => {
    expect(pageWindow(3, 20)).toEqual([1, 2, 3, 4, "gap", 20]);
  });
});

describe("pageSizeChoices", () => {
  it("adds the current size in its order when it is no choice", () => {
    expect(pageSizeChoices([25, 50, 100], 50)).toEqual([25, 50, 100]);
    expect(pageSizeChoices([25, 50, 100], 10)).toEqual([10, 25, 50, 100]);
    expect(pageSizeChoices([25, 50, 100], 75)).toEqual([25, 50, 75, 100]);
  });
});
