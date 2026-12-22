import { ListIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type DockPlace, useDock } from "../lib/dock";
import { TooltipProvider } from "../ui/tooltip";
import { DockLayout } from "./dock-layout";

const places: DockPlace[] = [
  { id: "a", side: "left" },
  { id: "b", side: "left" },
  { id: "c", side: "right" },
  { id: "d", side: "bottom" },
];

function Sample({ shown }: { shown: Parameters<typeof useDock>[0]["defaultShown"] }) {
  const dock = useDock({ panels: places, defaultShown: shown });
  return (
    <TooltipProvider>
      <DockLayout
        dock={dock}
        label="Paneller"
        status="Kaydedildi"
        panels={places.map(({ id }) => ({
          id,
          title: `Panel ${id}`,
          icon: ListIcon,
          content: `İçerik ${id}`,
        }))}
      >
        Çizim
      </DockLayout>
    </TooltipProvider>
  );
}

describe("DockLayout", () => {
  it("shows one panel of a side under its tabs, and a folded side as its icons", () => {
    const html = renderToStaticMarkup(<Sample shown={{ left: "b" }} />);
    expect(html).toContain("İçerik b");
    expect(html).not.toContain("İçerik a");
    expect(html).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*>.*?Panel b/s);
    expect(html).toMatch(/data-slot="dock-rail" data-side="right"/);
    expect(html).not.toMatch(/data-slot="dock-rail" data-side="left"/);
    // The bottom folds into its bar, which is there anyway with the state of the work.
    expect(html).toMatch(/data-slot="dock-status".*Panel d.*Kaydedildi/s);
  });
});
