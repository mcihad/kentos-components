// kit-lint-ignore-file hex-colour: the colour in a cell is a value, not a look
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InspectorColor, InspectorNumber, InspectorSelect, InspectorText } from "./inspector-fields";
import { ObjectInspector } from "./object-inspector";

describe("ObjectInspector", () => {
  const html = renderToStaticMarkup(
    <ObjectInspector
      label="Özellikler"
      groups={[
        { id: "data", label: "Veri" },
        { id: "layout", label: "Yerleşim" },
      ]}
      properties={[
        {
          id: "text",
          label: "Metin",
          group: "data",
          favorite: true,
          modified: true,
          editor: () => <InspectorText value="Ad" onValueChange={() => {}} />,
        },
        {
          id: "x",
          label: "X",
          group: "layout",
          editor: <InspectorNumber value={12.5} unit="mm" onValueChange={() => {}} />,
          children: [{ id: "x.min", label: "En az" }],
        },
      ]}
    />,
  );

  it("puts names beside cells, and a cell is called what its row is", () => {
    expect(html).toContain("Sık kullanılanlar");
    // Nothing is left under "Veri" once its one property is offered first.
    expect(html).not.toContain(">Veri<");
    expect(html).toContain("Yerleşim");
    const label = /<span id="([^"]+)" title="X"/.exec(html)?.[1];
    expect(label).toBeTruthy();
    expect(html).toContain(`aria-labelledby="${label}"`);
    expect(html).toContain('value="12,5"');
  });

  it("keeps the parts of a property folded until they are asked for", () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("En az");
  });
});

describe("the cells", () => {
  it("say that the things selected differ", () => {
    const mixed = renderToStaticMarkup(
      <>
        <InspectorText mixed value="Ad" onValueChange={() => {}} />
        <InspectorNumber mixed value={3} onValueChange={() => {}} />
        <InspectorSelect mixed value="a" options={[{ value: "a", label: "A" }]} onValueChange={() => {}} />
      </>,
    );
    expect(mixed.match(/Karışık/g)).toHaveLength(3);
    expect(mixed).not.toContain('value="Ad"');
  });

  it("name a colour, its opacity, and having none", () => {
    const cell = (value: { color: string; opacity: number } | undefined) =>
      renderToStaticMarkup(<InspectorColor value={value} onValueChange={() => {}} />);
    expect(cell({ color: "#c9362f", opacity: 1 })).toContain("#C9362F");
    expect(cell({ color: "#c9362f", opacity: 0.4 })).toContain("%40");
    expect(cell({ color: "#c9362f", opacity: 0 })).toContain("Saydam");
    expect(cell(undefined)).toContain("Otomatik");
  });
});
