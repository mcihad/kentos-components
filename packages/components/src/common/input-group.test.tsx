import { CopyIcon, SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { ButtonInput } from "./input-group";

function render(node: ReactNode) {
  return renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
}

const buttons = (html: string) => html.match(/<button[^>]*>/g) ?? [];

describe("ButtonInput", () => {
  it("puts each action on its side, in reading order", () => {
    const html = render(
      <ButtonInput
        aria-label="Adres"
        actions={[{ label: "Gönder" }, { label: "Konum", align: "start" }, { label: "Temizle" }]}
      />,
    );
    const at = (text: string) => html.indexOf(text);
    expect(at("Konum")).toBeLessThan(at("<input"));
    expect(at("<input")).toBeLessThan(at("Gönder"));
    expect(at("Gönder")).toBeLessThan(at("Temizle"));
    // Buttons never submit a form unless asked to.
    expect(buttons(html).every((b) => b.includes('type="button"'))).toBe(true);
  });

  it("announces shortcuts and names icon-only actions", () => {
    const html = render(
      <ButtonInput
        aria-label="Ara"
        shortcut="/"
        actions={[
          { label: "Kopyala", icon: CopyIcon, iconOnly: true, shortcut: "mod+c" },
          { label: "Ara", icon: SearchIcon, shortcut: "enter", type: "submit" },
        ]}
      />,
    );
    expect(html).toMatch(/<input[^>]*aria-keyshortcuts="\/"/);
    expect(buttons(html)[0]).toContain('aria-label="Kopyala"');
    expect(buttons(html)[0]).toContain('aria-keyshortcuts="Control+C Meta+C"');
    expect(buttons(html)[1]).toContain('type="submit"');
    expect(html).toContain("↵");
  });

  it("disables its buttons with the field", () => {
    const html = render(<ButtonInput aria-label="Ad" disabled actions={[{ label: "Kaydet" }]} />);
    expect(html).toMatch(/<input[^>]*disabled=""/);
    expect(buttons(html)[0]).toContain('disabled=""');
  });
});
