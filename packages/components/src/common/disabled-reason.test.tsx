import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "../ui/button";
import { TooltipProvider } from "../ui/tooltip";
import { DisabledReason } from "./disabled-reason";

const render = (node: ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const control = (html: string) => html.match(/<(?:button|a)[^>]*>/)?.[0] ?? "";

describe("DisabledReason", () => {
  it("leaves the button as it is without a reason", () => {
    const html = render(
      <DisabledReason>
        <Button>Çalıştır</Button>
      </DisabledReason>,
    );
    expect(html).toContain(renderToStaticMarkup(<Button>Çalıştır</Button>));
    expect(html).not.toContain('hidden=""');
  });

  it("keeps a button that is off within the reach of the keyboard, and names the reason for a screen reader", () => {
    const html = render(
      <>
        <p id="hint">Betik üç sunucuda çalışır.</p>
        <DisabledReason reason="Önce bir sürümü onaylayın.">
          <Button disabled aria-describedby="hint">
            Çalıştır
          </Button>
        </DisabledReason>
      </>,
    );
    expect(control(html)).not.toContain('disabled=""');
    expect(control(html)).toContain('aria-disabled="true"');
    const [reason, hint] = control(html)
      .match(/aria-describedby="([^"]*)"/)?.[1]
      ?.split(" ") ?? [""];
    expect(hint).toBe("hint");
    expect(html).toContain(`<span id="${reason}" hidden="">Önce bir sürümü onaylayın.</span>`);
  });

  it("switches off a link too, which knows no `disabled`", () => {
    const html = render(
      <DisabledReason reason="Sürümün bir sayfası yok.">
        <Button asChild variant="link">
          <a href="/surum">Sürüm</a>
        </Button>
      </DisabledReason>,
    );
    expect(control(html)).toMatch(/^<a /);
    expect(control(html)).toContain('aria-disabled="true"');
    expect(control(html)).toContain("pointer-events-none");
  });

  it("switches off a link that is `disabled` without a reason too, and says nothing then", () => {
    const link = (disabled: boolean) =>
      render(
        <DisabledReason>
          <Button asChild disabled={disabled} variant="link">
            <a href="/surum">Sürüm</a>
          </Button>
        </DisabledReason>,
      );
    expect(control(link(true))).toContain('aria-disabled="true"');
    expect(control(link(true))).toContain("pointer-events-none");
    expect(link(true)).not.toMatch(/aria-describedby|hidden=""/);
    expect(control(link(false))).not.toContain('aria-disabled="');
  });
});
