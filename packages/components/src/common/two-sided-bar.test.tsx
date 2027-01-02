import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TwoSidedBar } from "./two-sided-bar";

const draw = (start: number, end: number, max = 100) =>
  renderToStaticMarkup(<TwoSidedBar start={start} end={end} max={max} />);

describe("TwoSidedBar", () => {
  it("fills each side from the stem outwards by its part of the largest amount", () => {
    const html = draw(25, 100);
    // The left bar slides to the right, towards the stem, and the right one to the left.
    expect(html).toContain("translate3d(calc(1 * min(75%, 100% - 2px)), 0, 0)");
    expect(html).toContain("translate3d(calc(-1 * min(0%, 100% - 2px)), 0, 0)");
  });

  it("shows a small amount as a thin line and nothing as nothing", () => {
    const html = draw(0.001, 0);
    expect(html).toContain("min(100%, 100% - 2px)");
    expect(html).toContain("calc(-1 * 100%)");
  });

  it("never grows beyond its side, and stays empty without a largest amount", () => {
    expect(draw(300, 0)).toContain("calc(1 * min(0%, 100% - 2px))");
    expect(draw(5, 0, 0)).toContain("calc(1 * min(100%, 100% - 2px))");
  });

  it("is for the eyes alone unless it says what it shows", () => {
    expect(draw(1, 1)).toContain('aria-hidden="true"');
    const said = renderToStaticMarkup(<TwoSidedBar start={1} end={2} max={2} label="Borç 1, alacak 2" />);
    expect(said).toContain('role="img" aria-label="Borç 1, alacak 2"');
  });
});
