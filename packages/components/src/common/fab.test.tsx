import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Fab, hiddenAfterScroll } from "./fab";

describe("Fab", () => {
  it("switches off a link too, which knows no `disabled`", () => {
    const link = (disabled?: boolean) =>
      renderToStaticMarkup(
        <Fab label="Proje oluştur" asChild disabled={disabled}>
          <a href="/yeni">1</a>
        </Fab>,
      ).match(/<a [^>]*>/)?.[0] ?? "";
    expect(link(true)).toMatch(/aria-disabled="true"/);
    expect(link(true)).toContain('tabindex="-1"');
    expect(link(true)).toMatch(/class="[^"]* pointer-events-none/);
    expect(link(true)).not.toContain('disabled=""');
    for (const on of [link(), link(false)]) expect(on).not.toMatch(/disabled="|tabindex/);
    expect(renderToStaticMarkup(<Fab label="Proje oluştur" disabled />)).toContain('disabled=""');
  });
});

describe("hiddenAfterScroll", () => {
  it("hides going down past the first 48px and shows going up", () => {
    expect(hiddenAfterScroll(100, 160, 2000)).toBe(true);
    expect(hiddenAfterScroll(160, 100, 2000)).toBe(false);
    // Near the top the button stays, whichever way the page moves.
    expect(hiddenAfterScroll(0, 40, 2000)).toBe(false);
  });

  it("does not decide on a move of a few pixels", () => {
    expect(hiddenAfterScroll(100, 104, 2000)).toBeNull();
    expect(hiddenAfterScroll(100, 96, 2000)).toBeNull();
  });

  it("with showAtEnd shows at the end of the scroll, even going down", () => {
    expect(hiddenAfterScroll(1900, 2000, 2000, true)).toBe(false);
    // Phones scroll in fractions: a hair short of the end is the end.
    expect(hiddenAfterScroll(1900, 1997.5, 2000, true)).toBe(false);
    // The last small move onto the end still counts.
    expect(hiddenAfterScroll(1998, 2000, 2000, true)).toBe(false);
    // Short of the end it hides as before.
    expect(hiddenAfterScroll(1800, 1900, 2000, true)).toBe(true);
  });

  it("without showAtEnd stays hidden at the end", () => {
    expect(hiddenAfterScroll(1900, 2000, 2000)).toBe(true);
  });

  it("a page that does not scroll keeps the button", () => {
    expect(hiddenAfterScroll(0, 0, 0, true)).toBe(false);
  });
});
