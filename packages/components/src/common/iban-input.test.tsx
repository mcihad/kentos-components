import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IbanInput, ibanMessages } from "./iban-input";

const input = (html: string) => html.match(/<input[^>]*data-slot="input-group-input"[^>]*>/)?.[0] ?? "";
const nothing = () => {};
const valid = "TR330006100519786457841326";

describe("IbanInput", () => {
  it("keeps TR beside the field and writes the digits in groups of four", () => {
    const html = renderToStaticMarkup(<IbanInput aria-label="IBAN" value={valid} onValueChange={nothing} />);
    expect(input(html)).toContain('value="33 0006 1005 1978 6457 8413 26"');
    expect(input(html)).toContain('inputMode="numeric"');
    expect(input(html)).toContain("tabular");
    expect(html.indexOf(">TR<")).toBeGreaterThan(-1);
    expect(html.indexOf(">TR<")).toBeLessThan(html.indexOf("<input"));
    expect(input(html)).not.toContain("aria-invalid");
  });

  it("describes the field by its TR prefix", () => {
    const html = renderToStaticMarkup(<IbanInput value={valid} onValueChange={nothing} />);
    const id = input(html).match(/aria-describedby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
  });

  it("reads a value written with spaces, lower case or without TR", () => {
    for (const written of ["tr33 0006 1005 1978 6457 8413 26", "33 0006 1005 1978 6457 8413 26"]) {
      const html = renderToStaticMarkup(<IbanInput value={written} onValueChange={nothing} />);
      expect(input(html), written).toContain('value="33 0006 1005 1978 6457 8413 26"');
    }
  });

  it("shows nothing for another country's IBAN", () => {
    const html = renderToStaticMarkup(
      <IbanInput value="DE89 3704 0044 0532 0130 00" onValueChange={nothing} />,
    );
    expect(input(html)).toContain('value=""');
  });

  it("marks a wrong check digit from the first render only when asked to", () => {
    const quiet = renderToStaticMarkup(
      <IbanInput value="TR330006100519786457841327" onValueChange={nothing} />,
    );
    expect(input(quiet)).not.toContain("aria-invalid");
    const asked = renderToStaticMarkup(
      <IbanInput value="TR330006100519786457841327" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(asked)).toContain('aria-invalid="true"');
    const fine = renderToStaticMarkup(<IbanInput value={valid} onValueChange={nothing} validateOn="mount" />);
    expect(input(fine)).not.toContain("aria-invalid");
  });

  it("posts the IBAN without spaces, and nothing while empty", () => {
    const html = renderToStaticMarkup(<IbanInput name="iban" value={valid} onValueChange={nothing} />);
    expect(html).toContain(`<input type="hidden" name="iban" value="${valid}"/>`);
    const empty = renderToStaticMarkup(<IbanInput name="iban" value="" onValueChange={nothing} />);
    expect(empty).toContain('<input type="hidden" name="iban" value=""/>');
  });

  it("has Turkish messages for each problem", () => {
    expect(ibanMessages.checksum).toBe("IBAN hatalı: kontrol hanesi tutmuyor.");
    expect(Object.keys(ibanMessages).sort()).toEqual(["checksum", "country", "format", "length"]);
  });
});
