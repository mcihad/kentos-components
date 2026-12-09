import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ParcelInput } from "./parcel-input";
import { PlateInput } from "./plate-input";
import { VknInput } from "./vkn-input";

const nothing = () => {};
const inputs = (html: string) => html.match(/<input[^>]*>/g) ?? [];

describe("PlateInput", () => {
  it("groups the plate, shows the TR band and the il", () => {
    const html = renderToStaticMarkup(
      <PlateInput aria-label="Plaka" value="34abc123" onValueChange={nothing} />,
    );
    expect(inputs(html)[0]).toContain('value="34 ABC 123"');
    expect(inputs(html)[0]).toContain('autoCapitalize="characters"');
    expect(html).toContain(">TR<");
    expect(html).toContain("İstanbul");
  });

  it("flags a stored plate that is wrong", () => {
    const html = renderToStaticMarkup(<PlateInput aria-label="Plaka" value="82A1" validateOn="mount" />);
    expect(inputs(html)[0]).toContain('aria-invalid="true"');
    expect(html).not.toContain("İstanbul");
  });

  it("posts the compact plate", () => {
    const html = renderToStaticMarkup(
      <PlateInput aria-label="Plaka" defaultValue="06 AB 1234" name="plaka" />,
    );
    expect(html).toContain('type="hidden" name="plaka" value="06AB1234"');
  });
});

describe("VknInput", () => {
  it("takes 10 digits on a numeric keypad", () => {
    const html = renderToStaticMarkup(
      <VknInput aria-label="VKN" value="123 456 78901" onValueChange={nothing} />,
    );
    expect(inputs(html)[0]).toContain('value="1234567890"');
    expect(inputs(html)[0]).toContain('inputMode="numeric"');
    expect(html).not.toContain(">VKN<");
  });

  it("says which number was typed when it takes a TCKN too", () => {
    const tckn = renderToStaticMarkup(
      <VknInput aria-label="Vergi no" allowTckn defaultValue="10000000146" />,
    );
    expect(tckn).toContain(">TCKN<");
    const vkn = renderToStaticMarkup(<VknInput aria-label="Vergi no" allowTckn defaultValue="1234567890" />);
    expect(vkn).toContain(">VKN<");
  });

  it("flags a wrong check digit", () => {
    const html = renderToStaticMarkup(<VknInput aria-label="VKN" value="1234567891" validateOn="mount" />);
    expect(inputs(html)[0]).toContain('aria-invalid="true"');
  });
});

describe("ParcelInput", () => {
  it("labels both numbers", () => {
    const html = renderToStaticMarkup(<ParcelInput id="tasinmaz" value={{ ada: "1234", parsel: "5" }} />);
    expect(html).toContain('<label for="tasinmaz"');
    expect(html).toContain('<label for="tasinmaz-parsel"');
    expect(inputs(html)[0]).toContain('value="1234"');
    expect(inputs(html)[1]).toContain('value="5"');
  });

  it("flags only the number at fault", () => {
    const html = renderToStaticMarkup(<ParcelInput value={{ ada: "12", parsel: "0" }} validateOn="mount" />);
    expect(inputs(html)[0]).not.toContain("aria-invalid");
    expect(inputs(html)[1]).toContain('aria-invalid="true"');
  });

  it("does not flag an empty control", () => {
    const html = renderToStaticMarkup(<ParcelInput validateOn="mount" />);
    expect(inputs(html).join("")).not.toContain("aria-invalid");
  });

  it("posts both numbers", () => {
    const html = renderToStaticMarkup(<ParcelInput name="parsel" defaultValue={{ ada: "7", parsel: "3" }} />);
    expect(html).toContain('name="parsel.ada" value="7"');
    expect(html).toContain('name="parsel.parsel" value="3"');
  });
});
