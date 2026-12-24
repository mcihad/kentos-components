// kit-lint-ignore-file hex-colour: the colour in a cell is a value, not a look
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  InspectorAlign,
  InspectorBorders,
  InspectorColor,
  InspectorFont,
  InspectorNumber,
  InspectorSelect,
  InspectorText,
} from "./inspector-fields";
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

  it("begins with the groups folded that nobody needs every day, unless there is nothing else", () => {
    const of = (favorite: boolean) =>
      renderToStaticMarkup(
        <ObjectInspector
          label="Özellikler"
          groups={[{ id: "layout", label: "Yerleşim" }]}
          foldedAtFirst={["layout"]}
          explainAtFirst={false}
          properties={[
            { id: "text", label: "Metin", group: "layout", favorite },
            { id: "x", label: "X", group: "layout" },
          ]}
        />,
      );
    expect(of(true)).toContain('title="Metin"');
    expect(of(true)).toContain("Yerleşim");
    expect(of(true)).not.toContain('title="X"');
    expect(of(true)).not.toContain('data-slot="inspector-explain"');
    expect(of(false)).toContain('title="X"');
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

  it("keep the colour of what cannot be changed for the fields that are written in", () => {
    // A button matches `:read-only` always: a chosen value would look switched off.
    const chosen = renderToStaticMarkup(
      <InspectorSelect value="a" options={[{ value: "a", label: "A" }]} onValueChange={() => {}} />,
    );
    expect(chosen).not.toContain("read-only:");
    expect(renderToStaticMarkup(<InspectorText value="Ad" onValueChange={() => {}} />)).toContain(
      "read-only:",
    );
  });

  it("name a colour, its opacity, and having none", () => {
    const cell = (value: { color: string; opacity: number } | undefined) =>
      renderToStaticMarkup(<InspectorColor value={value} onValueChange={() => {}} />);
    expect(cell({ color: "#c9362f", opacity: 1 })).toContain("#C9362F");
    expect(cell({ color: "#c9362f", opacity: 0.4 })).toContain("%40");
    expect(cell({ color: "#c9362f", opacity: 0 })).toContain("Saydam");
    expect(cell(undefined)).toContain("Otomatik");
  });

  it("say the very middle of a box in one word", () => {
    const place = (vertical: "top" | "middle", horizontal: "left" | "center") =>
      renderToStaticMarkup(
        <InspectorAlign aria-label="Yeri" value={{ vertical, horizontal }} onValueChange={() => {}} />,
      );
    expect(place("middle", "center")).toContain(">Orta<");
    expect(place("middle", "center")).not.toContain("Orta orta");
    expect(place("middle", "left")).toContain("Orta sol");
    expect(place("top", "center")).toContain("Üst orta");
  });

  it("speak the language of the inspector they are in", () => {
    const arial = { family: "Arial", size: 9 };
    const cells = (
      <>
        <InspectorText mixed value="" onValueChange={() => {}} />
        <InspectorFont
          value={{ ...arial, italic: true }}
          families={["Arial"]}
          fallback={arial}
          onValueChange={() => {}}
        />
        <InspectorAlign value={{ vertical: "top", horizontal: "right" }} onValueChange={() => {}} />
        <InspectorBorders value={[]} onValueChange={() => {}} />
      </>
    );
    const inside = (cellLabels?: Parameters<typeof ObjectInspector>[0]["cellLabels"]) =>
      renderToStaticMarkup(
        <ObjectInspector
          label="Özellikler"
          groups={[{ id: "a", label: "A" }]}
          properties={[{ id: "one", label: "Bir", group: "a", editor: cells }]}
          cellLabels={cellLabels}
        />,
      );
    expect(inside()).toContain("Arial, 9 pt, eğik");
    expect(inside()).toContain("Üst sağ");
    const english = inside({
      mixed: "Mixed",
      italic: "Italic",
      top: "Top",
      right: "Right",
      allEdges: "All",
      locale: "en",
    });
    expect(english).toContain('placeholder="Mixed"');
    // In small letters of its own language: the Turkish ones make "ıtalic" of it.
    expect(english).toContain("Arial, 9 pt, italic");
    expect(english).toContain("Top right");
    expect(english).toContain('aria-label="All"');
  });
});
