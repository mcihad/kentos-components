import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { Explorer, ExplorerItem, ExplorerPath, FolderGlyph, SheetGlyph } from "./explorer";

const render = (node: React.ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("Explorer", () => {
  it("is a list of buttons, each with its name and what stands below it", () => {
    const html = render(
      <Explorer label="Tahsilat">
        <ExplorerItem glyph={<FolderGlyph />} name="Dönemsel Özetler" detail="9 rapor" />
        <ExplorerItem
          glyph={<SheetGlyph kind="chart" />}
          name="Birim Bütçe Grafiği"
          hint="Grafik"
          markLabel="Sık kullanılan"
          mark="★"
        />
      </Explorer>,
    );
    expect(html).toContain('aria-label="Tahsilat"');
    expect(count(html, "<li")).toBe(2);
    expect(count(html, "<button")).toBe(2);
    expect(html).toContain("9 rapor");
    // What the pointer shows says more than the name, and the mark is read out after it.
    expect(html).toContain('title="Birim Bütçe Grafiği\nGrafik"');
    expect(html.indexOf("Sık kullanılan")).toBeGreaterThan(html.lastIndexOf("Birim Bütçe Grafiği</span>"));
  });

  it("has a menu only where there is something to do", () => {
    const entry = { label: "Aç", onSelect: () => {} };
    const html = render(
      <Explorer label="Raporlar">
        <ExplorerItem glyph={null} name="Emlak" entries={[entry]} />
        <ExplorerItem glyph={null} name="Su" />
      </Explorer>,
    );
    expect(html).toContain('aria-label="İşlemler: Emlak"');
    expect(html).not.toContain('aria-label="İşlemler: Su"');
  });

  it("draws a link for a tile that leads to an address", () => {
    const html = render(
      <Explorer label="Raporlar">
        <ExplorerItem glyph={null} name="Emlak" renderLink={(props) => <a href="#/emlak" {...props} />} />
      </Explorer>,
    );
    expect(html).toContain('href="#/emlak"');
    expect(html).not.toContain("<button");
  });
});

describe("ExplorerPath", () => {
  it("leads back to every folder but the one that stands open", () => {
    const html = render(
      <ExplorerPath
        root="Raporlar"
        path={[
          { id: "1", name: "Tahsilat" },
          { id: "7", name: "Dönemsel Özetler" },
        ]}
        onGo={() => {}}
        end="9 rapor"
      />,
    );
    // Up, the root, and the first folder.
    expect(count(html, "<button")).toBe(3);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("9 rapor");
  });

  it("has nowhere to go up from the root", () => {
    expect(render(<ExplorerPath root="Raporlar" path={[]} onGo={() => {}} />)).toMatch(
      /<button[^>]*disabled[^>]*aria-label="Üst klasör"/,
    );
  });
});

describe("the pictures", () => {
  it("show papers in a folder that holds something", () => {
    expect(count(render(<FolderGlyph sheets={0} />), "<rect")).toBe(0);
    expect(count(render(<FolderGlyph sheets={1} />), "<rect")).toBe(1);
    expect(count(render(<FolderGlyph sheets={2} />), "<rect")).toBe(2);
  });

  it("are left to the eye: what they mean stands in words beside them", () => {
    expect(render(<SheetGlyph kind="map" />)).toContain('aria-hidden="true"');
    expect(render(<SheetGlyph kind="map" />)).not.toBe(render(<SheetGlyph kind="list" />));
  });
});
