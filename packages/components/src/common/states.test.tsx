import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { SuccessState } from "./states";

const render = (props: Partial<Parameters<typeof SuccessState>[0]> = {}) =>
  renderToStaticMarkup(
    <TooltipProvider>
      <SuccessState title="Başvurunuz alındı" {...props} />
    </TooltipProvider>,
  );

describe("SuccessState", () => {
  it("is announced as a status and says what happened", () => {
    const html = render({ children: "Sonucu e-postayla bildireceğiz." });
    expect(html).toContain('role="status"');
    expect(html).toContain("Başvurunuz alındı");
    expect(html).toContain("Sonucu e-postayla bildireceğiz.");
    expect(html).toContain("text-status-success-fg");
  });

  it("shows the reference in monospace with a copy button", () => {
    const html = render({ reference: { label: "Takip no", value: "2026-000123" } });
    expect(html).toContain("Takip no");
    expect(html).toMatch(/<code[^>]*font-mono[^>]*>2026-000123<\/code>/);
    expect(html).toContain("tabular");
    expect(html).toContain('aria-label="Kopyala"');
  });

  it("names the copy button as the application says", () => {
    const html = render({
      reference: { label: "Takip no", value: "1" },
      copyLabel: "Takip numarasını kopyala",
    });
    expect(html).toContain('aria-label="Takip numarasını kopyala"');
  });

  it("leaves out the reference and actions when not given", () => {
    const html = render();
    expect(html).not.toContain("success-state-reference");
    expect(html).not.toContain("success-state-actions");
  });

  it("makes the title focusable by script only when it takes the focus", () => {
    const titleTag = (html: string) => html.match(/<p[^>]*>Başvurunuz alındı<\/p>/)?.[0] ?? "";
    // Off by default: a static state keeps the tab order and steals no focus.
    expect(titleTag(render())).not.toContain("tabindex");
    // On: -1, so focus() works and Tab does not stop on a non-control.
    expect(titleTag(render({ autoFocus: true }))).toContain('tabindex="-1"');
    // The prop is the state's own: it is not passed to the root element.
    expect(render({ autoFocus: true })).not.toMatch(/<div[^>]*autofocus/i);
  });

  it("keeps className and native props on the root", () => {
    const html = render({
      className: "card",
      id: "done",
      actions: <button type="button">Yeni başvuru</button>,
    });
    expect(html).toMatch(/class="[^"]*card/);
    expect(html).toContain('id="done"');
    expect(html).toContain("Yeni başvuru");
  });
});
