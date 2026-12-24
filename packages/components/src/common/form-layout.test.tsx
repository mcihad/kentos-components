import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { defaultFormView, type FormView } from "../lib/form-layout";
import { Input } from "../ui/input";
import { CheckField, Field } from "./field";
import {
  FormActions,
  FormErrorSummary,
  FormGroup,
  FormLayout,
  FormSection,
  FormViewProvider,
} from "./form-layout";
import { FormRows } from "./form-rows";
import { FormViewPicture, FormViewPreview } from "./form-view-preview";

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

  it("hides a label that the title around it repeats, but not from a screen reader", () => {
    const markup = html(
      <Field label="İşlemler" labelHidden group>
        <input type="search" />
      </Field>,
    );
    expect(markup).toContain('data-slot="field-label" class="sr-only"');
    expect(markup).toContain(`<span id="${attr(markup, "div", "aria-labelledby")}"`);
    // The control takes the whole field, also in a form whose labels are beside the controls.
    expect(attr(markup, "div", "data-labels")).toBe("top");
  });

  it("marks a required field with an asterisk, and says it to a screen reader", () => {
    const marked =
      '<span aria-hidden="true" class="text-destructive"> *</span><span class="sr-only"> zorunlu</span>';
    expect(
      html(
        <Field label="Ada" required>
          x
        </Field>,
      ),
    ).toContain(`Ada</span>${marked}</span></label>`);
    expect(
      html(
        <CheckField label="Aydınlatma metnini okudum" required>
          <input type="checkbox" />
        </CheckField>,
      ),
    ).toContain(`Aydınlatma metnini okudum</span>${marked}</span></label>`);
    expect(html(<Field label="Ada">x</Field>)).not.toContain("*");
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

describe("FormViewProvider", () => {
  const view: FormView = { columns: 3, labels: "start", density: "compact", variant: "ruled" };
  const grid = (markup: string) => [
    attr(markup, "div", "data-columns"),
    attr(markup, "div", "data-labels"),
    attr(markup, "div", "data-density"),
    attr(markup, "div", "data-variant"),
  ];
  const ada = (
    <Field label="Ada">
      <Input />
    </Field>
  );

  it("gives a form and a group their layout, and leaves them what they choose themselves", () => {
    const inside = (form: ReactNode) => html(<FormViewProvider value={view}>{form}</FormViewProvider>);
    expect(grid(inside(<FormGroup>{ada}</FormGroup>))).toEqual(["3", "start", "compact", "ruled"]);
    const form = inside(
      <FormLayout labels="top">
        <FormSection title="Taşınmaz">{ada}</FormSection>
      </FormLayout>,
    );
    expect(attr(form, "div", "data-labels")).toBe("top");
    expect(attr(form, "div", "data-columns")).toBe("3");
  });

  it("leaves a field outside a form as it is", () => {
    expect(html(<FormViewProvider value={view}>{ada}</FormViewProvider>)).toBe(html(ada));
  });

  it("is the default view without a provider", () => {
    expect(grid(html(<FormGroup>{ada}</FormGroup>))).toEqual(["2", "top", "standard", "plain"]);
  });
});

describe("FormViewPreview", () => {
  it("draws the chosen view, whatever the application chose, as a picture with a name", () => {
    const markup = html(
      <FormViewProvider value={{ columns: 4, labels: "end", density: "roomy", variant: "ruled" }}>
        <FormViewPreview value={{ columns: 2, labels: "start", density: "standard", variant: "plain" }} />
      </FormViewProvider>,
    );
    expect(markup).toContain('role="img" aria-label="Örnek form: 2 kolon, etiketler solda"');
    expect(markup).toContain("inert");
    expect(attr(markup, "div", "data-columns")).toBe("2");
    expect(attr(markup, "div", "data-labels")).toBe("start");
    // As wide as the window that opens for this view, and in less room as narrow as its two columns allow.
    expect(markup).toContain("width:clamp(49.5rem, 100%, 56rem)");
  });
});

describe("FormViewPicture", () => {
  const picture = (view: Partial<FormView>) =>
    html(<FormViewPicture value={{ ...defaultFormView, ...view }} />);

  it("sketches the columns in the colour of the text, without a word for a screen reader", () => {
    const markup = picture({ columns: 3 });
    expect(markup).toContain('<span aria-hidden="true" data-slot="form-view-picture"');
    expect(markup).toContain("grid-template-columns:repeat(3, minmax(0, 1fr))");
    // Three rows of three fields, each a name and a box.
    expect(markup.match(/bg-current\/70/g)).toHaveLength(9);
    expect(markup.replace(/<[^>]*>/g, "")).toBe("");
  });

  it("sketches every choice differently, so that no two cards look alike", () => {
    const looks = [
      ...([1, 2, 3, 4] as const).map((columns) => picture({ columns })),
      ...(["start", "end"] as const).map((labels) => picture({ columns: 1, labels })),
      ...(["compact", "roomy"] as const).map((density) => picture({ density })),
      ...(["card", "ruled"] as const).map((variant) => picture({ variant })),
    ];
    expect(new Set(looks).size).toBe(looks.length);
  });
});
