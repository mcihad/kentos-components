import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FilterField, FilterGroup } from "../lib/filter";
import { AdvancedFilterButton } from "./advanced-filter";
import { FilterBuilder } from "./filter-builder";

const fields: FilterField[] = [
  { name: "lastName", label: "Soyad", type: "text", operators: ["contains", "equal", "isEmpty"] },
  { name: "isActive", label: "Etkin", type: "boolean", operators: ["equal"] },
  { name: "role", label: "Rol", type: "records", operators: ["in", "notIn"], records: "identity.roles" },
];

const filter = (conditions: FilterGroup["conditions"], match: "and" | "or" = "and"): FilterGroup => ({
  id: "root",
  match,
  conditions,
});

const render = (value: FilterGroup, props: Partial<Parameters<typeof FilterBuilder>[0]> = {}) =>
  renderToStaticMarkup(<FilterBuilder fields={fields} value={value} onValueChange={() => {}} {...props} />);

describe("FilterBuilder", () => {
  it("asks for a first condition while there is none", () => {
    const html = render(filter([]));
    expect(html).toContain("Henüz koşul yok.");
    expect(html).toContain("Koşul ekle");
    expect(html).toContain("Grup ekle");
  });

  it("names each condition and group, and joins them by the match of their group", () => {
    const html = render(
      filter(
        [
          { id: "a", field: "lastName", operator: "contains", value: "Yıl" },
          {
            id: "g",
            match: "and",
            conditions: [{ id: "b", field: "isActive", operator: "equal", value: true }],
          },
        ],
        "or",
      ),
    );
    expect(html).toContain('aria-label="Koşul 1"');
    expect(html).toContain('aria-label="Grup 1"');
    expect(html).toContain(">veya<");
    expect(html).toContain('aria-label="Grup 1: grubu kaldır"');
    expect(html).toContain('value="Yıl"');
  });

  it("waits for the field of a new condition before its comparison and value", () => {
    const html = render(filter([{ id: "a", field: "", operator: "equal" }]));
    expect(html).toContain("Alan seçin");
    expect(html).toMatch(/aria-label="Karşılaştırma"[^>]*disabled|disabled[^>]*aria-label="Karşılaştırma"/);
  });

  it("draws a value with the app's editor when it gives one", () => {
    const html = render(filter([{ id: "a", field: "role", operator: "in", value: ["r1"] }]), {
      renderValue: (p) =>
        p.field.type === "records" ? <output>{`kayıtlar: ${String(p.value)}`}</output> : undefined,
    });
    expect(html).toContain("<output>kayıtlar: r1</output>");
  });

  it("marks a condition the server refused and says why under it", () => {
    const html = render(filter([{ id: "a", field: "lastName", operator: "contains", value: "x" }]), {
      errors: { a: "«Soyad» alanının değerini girin." },
    });
    expect(html).toContain("data-invalid");
    expect(html).toContain("«Soyad» alanının değerini girin.");
    expect(html).toContain('aria-invalid="true"');
  });

  it("stops adding at the limit of conditions and groups at the limit of levels", () => {
    const html = render(filter([{ id: "a", field: "lastName", operator: "isEmpty" }]), {
      limits: { maxConditions: 1, maxDepth: 1 },
    });
    expect(html).toMatch(/<button[^>]*disabled[^>]*>.*Koşul ekle/);
    expect(html).not.toContain("Grup ekle");
  });
});

describe("AdvancedFilterButton", () => {
  it("opens a dialog and shows how many conditions are in force", () => {
    const html = renderToStaticMarkup(<AdvancedFilterButton count={3} aria-expanded={false} />);
    expect(html).toContain("Gelişmiş filtre");
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toMatch(/aria-pressed="/);
    expect(html).toContain("data-selected");
    expect(html).toContain(">3<");
  });

  it("names what it counts for screen readers, and hides the bare number from them", () => {
    const html = renderToStaticMarkup(<AdvancedFilterButton count={3} />);
    expect(html).toMatch(
      /<span aria-hidden="true" class="tabular [^"]*">3<\/span><span class="sr-only"> 3 koşul<\/span>/,
    );
    expect(renderToStaticMarkup(<AdvancedFilterButton count={0} />)).not.toContain("koşul");
  });

  it("shows only its icon and the count on a phone, and keeps the label for screen readers", () => {
    const html = renderToStaticMarkup(<AdvancedFilterButton count={3} />);
    expect(html).toContain(
      '<span class="max-md:sr-only max-md:in-data-alone:not-sr-only">Gelişmiş filtre</span>',
    );
    // The sliders stay while conditions are in force, and the check takes their place only from md.
    expect(html).toMatch(
      /lucide-sliders-horizontal[^"]*text-muted-foreground[^"]* md:group-data-selected\/chip:hidden/,
    );
    expect(html).not.toMatch(/lucide-sliders-horizontal[^"]* group-data-selected\/chip:hidden/);
    expect(html).toMatch(/lucide-check hidden [^"]*md:group-data-selected\/chip:block/);
  });
});
