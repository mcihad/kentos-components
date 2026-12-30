import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MapLayer } from "../lib/map-shapes";
import { MapKey } from "./map-key";

const layer = (id: string, label: string, ...kinds: string[]): MapLayer => ({
  id,
  label,
  shapes: [],
  color: "green",
  kinds: kinds.map((kind) => ({ label: kind })),
});

describe("MapKey", () => {
  it("names the kinds of each shown layer under its name", () => {
    const trees = { ...layer("tree", "Ağaçlar", "Çam"), hidden: true };
    const html = renderToStaticMarkup(
      <MapKey layers={[layer("green", "Yeşil alan", "Çim", "Çiçek"), trees]} />,
    );
    expect(html.match(/<h3/g)).toHaveLength(1);
    expect(html.replaceAll(/<[^>]*>/g, " ").split(/\s{2,}/)).toEqual(["", "Yeşil alan", "Çim", "Çiçek", ""]);
  });

  it("does not say twice what the only kind of a layer says", () => {
    const html = renderToStaticMarkup(<MapKey layers={[layer("water", "Su", "Su")]} />);
    expect(html.match(/Su/g)).toHaveLength(1);
    expect(html).not.toContain("aria-labelledby");
  });

  it("is nothing without a kind", () => {
    expect(renderToStaticMarkup(<MapKey layers={[layer("park", "Parklar")]} />)).toBe("");
  });
});
