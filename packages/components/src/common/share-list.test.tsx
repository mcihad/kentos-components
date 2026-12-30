import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShareList, type SharePart, ShareStrip } from "./share-list";

const parts: SharePart[] = [
  { id: "lawn", label: "Çim", value: 750, valueText: "750 m²", note: "3", color: "green", pattern: "grass" },
  { id: "empty", label: "Su", value: 0, color: "blue" },
  { id: "rest", label: "Çizilmemiş alan", value: 250, unknown: true },
];

describe("ShareStrip", () => {
  it("says every part with its share, and leaves out what there is none of", () => {
    const html = renderToStaticMarkup(<ShareStrip label="Zemini" parts={parts} />);
    expect(html).toContain('aria-label="Zemini: Çim %75, Çizilmemiş alan %25"');
    expect(html.match(/data-slot="share-part"/g)).toHaveLength(2);
  });

  it("fills a part whatever its id is", () => {
    const [lawn] = parts;
    const html = renderToStaticMarkup(
      <ShareStrip label="Zemini" parts={lawn ? [{ ...lawn, id: "Çim (yeni) alanı" }] : []} />,
    );
    const pattern = /<pattern id="([^"]+)"/.exec(html)?.[1];
    expect(pattern).toMatch(/^[^\s()]+$/);
    expect(html).toContain(`fill="url(#${pattern})"`);
  });

  it("shows nothing of nothing", () => {
    expect(renderToStaticMarkup(<ShareStrip label="Zemini" parts={[]} />)).toBe("");
  });
});

describe("ShareList", () => {
  it("gives the shares of the whole, which may be larger than the sum of the parts", () => {
    const html = renderToStaticMarkup(
      <ShareList title="Zemin" parts={parts} total={2000} noteTitle="Adet" valueTitle="Alan" />,
    );
    expect(html).toContain("%37,5");
    expect(html).toContain("750 m²");
    // The bars grow with the largest part, whatever the whole is.
    expect(html).toContain("width:100%");
    expect(html).toContain("width:0%");
  });

  it("has no column for shares without a whole, and none for notes without a title", () => {
    const html = renderToStaticMarkup(<ShareList title="Zemin" parts={parts} />);
    expect(html).not.toContain("%37,5");
    expect(html).not.toContain(">3<");
    expect(html).toContain(">250<");
  });

  it("names the column of the values also where nobody sees a name", () => {
    const html = renderToStaticMarkup(<ShareList title="Ağaçlar" parts={parts} />);
    expect(html).toContain('<span class="sr-only">Ağaçlar</span>');
  });

  it("gives a long value the room that it needs", () => {
    const long = parts.map((part) => ({ ...part, valueText: "12.250.000 m²" }));
    expect(renderToStaticMarkup(<ShareList title="Zemin" parts={long} />)).toContain("calc(13ch + 0.75rem)");
  });
});
