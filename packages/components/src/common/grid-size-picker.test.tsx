import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "../ui/tooltip";
import { GridSizePicker } from "./grid-size-picker";
import { Toolbar, ToolbarPanel } from "./toolbar";

const Icon = () => <svg />;

describe("GridSizePicker", () => {
  const html = renderToStaticMarkup(
    <GridSizePicker label="Tablonun boyutu" maxRows={4} maxColumns={5} onPick={() => {}} />,
  );

  it("names every size and has one tab stop, on the size it begins with", () => {
    expect(html.match(/<button/g)).toHaveLength(20);
    expect(html.match(/tabindex="0"/gi)).toHaveLength(1);
    expect(html).toMatch(/aria-label="3 sütun, 2 satır"[^>]*tabindex="0"/i);
    expect(html).toContain('aria-label="Tablonun boyutu"');
  });
});

describe("ToolbarPanel", () => {
  it("is named by its label and carries the colour under its icon", () => {
    const bar = (mark?: string | null) =>
      renderToStaticMarkup(
        <TooltipProvider>
          <Toolbar aria-label="Biçim">
            <ToolbarPanel icon={Icon} label="Yazı rengi" mark={mark}>
              Palet
            </ToolbarPanel>
          </Toolbar>
        </TooltipProvider>,
      );
    expect(bar("red")).toContain('aria-label="Yazı rengi"');
    expect(bar("red")).toContain("background:red");
    expect(bar(null)).toContain("border-dashed");
    expect(bar()).not.toContain("toolbar-mark");
  });
});
