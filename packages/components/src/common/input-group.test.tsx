import { CopyIcon, SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { ButtonInput, type InputAction, NumberInput } from "./input-group";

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

  it("says that Escape is its own while an action has the key, so that a side panel stays open", () => {
    const own = (action: InputAction) =>
      render(<ButtonInput aria-label="Ad" actions={[action]} />).includes("data-own-escape");
    expect(own({ label: "Vazgeç", shortcut: "escape" })).toBe(true);
    expect(own({ label: "Vazgeç", shortcut: "Esc" })).toBe(true);
    expect(own({ label: "Vazgeç", shortcut: "escape", disabled: true })).toBe(false);
    expect(own({ label: "Kaydet", shortcut: "enter" })).toBe(false);
    expect(own({ label: "Kaydet" })).toBe(false);
  });

  it("disables its buttons with the field", () => {
    const html = render(<ButtonInput aria-label="Ad" disabled actions={[{ label: "Kaydet" }]} />);
    expect(html).toMatch(/<input[^>]*disabled=""/);
    expect(buttons(html)[0]).toContain('disabled=""');
  });
});

describe("NumberInput", () => {
  it("steps with its buttons, and leaves them out where two numbers share a row", () => {
    const field = (props: { steppers?: boolean; suffix?: string }) =>
      render(<NumberInput aria-label="Kat sayısı" value={3} onValueChange={() => {}} {...props} />);
    expect(buttons(field({}))).toHaveLength(2);
    expect(buttons(field({ steppers: false }))).toHaveLength(0);
    // Without buttons and a unit nothing stands after the number.
    expect(field({ steppers: false })).not.toContain('data-slot="input-group-addon"');
    expect(field({ steppers: false, suffix: "m²" })).toContain("m²");
  });
});
