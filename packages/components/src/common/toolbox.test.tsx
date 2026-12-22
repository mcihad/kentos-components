import { ShapesIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Toolbox, type ToolboxGroup } from "./toolbox";

const groups: ToolboxGroup[] = [
  { id: "daily", label: "", items: [{ id: "text", label: "Yazı", icon: ShapesIcon }] },
  {
    id: "rare",
    label: "Harita",
    foldable: true,
    items: [{ id: "north", label: "Kuzey oku", icon: ShapesIcon, keywords: ["pusula"] }],
  },
];

describe("Toolbox", () => {
  it("shows what is used every day and folds the rest under its heading", () => {
    const html = renderToStaticMarkup(<Toolbox label="Araçlar" groups={groups} onAdd={() => {}} />);
    expect(html).toContain('data-tool="text"');
    expect(html).toMatch(/aria-expanded="false"[^>]*>.*Harita/);
    expect(html).not.toContain('data-tool="north"');
  });

  it("finds a tool wherever it is folded away", () => {
    const html = renderToStaticMarkup(
      <Toolbox label="Araçlar" groups={groups} query="pusula" onAdd={() => {}} />,
    );
    expect(html).toContain('data-tool="north"');
    expect(html).not.toContain('data-tool="text"');
  });
});
