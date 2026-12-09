import { describe, expect, it } from "vitest";
import { isAtBottom } from "./use-stick-to-bottom";

describe("isAtBottom", () => {
  it("is true at the end and within the threshold", () => {
    expect(isAtBottom({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 })).toBe(true);
    expect(isAtBottom({ scrollTop: 560, scrollHeight: 1000, clientHeight: 400 })).toBe(true);
  });

  it("is false when scrolled up past the threshold", () => {
    expect(isAtBottom({ scrollTop: 500, scrollHeight: 1000, clientHeight: 400 })).toBe(false);
    expect(isAtBottom({ scrollTop: 590, scrollHeight: 1000, clientHeight: 400 }, 0)).toBe(false);
  });

  it("is true when the content does not scroll", () => {
    expect(isAtBottom({ scrollTop: 0, scrollHeight: 300, clientHeight: 400 })).toBe(true);
  });
});
