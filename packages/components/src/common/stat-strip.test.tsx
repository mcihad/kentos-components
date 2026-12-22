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
    expect(grid(3)).toContain("@max-md/stats:[&>:last-child]:col-span-2");
    expect(grid(3)).toContain("@md/stats:grid-cols-3");
  });

  it("keeps four two by two until all four fit, never three and one", () => {
    expect(grid(4)).toContain("@2xl/stats:grid-cols-4");
    expect(grid(4)).not.toContain("grid-cols-3");
  });

  it("gives one and two cards the whole width", () => {
    expect(grid(1)).toContain("grid-cols-1");
    expect(grid(2)).toContain("grid-cols-2");
    expect(grid(2)).not.toMatch(/\/stats:grid-cols/);
  });

  it("colours a change by its tone, not its direction, and names what it is compared with", () => {
    const html = renderToStaticMarkup(
      <StatStrip
        stats={[
          {
            label: "Geciken",
            value: 4,
            trend: { direction: "down", text: "2", tone: "good", label: "geçen haftaya göre" },
          },
        ]}
      />,
    );
    expect(html).toContain("text-status-success-fg");
    expect(html).toContain("lucide-arrow-down-right");
    expect(html).toContain("geçen haftaya göre");
    // The arrow is hidden from screen readers, so the direction is said in words.
    expect(html).toContain('<span class="sr-only">Azalış: </span>');
  });

  it("puts a chart at the foot of its card", () => {
    const html = renderToStaticMarkup(
      <StatStrip stats={[{ label: "İş", value: 4, chart: <svg aria-label="Eğilim" /> }]} />,
    );
    expect(html).toContain('data-slot="stat-chart"');
  });
});
