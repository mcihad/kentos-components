import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RadioCard, RadioCardGroup } from "./choice-card";

const cards = (picture?: boolean) =>
  renderToStaticMarkup(
    <RadioCardGroup value="start" columns={3} aria-label="Etiketlerin yeri">
      <RadioCard value="top" title="Üstte" picture={picture ? <i>resim</i> : undefined} />
      <RadioCard value="start" title="Solda" picture={picture ? <i>resim</i> : undefined} />
    </RadioCardGroup>,
  );

describe("RadioCard with a picture", () => {
  it("shows the picture above its title, for the eyes only, and stays a radio button with a name", () => {
    const markup = cards(true);
    expect(markup.match(/<label[^>]*data-slot="radio-card" data-picture=""/g)).toHaveLength(2);
    expect(markup).toContain('<span aria-hidden="true" data-slot="radio-card-picture"');
    expect(markup.indexOf("resim")).toBeLessThan(markup.indexOf("Üstte"));
    const radios = markup.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];
    expect(radios).toHaveLength(2);
    for (const radio of radios) {
      const name = /aria-labelledby="([^"]*)"/.exec(radio)?.[1];
      expect(markup).toContain(`id="${name}"`);
      // It lies unseen over the card, so the card takes the click and the focus shows around it.
      expect(radio).toContain("opacity-0");
    }
    expect(radios[1]).toContain('aria-checked="true"');
  });

  it("keeps the dot of a card without one", () => {
    const markup = cards();
    expect(markup).not.toContain("data-picture=");
    expect(markup).not.toContain("opacity-0");
  });
});
