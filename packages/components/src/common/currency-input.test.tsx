import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Calculator } from "./calculator";
import { CurrencyInput } from "./currency-input";

const input = (html: string) => html.match(/<input[^>]*type="text"[^>]*>/)?.[0] ?? "";
const nothing = () => {};

describe("CurrencyInput", () => {
  it("writes a lira amount, right aligned, with its symbol before it", () => {
    const html = renderToStaticMarkup(
      <CurrencyInput aria-label="Tutar" value={1250.5} onValueChange={nothing} />,
    );
    expect(input(html)).toContain('value="1.250,50"');
    expect(input(html)).toContain('inputMode="decimal"');
    expect(input(html)).toContain("text-end");
    expect(html.indexOf("₺")).toBeLessThan(html.indexOf("<input"));
    expect(html).not.toContain("Hesap makinesi");
  });

  it("follows another currency, separators and alignment", () => {
    const html = renderToStaticMarkup(
      <CurrencyInput
        value={1000}
        onValueChange={nothing}
        currency="JPY"
        symbol="JPY"
        symbolPosition="end"
        align="start"
      />,
    );
    expect(input(html)).toContain('value="1.000"');
    expect(input(html)).toContain('inputMode="numeric"');
    expect(input(html)).toContain("text-start");
    expect(html.indexOf("<input")).toBeLessThan(html.indexOf(">JPY<"));
    const spaced = renderToStaticMarkup(
      <CurrencyInput value={1234567.8} onValueChange={nothing} groupSeparator=" " currencyDisplay="none" />,
    );
    expect(input(spaced)).toContain('value="1 234 567,80"');
    expect(spaced).not.toContain("₺");
  });

  it("posts the plain number and locks the calculator of a read-only field", () => {
    const html = renderToStaticMarkup(
      <CurrencyInput name="price" value={1250.5} onValueChange={nothing} calculator readOnly />,
    );
    expect(html).toContain('<input type="hidden" name="price" value="1250.5"/>');
    expect(input(html)).not.toContain('name="price"');
    const button = html.match(/<button[^>]*aria-label="Hesap makinesi"[^>]*>/)?.[0];
    expect(button).toContain('disabled=""');
  });
});

describe("Calculator", () => {
  it("starts from the value and keeps keypad keys out of the tab order", () => {
    const html = renderToStaticMarkup(
      <Calculator defaultValue={1250.5} onConfirm={nothing} mobile={false} />,
    );
    expect(html).toMatch(/<output[^>]*><span>1\.250,5<\/span>/);
    expect(html).toContain('aria-keyshortcuts="Control+Enter Meta+Enter"');
    expect(html.match(/<button[^>]*data-key[^>]*>/g)?.every((key) => key.includes('tabindex="-1"'))).toBe(
      true,
    );
    expect(html).toContain("Henüz işlem yok.");
  });

  it("puts the history behind a button on phones", () => {
    const html = renderToStaticMarkup(<Calculator onConfirm={nothing} mobile />);
    expect(html).toMatch(/<button[^>]*aria-label="Geçmiş"[^>]*aria-pressed="false"/);
    expect(html).not.toContain("Henüz işlem yok.");
  });
});
