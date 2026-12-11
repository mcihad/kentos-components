import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Input } from "../ui/input";
import { CheckField, Field } from "./field";
import { FormActions, FormErrorSummary, FormGroup, FormLayout, FormSection } from "./form-layout";
import { FormRows } from "./form-rows";

const html = renderToStaticMarkup;
const attr = (markup: string, tag: string, name: string) =>
  new RegExp(`<${tag}\\b[^>]*\\s${name}="([^"]*)"`).exec(markup)?.[1];

describe("Field", () => {
  it("names, describes and marks an only-child control by itself", () => {
    const markup = html(
      <Field label="Ada" error="Ada no yazın.">
        <Input />
      </Field>,
    );
    const id = attr(markup, "input", "id");
    expect(id).toBeTruthy();
    expect(attr(markup, "label", "for")).toBe(id);
    expect(attr(markup, "input", "aria-invalid")).toBe("true");
    expect(attr(markup, "input", "aria-describedby")).toBe(attr(markup, "p", "id"));
  });

  it("leaves what the control sets itself", () => {
    const markup = html(
      <Field label="Ada" error="Yanlış." hint="x">
        <Input id="ada" aria-invalid={false} aria-describedby="other" />
      </Field>,
    );
    expect(attr(markup, "label", "for")).toBe("ada");
    expect(attr(markup, "input", "id")).toBe("ada");
    expect(attr(markup, "input", "aria-invalid")).toBe("false");
    expect(attr(markup, "input", "aria-describedby")).toBe("other");
  });

  it("takes htmlFor for the label and leaves the child's id alone", () => {
    const markup = html(
      <Field label="Ortam" htmlFor="ortam">
        <Input />
      </Field>,
    );
    expect(attr(markup, "label", "for")).toBe("ortam");
    expect(attr(markup, "input", "id")).toBeUndefined();
  });

  it("puts nothing on a plain wrapper or on several controls", () => {
    const markup = html(
      <Field label="En × boy" error="Eksik.">
        <div className="box">
          <Input />
        </div>
      </Field>,
    );
    expect(markup).toContain('<div class="box">');
    expect(attr(markup, "label", "for")).toBeUndefined();
  });

  it("labels a group", () => {
    const markup = html(
      <Field label="Nitelik" group hint="Birini seçin.">
        <Input />
        <Input />
      </Field>,
    );
    expect(attr(markup, "div", "role")).toBe("group");
    expect(markup).toContain(`id="${attr(markup, "div", "aria-labelledby")}"`);
    expect(markup).not.toContain("<label");
  });

  it("says required to a screen reader", () => {
    expect(
      html(
        <Field label="Ada" required>
          x
        </Field>,
      ),
    ).toContain('<span class="sr-only"> zorunlu</span>');
  });

  it("keeps the label beside a check box", () => {
    const markup = html(
      <CheckField label="Asansör var">
        <input type="checkbox" />
      </CheckField>,
    );
    expect(attr(markup, "label", "for")).toBe(attr(markup, "input", "id"));
  });
});

describe("FormLayout", () => {
  it("hands its layout to every section, and a section its own", () => {
    const markup = html(
      <FormLayout columns={4} labels="start" density="compact" variant="ruled">
        <FormSection title="Bir">
          <Field label="Ada" span={2}>
            <Input />
          </Field>
        </FormSection>
        <FormSection title="İki" columns={1} labels="top">
          <FormGroup title="Grup" columns={3}>
            x
          </FormGroup>
        </FormSection>
      </FormLayout>,
    );
    const grids = [...markup.matchAll(/data-slot="form-grid" ([^>]*)class/g)].map((m) => m[1]?.trim());
    expect(grids).toEqual([
      'data-columns="4" data-labels="start" data-density="compact" data-variant="ruled"',
      'data-columns="1" data-labels="top" data-density="compact" data-variant="ruled"',
      'data-columns="3" data-labels="top" data-density="compact" data-variant="ruled"',
    ]);
    expect(markup).toContain("--form-span-4:2");
  });

  it("works without a form around it (a dialog)", () => {
    const markup = html(
      <FormSection title="Bir" collapsible defaultOpen={false}>
        <Field label="Ada">
          <Input />
        </Field>
      </FormSection>,
    );
    expect(markup).toContain('aria-expanded="false"');
    expect(html(<FormErrorSummary />)).toBe("");
    expect(html(<FormActions>x</FormActions>)).toContain("x");
  });

  it("ties a section to its title", () => {
    const markup = html(
      <FormSection id="yapi" title="Yapı">
        x
      </FormSection>,
    );
    expect(attr(markup, "section", "aria-labelledby")).toBe("yapi-title");
    expect(markup).toContain('id="yapi-title"');
  });
});

describe("FormRows", () => {
  const rows = [
    { id: 1, ad: "Ayşe" },
    { id: 2, ad: "" },
  ];
  const columns = [
    {
      id: "ad",
      header: "Ad",
      width: "2fr",
      cell: (r: (typeof rows)[number]) => <Input defaultValue={r.ad} />,
    },
    { id: "hisse", header: "Hisse", width: "6rem", cell: () => <Input /> },
  ];

  it("names every record and its buttons", () => {
    const markup = html(
      <FormRows
        label="Hissedarlar"
        rows={rows}
        rowKey={(r) => r.id}
        rowTitle={(r, i) => r.ad || `${i + 1}. hissedar`}
        columns={columns}
        onRemove={() => {}}
      />,
    );
    expect(markup).toContain('aria-label="Ayşe"');
    expect(markup).toContain('aria-label="2. hissedar"');
    expect(markup).toContain('aria-label="Satırı sil: 2. hissedar"');
    expect(markup).toContain("--form-rows-columns:2.75rem minmax(0,2fr) 6rem 3rem");
  });

  it("keeps the fewest and the most records", () => {
    const markup = html(
      <FormRows
        label="Hissedarlar"
        rows={rows}
        rowKey={(r) => r.id}
        columns={columns}
        onRemove={() => {}}
        onAdd={() => {}}
        minRows={2}
        maxRows={2}
      />,
    );
    expect(markup).not.toContain("Satırı sil");
    expect(markup).toMatch(/<button[^>]*disabled=""[^>]*>.*Satır ekle/);
  });

  it("says when there is none", () => {
    const markup = html(<FormRows label="Hissedarlar" rows={[]} rowKey={() => ""} columns={columns} />);
    expect(markup).toContain("Henüz satır yok.");
  });
});
