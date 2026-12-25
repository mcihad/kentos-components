import { DownloadIcon, EllipsisIcon, RefreshCwIcon } from "lucide-react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DropdownMenuItem } from "../ui/dropdown-menu";
import { TooltipProvider } from "../ui/tooltip";
import { Toolbar, ToolbarButton, ToolbarGroup, ToolbarMenu, ToolbarPanel, ToolbarSeparator } from "./toolbar";

function render(node: ReactNode) {
  return renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
}

describe("Toolbar", () => {
  it("leaves hidden buttons and menus out", () => {
    const html = render(
      <Toolbar aria-label="İşlemler">
        <ToolbarButton label="Yenile" />
        <ToolbarSeparator />
        <ToolbarButton label="Sil" hidden />
        <ToolbarMenu label="Dışa aktar" hidden>
          <DropdownMenuItem>CSV</DropdownMenuItem>
        </ToolbarMenu>
      </Toolbar>,
    );
    expect(html).toContain("Yenile");
    expect(html).not.toContain("Sil");
    expect(html).not.toContain("Dışa aktar");
  });

  it("names icon-only controls and shows labels on request", () => {
    const html = render(
      <Toolbar aria-label="İşlemler" size="md">
        <ToolbarButton icon={RefreshCwIcon} label="Yenile" />
        <ToolbarMenu icon={DownloadIcon} label="Dışa aktar" showLabel>
          <DropdownMenuItem>CSV</DropdownMenuItem>
        </ToolbarMenu>
        <ToolbarMenu icon={EllipsisIcon} label="Diğer işlemler">
          <DropdownMenuItem>Paylaş</DropdownMenuItem>
        </ToolbarMenu>
      </Toolbar>,
    );
    expect(html).toContain('aria-label="Yenile"');
    expect(html).toMatch(/data-slot="toolbar-menu"[^>]*>.*Dışa aktar/);
    expect(html).toContain('aria-label="Diğer işlemler"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('data-size="md"');
  });

  it("marks tone and inactive state", () => {
    const html = render(
      <Toolbar aria-label="İşlemler" framed={false}>
        <ToolbarGroup framed>
          <ToolbarButton label="Sil" tone="danger" disabled />
        </ToolbarGroup>
        <ToolbarButton label="Ekle" tone="primary" />
      </Toolbar>,
    );
    expect(html).toMatch(/data-tone="danger"[^>]*disabled=""|disabled=""[^>]*data-tone="danger"/);
    expect(html).toContain('data-tone="primary"');
    expect(html).toContain('role="group"');
  });

  it("says why a button is disabled, and keeps it as a stop of the arrow keys then", () => {
    const button = (disabled: boolean) =>
      render(
        <Toolbar aria-label="İşlemler">
          <ToolbarButton label="Sil" disabled={disabled} disabledReason="Önce bir kayıt seçin" />
        </Toolbar>,
      );
    expect(button(true)).toContain('aria-disabled="true"');
    expect(button(true)).not.toContain('disabled=""');
    expect(button(true)).toContain('hidden="">Önce bir kayıt seçin</span>');
    expect(button(false)).not.toMatch(/disabled="|Önce bir kayıt seçin/);
  });

  it("keeps the box of the reason while there is none, and the box has the place and the width", () => {
    const parts = (reason?: null) => {
      const html = render(
        <Toolbar aria-label="İşlemler">
          <ToolbarButton label="Sil" disabled={false} disabledReason={reason} className="ml-auto" />
        </Toolbar>,
      );
      return ["disabled-reason", "toolbar-button"].map((slot) =>
        html.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0].includes("ml-auto"),
      );
    };
    expect(parts(null)).toEqual([true, false]);
    expect(parts()).toEqual([undefined, true]);
  });

  it("switches off a link too, which knows no `disabled`, and gives it a box for a reason only", () => {
    const link = (props: { disabled?: boolean; disabledReason?: string | null }) => {
      const html = render(
        <Toolbar aria-label="İşlemler">
          <ToolbarButton label="Arşiv" asChild className="ml-auto" {...props}>
            <a href="/arsiv">3</a>
          </ToolbarButton>
        </Toolbar>,
      );
      expect(html).not.toContain('disabled=""');
      const own = html.match(/<a [^>]*>/)?.[0] ?? "";
      return {
        off: own.includes('aria-disabled="true"') && own.includes("pointer-events-none"),
        placed: own.includes("ml-auto"),
        boxed: html.includes('data-slot="disabled-reason"'),
      };
    };
    expect(link({})).toEqual({ off: false, placed: true, boxed: false });
    expect(link({ disabled: false })).toEqual({ off: false, placed: true, boxed: false });
    expect(link({ disabled: true })).toEqual({ off: true, placed: true, boxed: false });
    for (const disabledReason of ["Arşiv boş", null]) {
      expect(link({ disabled: false, disabledReason })).toEqual({ off: false, placed: false, boxed: true });
      expect(link({ disabled: true, disabledReason })).toEqual({ off: true, placed: false, boxed: true });
    }
  });

  it("cuts a label that is longer than the width it is given, instead of running over its neighbours", () => {
    const html = render(
      <Toolbar aria-label="Araçlar">
        <ToolbarPanel label="SplitToList" className="max-w-44">
          Liste
        </ToolbarPanel>
        <ToolbarButton label="Uzun bir ad" />
      </Toolbar>,
    );
    expect(html).toContain('<span class="min-w-0 truncate">SplitToList</span>');
    expect(html).toContain('<span class="min-w-0 truncate">Uzun bir ad</span>');
  });
});
