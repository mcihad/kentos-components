import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LineStop, LineStops } from "./line-stops";

const stops = (direction?: "known" | "assumed") =>
  renderToStaticMarkup(
    <LineStops aria-label="Hattın bacaları" color="amber" direction={direction}>
      <LineStop title="KB3" value="1.283,41" next="20,1 m" full />
      <LineStop title="KB4" note="yol ortasında" next="3 baca, 140 m" broken />
      <LineStop title="KB9" />
    </LineStops>,
  );

describe("LineStops", () => {
  it("is a list in the colour of its line", () => {
    const html = stops();
    expect(html).toMatch(/^<ol [^>]*style="--line:var\(--tag-amber\)"[^>]*aria-label="Hattın bacaları"/);
    expect(html.match(/<li /g)).toHaveLength(3);
    expect(renderToStaticMarkup(<LineStops />)).toContain("--line:var(--primary)");
  });

  it("says whether the way is known, and draws an arrow before each next stop only then", () => {
    expect(stops()).not.toContain('data-direction="');
    expect(stops("known")).toContain('data-direction="known"');
    // The last one leads nowhere.
    expect(stops("assumed").match(/<svg /g)).toHaveLength(2);
  });

  it("writes only what a stop has", () => {
    const last = stops().split("<li ").at(-1) ?? "";
    expect(last).toContain("KB9");
    expect(last).not.toContain('tabular"></span>');
    expect(last).not.toContain("<svg ");
  });

  it("breaks the line where stops are left out", () => {
    const [, first = "", second = ""] = stops().split("<li ");
    expect(first).not.toContain("border-dashed");
    expect(second).toContain("border-dashed");
  });
});
