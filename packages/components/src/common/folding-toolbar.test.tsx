import { BoldIcon, TableIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { FoldingToolbar, foldedParts } from "./folding-toolbar";
import { ToolbarButton } from "./toolbar";

const parts = [
  { id: "undo" },
  { id: "font", folds: 1 },
  { id: "lines", folds: 3 },
  { id: "style", folds: 2 },
];
const widths = new Map([
  ["undo", 60],
  ["font", 200],
  ["lines", 100],
  ["style", 60],
]);

describe("foldedParts", () => {
  it("leaves everything where it fits", () => {
    expect(foldedParts(parts, widths, 447)).toEqual([]);
    // Nobody has measured it yet: it is drawn first.
    expect(foldedParts(parts, new Map(), 100)).toEqual([]);
    expect(foldedParts(parts, widths, 0)).toEqual([]);
  });

  it("folds the least needed first, and as few as it takes with the button that holds them", () => {
    expect(foldedParts(parts, widths, 446)).toEqual(["lines"]);
    expect(foldedParts(parts, widths, 380)).toEqual(["lines", "style"]);
    expect(foldedParts(parts, widths, 90)).toEqual(["lines", "style", "font"]);
  });

  it("does not count a part that has nothing to show", () => {
    expect(foldedParts(parts, new Map([...widths, ["lines", 0]]), 338)).toEqual([]);
  });
});

describe("FoldingToolbar", () => {
  it("names each part, and shows all of them until it knows its room", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <FoldingToolbar
          aria-label="Araçlar"
          parts={[
            { id: "font", label: "Yazı", content: <ToolbarButton icon={BoldIcon} label="Kalın" pressed /> },
            {
              id: "table",
              label: "Tablo",
              content: <ToolbarButton icon={TableIcon} label="Satırlar" />,
              folds: 1,
            },
          ]}
        />
      </TooltipProvider>,
    );
    expect(html).toContain('aria-label="Araçlar"');
    expect(html).toMatch(/role="group" aria-label="Yazı" data-toolbar-part="font"/);
    expect(html).toContain('aria-label="Satırlar"');
    expect(html).not.toContain("Diğer araçlar");
  });
});
