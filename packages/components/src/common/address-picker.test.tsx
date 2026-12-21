import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { emptyAddress } from "../lib/address";
import { AddressPicker, type AddressPickerProps } from "./address-picker";

const iller = [
  { id: "16", name: "Bursa" },
  { id: "34", name: "İstanbul" },
];
const ilceler = [
  { id: "1612", name: "Nilüfer" },
  { id: "1613", name: "Osmangazi" },
];
const mahalleler = [{ id: "161201", name: "Atatürk" }];

const render = (props: Partial<AddressPickerProps> = {}) =>
  renderToStaticMarkup(
    <AddressPicker ilOptions={iller} ilceOptions={ilceler} mahalleOptions={mahalleler} {...props} />,
  );

/** The `<button role="combobox">` that has the given id suffix. */
const trigger = (html: string, part: string) =>
  html.match(new RegExp(`<button[^>]*id="[^"]*-${part}"[^>]*>`))?.[0] ?? "";

describe("AddressPicker", () => {
  it("shows the three pickers and the text fields with Turkish labels, one below the other on a phone", () => {
    const html = render();
    for (const label of ["İl", "İlçe", "Mahalle", "Sokak / cadde", "Bina no", "Daire no", "Posta kodu"]) {
      expect(html).toContain(label);
    }
    expect(html).toContain("İl seçin");
    // Unprefixed is the phone: a field takes the whole width, and only the short numbers of the building and the flat
    // share a row.
    const parts = html.split('data-slot="field" class="').slice(1);
    const whole = parts.map((part) => part.startsWith("col-span-2 "));
    expect(whole).toEqual([true, true, true, true, false, false, true]);
  });

  it("keeps ilçe and mahalle disabled until their parent is chosen", () => {
    const empty = render();
    expect(trigger(empty, "il")).not.toMatch(/ disabled=/);
    expect(trigger(empty, "ilce")).toMatch(/ disabled=/);
    expect(trigger(empty, "mahalle")).toMatch(/ disabled=/);
    expect(empty).toContain("Önce il seçin");
    expect(empty).toContain("Önce ilçe seçin");

    const withIl = render({ value: { ...emptyAddress, il: "16" } });
    expect(trigger(withIl, "ilce")).not.toMatch(/ disabled=/);
    expect(trigger(withIl, "mahalle")).toMatch(/ disabled=/);
    expect(withIl).toContain("Bursa");
    expect(withIl).toContain("İlçe seçin");

    const withIlce = render({ value: { ...emptyAddress, il: "16", ilce: "1612" } });
    expect(trigger(withIlce, "mahalle")).not.toMatch(/ disabled=/);
    expect(withIlce).toContain("Nilüfer");
  });

  it("disables everything when disabled", () => {
    const html = render({ value: { ...emptyAddress, il: "16", ilce: "1612" }, disabled: true });
    for (const part of ["il", "ilce", "mahalle", "sokak", "binaNo", "daire", "postaKodu"]) {
      expect(html.match(new RegExp(`<(?:button|input)[^>]*id="[^"]*-${part}"[^>]*>`))?.[0]).toMatch(
        / disabled=/,
      );
    }
  });

  it("marks required parts for the eye and for screen readers", () => {
    const none = render();
    expect(none).not.toContain("zorunlu");
    // `true`: il, ilçe, mahalle, sokak and bina no; daire and posta kodu are optional.
    const all = render({ required: true });
    expect(all.match(/\(zorunlu\)/g)).toHaveLength(5);
    expect(all.match(/aria-hidden="true" class="ml-0\.5/g)).toHaveLength(5);
    expect(html(all, "sokak")).toContain('aria-required="true"');
    expect(html(all, "daire")).not.toMatch(/ aria-required=/);
    const some = render({ required: ["il", "daire"], requiredLabel: "gerekli" });
    expect(some.match(/\(gerekli\)/g)).toHaveLength(2);
  });

  it("shows an error under its part and marks the field invalid", () => {
    const out = render({ errors: { mahalle: "Mahalle seçin.", sokak: "Sokak yazın." } });
    expect(out).toContain("Mahalle seçin.");
    expect(out).toContain("Sokak yazın.");
    expect(trigger(out, "mahalle")).toContain('aria-invalid="true"');
    expect(html(out, "sokak")).toContain('aria-invalid="true"');
    expect(trigger(out, "il")).not.toMatch(/ aria-invalid=/);
  });

  it("takes other labels and placeholders", () => {
    const out = render({ labels: { il: "Şehir" }, placeholders: { il: "Şehir seçin", sokak: "Sokak adı" } });
    expect(out).toContain("Şehir");
    expect(out).toContain("Şehir seçin");
    expect(out).toContain('placeholder="Sokak adı"');
  });

  it("shows the typed parts and gives the posta kodu a numeric keypad", () => {
    const out = render({ value: { ...emptyAddress, sokak: "Gül Sokak", binaNo: "4", postaKodu: "16110" } });
    expect(html(out, "sokak")).toContain('value="Gül Sokak"');
    expect(html(out, "binaNo")).toContain('value="4"');
    expect(html(out, "postaKodu")).toContain('inputMode="numeric"');
    expect(html(out, "postaKodu")).toContain('autoComplete="postal-code"');
    expect(html(out, "sokak")).toContain('autoComplete="off"');
  });

  it("starts loading an ilçe loader's list at once, and says so", () => {
    let calls = 0;
    const out = render({
      value: { ...emptyAddress, il: "16" },
      ilceOptions: async () => {
        calls++;
        return ilceler;
      },
    });
    expect(out).toContain("İlçe listesi yükleniyor…");
    // Nothing is loading below an ilçe that is not chosen.
    expect(out).not.toContain("Mahalle listesi yükleniyor…");
    // The effect that calls the loader runs in the browser, not while rendering.
    expect(calls).toBe(0);
    // No il, no request: the field only waits for its parent.
    expect(render({ ilceOptions: async () => ilceler })).not.toContain("yükleniyor");
  });

  it("says the list is loading in the trigger of a value whose list has not arrived", () => {
    const out = render({
      value: { ...emptyAddress, il: "16", ilce: "1612" },
      ilceOptions: async () => ilceler,
    });
    // The trigger would otherwise read "İlçe seçin" although an ilçe is chosen.
    expect(trigger(out, "ilce")).toBeTruthy();
    expect(out).toMatch(/text-subtle">İlçe listesi yükleniyor…<\/span>/);
    expect(out).not.toContain("İlçe seçin");
  });

  it("takes other texts for loading, failure and the empty search", () => {
    const out = render({
      value: { ...emptyAddress, il: "16" },
      ilceOptions: async () => ilceler,
      messages: { loading: (label) => `${label} geliyor…` },
    });
    expect(out).toContain("İlçe geliyor…");
    expect(out).not.toContain("yükleniyor");
    const parent = render({ messages: { chooseParentFirst: (parent) => `Seçin: ${parent}` } });
    expect(parent).toContain("Seçin: il");
    expect(parent).toContain("Seçin: ilçe");
  });

  it("lays out by the width of the picker, not of the screen", () => {
    const out = render();
    expect(out).toMatch(/data-slot="address-picker" class="@container"/);
    expect(out).toContain("@xl:grid-cols-3 @2xl:grid-cols-12");
    expect(out).toContain("@2xl:col-span-4");
    expect(out).not.toMatch(/ md:(?:grid-cols|col-span)/);
  });
});

/** The `<input>` with the given id suffix. */
function html(markup: string, part: string) {
  return markup.match(new RegExp(`<input[^>]*id="[^"]*-${part}"[^>]*>`))?.[0] ?? "";
}
