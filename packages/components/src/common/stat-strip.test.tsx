import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatStrip } from "./stat-strip";

const stats = (n: number) => Array.from({ length: n }, (_, i) => ({ label: `Sayı ${i + 1}`, value: i }));
// The class attribute as the browser reads it: the markup escapes the selector's & and >.
const grid = (n: number) =>
  (/<dl class="([^"]*)"/.exec(renderToStaticMarkup(<StatStrip stats={stats(n)} />))?.[1] ?? "")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

describe("StatStrip", () => {
  it("lets an odd last card take the phone row, so three leave no hole", () => {
    expect(grid(3)).toContain("max-sm:[&>:last-child]:col-span-2");
    expect(grid(3)).toContain("sm:grid-cols-3");
  });

  it("keeps four two by two until all four fit, never three and one", () => {
    expect(grid(4)).toContain("lg:grid-cols-4");
    expect(grid(4)).not.toContain("sm:grid-cols-3");
  });

  it("gives one and two cards the whole width", () => {
    expect(grid(1)).toContain("grid-cols-1");
    expect(grid(2)).toContain("grid-cols-2");
    expect(grid(2)).not.toMatch(/(sm|lg|xl):grid-cols/);
  });
});
