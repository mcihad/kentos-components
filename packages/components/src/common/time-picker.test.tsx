import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DateTimePicker } from "./date-time-picker";
import { TimePicker } from "./time-picker";

const nothing = () => {};
const input = (html: string) => html.match(/<input[^>]*>/)?.[0] ?? "";

describe("TimePicker", () => {
  it("shows the chosen time as 24-hour text on the field button", () => {
    const html = renderToStaticMarkup(
      <TimePicker id="t" value="09:30" onValueChange={nothing} aria-label="Başlangıç" mobile={false} />,
    );
    expect(html).toContain(">09:30<");
    expect(html).toContain('aria-label="Başlangıç: 09:30"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('id="t"');
  });

  it("shows the placeholder, in the muted colour, with no time", () => {
    const html = renderToStaticMarkup(<TimePicker value={null} onValueChange={nothing} mobile={false} />);
    expect(html).toContain("Saat seçin");
    expect(html).toContain("text-subtle");
  });

  it("starts from defaultValue when uncontrolled", () => {
    const html = renderToStaticMarkup(<TimePicker defaultValue="14:05" mobile={false} />);
    expect(html).toContain(">14:05<");
  });

  it("offers the clear button only when there is a time to clear", () => {
    const filled = renderToStaticMarkup(
      <TimePicker value="09:30" onValueChange={nothing} clearable mobile={false} />,
    );
    expect(filled).toContain('aria-label="Saati temizle"');
    const empty = renderToStaticMarkup(
      <TimePicker value={null} onValueChange={nothing} clearable mobile={false} />,
    );
    expect(empty).not.toContain("Saati temizle");
    const off = renderToStaticMarkup(
      <TimePicker value="09:30" onValueChange={nothing} clearable disabled mobile={false} />,
    );
    expect(off).not.toContain("Saati temizle");
    expect(off).toContain('disabled=""');
  });

  it("is a numeric text input with an SS:DD mask when editable", () => {
    const html = renderToStaticMarkup(
      <TimePicker id="t" value="09:05" onValueChange={nothing} editable aria-label="Saat" mobile={false} />,
    );
    const field = input(html);
    expect(field).toContain('value="09:05"');
    expect(field).toContain('placeholder="SS:DD"');
    expect(field).toContain('inputMode="numeric"');
    expect(field).toContain('maxLength="5"');
    expect(field).toContain('id="t"');
    expect(html).toContain('aria-label="Saat listesini aç"');
  });

  it("takes the texts as props", () => {
    const html = renderToStaticMarkup(
      <TimePicker value={null} onValueChange={nothing} placeholder="Choose" mobile={false} />,
    );
    expect(html).toContain("Choose");
  });
});

describe("DateTimePicker", () => {
  it("shows the date and the time of the value side by side on one row", () => {
    const html = renderToStaticMarkup(
      <DateTimePicker
        id="when"
        value={new Date(2026, 10, 26, 14, 45)}
        onValueChange={nothing}
        mobile={false}
      />,
    );
    expect(html).toContain('role="group"');
    expect(html).toContain("grid-cols-[minmax(0,1fr)_auto]");
    expect(html).toContain("26 Kas 2026");
    expect(html).toContain(">14:45<");
    expect(html).toContain('id="when"');
    expect(html).toContain('id="when-time"');
  });

  it("shows both placeholders with no value", () => {
    const html = renderToStaticMarkup(<DateTimePicker value={null} onValueChange={nothing} mobile={false} />);
    expect(html).toContain("Tarih seçin");
    expect(html).toContain("Saat seçin");
  });

  it("becomes two inputs when editable", () => {
    const html = renderToStaticMarkup(
      <DateTimePicker value={new Date(2026, 10, 26, 9, 0)} onValueChange={nothing} editable mobile={false} />,
    );
    expect(html).toContain('value="26.11.2026"');
    expect(html).toContain('value="09:00"');
  });
});
