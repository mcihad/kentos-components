import { type ComponentProps, type ReactNode, StrictMode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { english } from "../lib/english";
import { KitWords } from "../lib/words";
import { TextDiff } from "./text-diff";

// How it folds and compares: lib/text-diff.test.ts; what its buttons do in a browser: apps/showcase/e2e/text-diff.spec.ts.

const draw = (props: Partial<ComponentProps<typeof TextDiff>>, around = (node: ReactNode) => node) =>
  renderToStaticMarkup(
    <StrictMode>
      {around(<TextDiff before={"a\nb\nc"} after={"a\nB\nc\nd"} columns={1} {...props} />)}
    </StrictMode>,
  );
/** What a screen reader says, piece by piece: without what is hidden from it. */
const said = (html: string) =>
  html
    .replace(/<(span|div|svg)[^>]*aria-hidden="true"[^>]*>(?:(?!<\/?\1).)*<\/\1>/gs, "")
    .replace(/<[^>]+>/g, "|")
    .split("|")
    .filter((text) => text.trim());

describe("TextDiff", () => {
  it("says of each changed line what happened to it, and sums up", () => {
    expect(said(draw({}))).toEqual([
      ...["Önce", "Sonra", "2 satır eklendi, 1 satır silindi"],
      ...["a", "Silindi, satır 2:", "b", "Eklendi, satır 2:", "B", "c", "Eklendi, satır 4:", "d"],
    ]);
  });

  it("has a sign for every colour", () => {
    const html = draw({});
    expect(html.match(/>−</g)).toHaveLength(2);
    expect(html.match(/>\+</g)).toHaveLength(3);
  });

  it("sums up only what there is", () => {
    expect(draw({ after: "a\nc" })).toContain(">1 satır silindi<");
    expect(draw({ before: "" })).toContain(">4 satır eklendi<");
  });

  it("puts both texts side by side, and lets a line that stayed be read once", () => {
    const html = draw({ columns: 2 });
    expect(html.match(/data-side="before"/g)).toHaveLength(4);
    expect(html.match(/<div data-side="after" aria-hidden="true"/g)).toHaveLength(2);
    // The added line at the end has nothing opposite.
    expect(html).toMatch(/data-side="before" class="flex bg-\(--surface-muted\)\/50"><\/div>/);
  });

  it("folds long equal parts under their number, unless told not to", () => {
    const lines = Array.from({ length: 50 }, (_, i) => `satır ${i}`);
    const texts = { before: lines.join("\n"), after: [...lines, "son"].join("\n") };
    expect(draw(texts)).toMatch(/<button[^>]*data-slot="text-diff-fold"[^>]*>.*47 satır daha<\/button>/s);
    expect(draw({ ...texts, context: 1 })).toContain("49 satır daha");
    expect(draw({ ...texts, context: Number.POSITIVE_INFINITY })).not.toContain("satır daha");
  });

  it("draws a thousand rows at first", () => {
    const html = draw({
      before: "",
      after: Array.from({ length: 2500 }, (_, i) => `satır ${i}`).join("\n"),
    });
    expect(html.match(/data-slot="text-diff-row"/g)).toHaveLength(1000);
    expect(html).toContain("1.500 satır daha");
  });

  it("says that the texts are the same, or that only the ends of their lines differ", () => {
    const same = draw({ after: "a\nb\nc" });
    expect(said(same)).toEqual(["Önce", "Sonra", "İki metin aynı."]);
    expect(said(draw({ after: "a\r\nb\r\nc" })).at(-1)).toBe(
      "Satırlar aynı. Satır sonları farklı: önce LF, sonra CRLF.",
    );
    expect(draw({ after: "a\r\nb\r\nx" })).toContain("Satır sonları farklı: önce LF, sonra CRLF.");
  });

  it("colours the letters of a language, from what the lines above began", () => {
    const html = draw({ before: "/*\na", after: "/*\nb", language: "js" });
    expect(html).toContain('<span class="text-(--code-comment) italic">a</span>');
    expect(html).toContain('<span class="text-(--code-comment) italic">b</span>');
  });

  it("speaks English in an English application", () => {
    const html = draw({}, (node) => <KitWords value={english}>{node}</KitWords>);
    expect(said(html).slice(0, 5)).toEqual([
      "Before",
      "After",
      "2 added, 1 removed",
      "a",
      "Removed, line 2:",
    ]);
  });
});
