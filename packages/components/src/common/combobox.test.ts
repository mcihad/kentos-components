import { describe, expect, it } from "vitest";
import { type ComboboxOption, comboboxText, multiSelectText } from "./combobox";

const options: ComboboxOption[] = [
  { value: "kalem", label: "KentOS Kalem" },
  { value: "bildirim", label: "KentOS Bildirim" },
];
const text = (value: string[]) =>
  multiSelectText(options, value, "Tüm projeler", (n: number) => `${n} proje`);

describe("multiSelectText", () => {
  it("says that nothing chosen means everything", () => {
    expect(text([])).toBe("Tüm projeler");
  });

  it("names a single choice and counts several", () => {
    expect(text(["kalem"])).toBe("KentOS Kalem");
    expect(text(["kalem", "bildirim"])).toBe("2 proje");
  });

  it("shows the value while its option has not loaded", () => {
    expect(text(["arsiv"])).toBe("arsiv");
  });
});

describe("comboboxText", () => {
  it("shows the label of the chosen option", () => {
    expect(comboboxText(options, "kalem", "Eski ad")).toBe("KentOS Kalem");
  });

  it("shows the text of a value that no option stands for", () => {
    expect(comboboxText(options, "arsiv", "KentOS Arşiv")).toBe("KentOS Arşiv");
  });

  it("shows nothing for such a value without a text, and for no value", () => {
    expect(comboboxText(options, "arsiv")).toBeNull();
    expect(comboboxText(options, null, "KentOS Arşiv")).toBeNull();
  });
});
