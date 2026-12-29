import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Fab, hiddenAfterScroll, needsFabRoom } from "./fab";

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

  it("hides at the end, where it would cover the last row, and comes back with the first move up", () => {
    expect(hiddenAfterScroll(1900, 2000, 2000)).toBe(true);
    // Phones scroll in fractions, and the last small move onto the end counts too.
    expect(hiddenAfterScroll(1995, 1997.5, 2000)).toBe(true);
    expect(hiddenAfterScroll(2000, 1990, 2000)).toBe(false);
    // Also on a page that scrolls less than the first 48px.
    expect(hiddenAfterScroll(0, 30, 30)).toBe(true);
    expect(hiddenAfterScroll(30, 20, 30)).toBe(false);
  });

  it("a page that does not scroll, or hardly, keeps the button", () => {
    expect(hiddenAfterScroll(0, 0, 0)).toBeNull();
    expect(hiddenAfterScroll(0, 8, 8)).toBe(false);
  });
});

describe("needsFabRoom", () => {
  it("only where the button covers the last row and the page scrolls too little to hide it", () => {
    // A long list ends with its last row, and the button is hidden there.
    expect(needsFabRoom(1200, 780)).toBe(false);
    expect(needsFabRoom(768, 780)).toBe(false);
    // The last row stands under the button, and nothing scrolls it away.
    expect(needsFabRoom(760, 780)).toBe(true);
    expect(needsFabRoom(700, 780)).toBe(true);
    // A short list leaves the button free.
    expect(needsFabRoom(692, 780)).toBe(false);
    expect(needsFabRoom(200, 780)).toBe(false);
  });
});
