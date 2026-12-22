import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FilterField, FilterGroup } from "../lib/filter";
import { FilterForm } from "./filter-form";

const fields: FilterField[] = [
  { name: "lastName", label: "Soyad", type: "text", operators: ["contains", "equal", "isEmpty"] },
  {
    name: "floors",
    label: "Kat sayısı",
    type: "number",
    operators: ["equal", "greaterThanOrEqual", "between"],
  },
  { name: "isActive", label: "Etkin", type: "boolean", operators: ["equal"] },
  { name: "role", label: "Rol", type: "records", operators: ["in", "notIn"], records: "identity.roles" },
];

const filter = (conditions: FilterGroup["conditions"], match: "and" | "or" = "and"): FilterGroup => ({
  id: "root",
  match,
  conditions,
});

const render = (value: FilterGroup, props: Partial<Parameters<typeof FilterForm>[0]> = {}) =>
  renderToStaticMarkup(<FilterForm fields={fields} value={value} onValueChange={() => {}} {...props} />);

describe("FilterForm", () => {
  it("shows the names of the fields and their values, and no choice of a field or a comparison", () => {
    const html = render(
      filter([
        { id: "a", field: "lastName", operator: "contains", value: "Yılmaz" },
        { id: "b", field: "floors", operator: "between" },
      ]),
    );
    expect(html).toContain("Soyad");
    expect(html).toContain('value="Yılmaz"');
    expect(html).toContain("Kat sayısı: en az");
    expect(html).toContain("Kat sayısı: en çok");
    for (const text of ["Karşılaştırma", "Alan seçin", "Koşul ekle", "içerir", "arasında", "Değer"]) {
      expect(html).not.toContain(text);
    }
  });

  it("names a comparison that nobody expects beside the field", () => {
    const html = render(
      filter([
        { id: "a", field: "lastName", operator: "equal" },
        { id: "b", field: "floors", operator: "greaterThanOrEqual" },
        { id: "c", field: "role", operator: "notIn" },
      ]),
    );
    expect(html).toContain('aria-label="Soyad: eşittir"');
    expect(html).toContain(">büyük veya eşittir</span>");
    expect(html).toContain(">şunlardan biri değil</span>");
  });

  it("offers yes, no, and neither for a yes or no", () => {
    const html = render(filter([{ id: "a", field: "isActive", operator: "equal" }]));
    for (const text of ["Tümü", "Evet", "Hayır"]) expect(html).toContain(text);
  });

  it("says a condition without a value as a text, since it is always in force", () => {
    const html = render(filter([{ id: "a", field: "lastName", operator: "isEmpty" }]));
    expect(html).toContain("boş");
    expect(html).not.toContain("<input");
  });

  it("titles only a group that is joined in another way than the one around it", () => {
    const inner = (match: "and" | "or"): FilterGroup => ({
      id: "g",
      match,
      conditions: [{ id: "b", field: "floors", operator: "equal" }],
    });
    const name = { id: "a", field: "lastName", operator: "contains" } as const;
    expect(render(filter([name, inner("and")]))).not.toContain("tümü gerekli");
    expect(render(filter([name, inner("or")]))).toContain("Bunlardan herhangi biri yeterli");
    expect(render(filter([inner("and"), name], "or"))).toContain("Bunların tümü gerekli");
  });

  it("shows a message at its field and leaves out a field that the list does not have", () => {
    const html = render(
      filter([
        { id: "a", field: "floors", operator: "between", value: [2, null] },
        { id: "b", field: "colour", operator: "equal" },
      ]),
      { errors: { a: "İki değeri de girin." } },
    );
    expect(html).toContain("İki değeri de girin.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).not.toContain("colour");
  });

  it("asks the application for the editors that only it knows", () => {
    const html = render(filter([{ id: "a", field: "role", operator: "in" }]), {
      renderValue: (p) => (p.field.type === "records" ? <b>{`${p.label} seçici`}</b> : undefined),
    });
    expect(html).toContain("Rol seçici");
  });

  it("says that a form without fields has none", () => {
    expect(render(filter([]))).toContain("Bu formda alan yok.");
  });
});
