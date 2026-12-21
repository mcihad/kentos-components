import { CalendarRangeIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PickerField, type PickerFieldProps, pickerInputClass } from "./picker-field";

const noop = () => {};

const render = (props: Partial<PickerFieldProps> = {}) =>
  renderToStaticMarkup(
    <PickerField
      slot="period-field"
      icon={CalendarRangeIcon}
      open={false}
      onOpenChange={noop}
      text={null}
      placeholder="Dönem seçin"
      sheetTitle="Dönem seçin"
      clearLabel="Dönemi temizle"
      sheet={false}
      {...props}
    >
      <p>Liste</p>
    </PickerField>,
  );

describe("PickerField", () => {
  it("shows the placeholder, or the text once there is one, on a button named by the slot's root", () => {
    const empty = render();
    expect(empty).toContain('data-slot="period-field"');
    expect(empty).toContain("Dönem seçin");
    expect(empty).toContain("text-subtle");
    const filled = render({ text: "2026 Q3", ariaLabel: "Dönem" });
    expect(filled).toContain("2026 Q3");
    expect(filled).not.toContain("text-subtle");
    expect(filled).toContain('aria-label="Dönem: 2026 Q3"');
  });

  it("keeps the content closed until the picker opens", () => {
    expect(render()).not.toContain("Liste");
    expect(render({ sheet: true })).not.toContain("Liste");
  });

  it("shows the clear button only when there is something to clear, with a 40px hit area on touch", () => {
    expect(render()).not.toContain('aria-label="Dönemi temizle"');
    const html = render({ text: "2026 Q3", onClear: noop });
    const clear = html.match(/<button[^>]*aria-label="Dönemi temizle"[^>]*>/)?.[0] ?? "";
    expect(clear).toContain("size-9");
    expect(clear).toContain("max-md:after:-inset-0.5");
    expect(clear).toContain("md:pointer-coarse:after:-inset-1.5");
    // The field button leaves room for the clear button.
    expect(html).toContain("pr-11 md:pr-9");
  });

  it("puts a text input beside an icon button when given one", () => {
    const html = render({ input: <input className={pickerInputClass} />, iconLabel: "Dönem listesini aç" });
    expect(html).toContain('aria-label="Dönem listesini aç"');
    expect(html).toContain("<input");
    // The wrapper takes the border of a field, not the button.
    expect(html).toMatch(/data-slot="period-field" class="[^"]*\brelative\b[^"]*border-\(--input-border\)/);
    const marked = render({ input: <input />, invalid: true });
    expect(marked).toContain("border-destructive");
  });

  it("passes the root's native props and class through", () => {
    const html = render({ className: "w-48", rootProps: { id: "donem" } });
    expect(html).toMatch(/<div[^>]*data-slot="period-field"[^>]*id="donem"/);
    expect(html).toContain("w-48");
  });
});
