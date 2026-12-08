import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TcknInput, tcknMessages } from "./tckn-input";

const input = (html: string) => html.match(/<input[^>]*data-slot="input-group-input"[^>]*>/)?.[0] ?? "";
const nothing = () => {};

describe("TcknInput", () => {
  it("shows the digits on a numeric keypad", () => {
    const html = renderToStaticMarkup(
      <TcknInput aria-label="TC kimlik no" value="10000000146" onValueChange={nothing} />,
    );
    expect(input(html)).toContain('value="10000000146"');
    expect(input(html)).toContain('inputMode="numeric"');
    expect(input(html)).toContain('autoComplete="off"');
    expect(input(html)).toContain("tabular");
    expect(input(html)).not.toContain("aria-invalid");
  });

  it("marks a wrong checksum from the first render only when asked to", () => {
    const quiet = renderToStaticMarkup(<TcknInput value="10000000145" onValueChange={nothing} />);
    expect(input(quiet)).not.toContain("aria-invalid");
    const asked = renderToStaticMarkup(
      <TcknInput value="10000000145" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(asked)).toContain('aria-invalid="true"');
    const fine = renderToStaticMarkup(
      <TcknInput value="10000000146" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(fine)).not.toContain("aria-invalid");
  });

  it("reads a value written in groups and posts the plain digits", () => {
    const html = renderToStaticMarkup(
      <TcknInput name="tckn" value="100 000 001 46" onValueChange={nothing} />,
    );
    expect(input(html)).toContain('value="10000000146"');
    expect(html).toContain('<input type="hidden" name="tckn" value="10000000146"/>');
  });

  it("has Turkish messages for each problem", () => {
    expect(tcknMessages.checksum).toBe("TC kimlik numarası hatalı. Numarayı kontrol edin.");
    expect(Object.keys(tcknMessages).sort()).toEqual(["checksum", "leadingZero", "length"]);
  });
});
