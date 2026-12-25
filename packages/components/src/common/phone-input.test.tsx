import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { anyPhoneMessages, PhoneInput, phoneMessages } from "./phone-input";

const input = (html: string) => html.match(/<input[^>]*data-slot="input-group-input"[^>]*>/)?.[0] ?? "";
const nothing = () => {};

describe("PhoneInput", () => {
  it("writes the national digits as 0532 123 45 67 for a telephone keypad", () => {
    const html = renderToStaticMarkup(
      <PhoneInput aria-label="Cep telefonu" value="5321234567" onValueChange={nothing} />,
    );
    expect(input(html)).toContain('value="0532 123 45 67"');
    expect(input(html)).toContain('type="tel"');
    expect(input(html)).toContain('autoComplete="tel-national"');
    expect(input(html)).toContain("tabular");
    expect(input(html)).not.toContain("aria-invalid");
  });

  it("reads a value written another way and shows a placeholder while empty", () => {
    const written = renderToStaticMarkup(<PhoneInput value="+90 532 123 45 67" onValueChange={nothing} />);
    expect(input(written)).toContain('value="0532 123 45 67"');
    const empty = renderToStaticMarkup(
      <PhoneInput value="" onValueChange={nothing} placeholder="05xx xxx xx xx" />,
    );
    expect(input(empty)).toContain('value=""');
    expect(input(empty)).toContain('placeholder="05xx xxx xx xx"');
  });

  it("starts from defaultValue when it is not controlled", () => {
    const html = renderToStaticMarkup(<PhoneInput defaultValue="5321234567" />);
    expect(input(html)).toContain('value="0532 123 45 67"');
  });

  it("marks an invalid number from the first render only when asked to", () => {
    const quiet = renderToStaticMarkup(<PhoneInput value="53212" onValueChange={nothing} />);
    expect(input(quiet)).not.toContain("aria-invalid");
    const asked = renderToStaticMarkup(
      <PhoneInput value="53212" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(asked)).toContain('aria-invalid="true"');
    const fine = renderToStaticMarkup(
      <PhoneInput value="5321234567" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(fine)).not.toContain("aria-invalid");
    const empty = renderToStaticMarkup(<PhoneInput value="" onValueChange={nothing} validateOn="mount" />);
    expect(input(empty)).not.toContain("aria-invalid");
  });

  it("lets the application force the invalid state", () => {
    const html = renderToStaticMarkup(<PhoneInput value="5321234567" onValueChange={nothing} aria-invalid />);
    expect(input(html)).toContain('aria-invalid="true"');
  });

  it("posts the plain digits and locks a disabled field", () => {
    const html = renderToStaticMarkup(
      <PhoneInput name="gsm" value="5321234567" onValueChange={nothing} disabled />,
    );
    const posted = html.match(/<input type="hidden"[^>]*>/)?.[0];
    expect(posted).toContain('name="gsm"');
    expect(posted).toContain('value="5321234567"');
    expect(posted).toContain('disabled=""');
    expect(input(html)).not.toContain('name="gsm"');
    expect(input(html)).toContain('disabled=""');
  });

  it("takes the number of a company or of another country when it is asked to", () => {
    const foreign = renderToStaticMarkup(
      <PhoneInput scope="any" value="+4915112345678" onValueChange={nothing} />,
    );
    expect(input(foreign)).toContain('value="+49 151 123 456 78"');
    const company = renderToStaticMarkup(
      <PhoneInput scope="any" value="4441234" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(company)).toContain('value="444 1 234"');
    expect(input(company)).not.toContain("aria-invalid");
    const personal = renderToStaticMarkup(
      <PhoneInput value="4441234" onValueChange={nothing} validateOn="mount" />,
    );
    expect(input(personal)).toContain('aria-invalid="true"');
  });

  it("has Turkish messages for each problem", () => {
    expect(Object.keys(anyPhoneMessages).sort()).toEqual(["length", "prefix"]);
    expect(phoneMessages.length).toBe("Telefon numarası 10 haneli olmalı.");
    expect(Object.keys(phoneMessages).sort()).toEqual(["length", "prefix"]);
  });
});
