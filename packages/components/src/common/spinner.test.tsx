import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { english } from "../lib/english";
import { KitWords } from "../lib/words";
import { Spinner } from "./spinner";

describe("Spinner", () => {
  it("says what is awaited, in general or in its own words", () => {
    expect(renderToStaticMarkup(<Spinner />)).toMatch(/role="status"[^>]*aria-label="Yükleniyor"/);
    expect(renderToStaticMarkup(<Spinner label="Harita yükleniyor" />)).toContain(
      'aria-label="Harita yükleniyor"',
    );
  });

  it("stays silent without a label: the text beside it says the same", () => {
    const inEnglish = (
      <KitWords value={english}>
        <Spinner label={null} />
      </KitWords>
    );
    for (const spinner of [<Spinner key="tr" label={null} />, <Spinner key="empty" label="" />, inEnglish]) {
      const html = renderToStaticMarkup(spinner);
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toMatch(/role=|aria-label/);
    }
  });
});
