import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("sends the form around it only when it says so", () => {
    expect(renderToStaticMarkup(<Button>Yakınlaştır</Button>)).toContain('type="button"');
    const saves = renderToStaticMarkup(<Button type="submit">Kaydet</Button>);
    expect(saves).toContain('type="submit"');
    expect(saves).not.toContain('type="button"');
  });

  const link = (disabled?: boolean) =>
    renderToStaticMarkup(
      <Button asChild variant="outline" disabled={disabled} className="ml-auto">
        <a href="/surum">Sürüm</a>
      </Button>,
    );

  it("switches off a link too, which knows no `disabled`", () => {
    expect(link(true)).toMatch(/^<a [^>]*aria-disabled="true"/);
    expect(link(true)).toContain('tabindex="-1"');
    expect(link(true)).toMatch(/class="[^"]* pointer-events-none opacity-55 ml-auto"/);
    expect(link(true)).not.toContain('disabled=""');
  });

  it("leaves a link alone that is on, also one that the application switches off by itself", () => {
    for (const html of [link(), link(false)]) expect(html).not.toMatch(/disabled="|tabindex| pointer-events-none/);
    const own = renderToStaticMarkup(
      <Button asChild aria-disabled>
        <a href="/surum">Sürüm</a>
      </Button>,
    );
    expect(own).toContain('aria-disabled="true"');
    expect(own).not.toMatch(/tabindex| pointer-events-none/);
  });
});
