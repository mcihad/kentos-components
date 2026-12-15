import { describe, expect, it } from "vitest";
import { type ComboboxOption, multiSelectText } from "./combobox";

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
