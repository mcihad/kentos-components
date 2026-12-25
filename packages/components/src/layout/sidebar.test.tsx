import { ShieldIcon } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Sidebar,
  SidebarContent,
  SidebarItem,
  SidebarProvider,
  SidebarTree,
  SidebarTreeBranch,
} from "./sidebar";

const render = (defaultCollapsed = false) =>
  renderToStaticMarkup(
    <SidebarProvider mobile={false} defaultCollapsed={defaultCollapsed}>
      <Sidebar>
        <SidebarContent>
          <SidebarTree aria-label="Modüller">
            <SidebarItem label="Genel bakış" />
            <SidebarTreeBranch label="İmar" defaultOpen>
              <SidebarTreeBranch label="Ruhsatlar">
                <SidebarItem label="Yapı ruhsatı" active />
              </SidebarTreeBranch>
              <SidebarItem label="Numarataj" />
            </SidebarTreeBranch>
          </SidebarTree>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>,
  );

const count = (html: string, part: string) => html.split(part).length - 1;

describe("SidebarTree", () => {
  it("nests a list per branch and keeps closed rows in the page", () => {
    const html = render();
    expect(count(html, "<ul")).toBe(3);
    expect(count(html, 'data-slot="sidebar-tree-node"')).toBe(5);
    // Kept while closed, so the current page is found and searched.
    expect(html).toContain("Yapı ruhsatı");
    expect(count(html, 'aria-expanded="true"')).toBe(1);
    expect(count(html, 'aria-expanded="false"')).toBe(1);
  });

  it("draws connector lines on nested rows only", () => {
    expect(count(render(), 'data-sidebar-tree-line="turn"')).toBe(3);
  });

  it("shows only the top branch on the icon rail", () => {
    const html = render(true);
    expect(html).toContain('aria-label="İmar"');
    expect(html).toContain('aria-haspopup="menu"');
  });
});

describe("SidebarItem", () => {
  it("switches off a link too, which knows no `disabled`", () => {
    const item = (disabled?: boolean, collapsed = false) =>
      renderToStaticMarkup(
        <SidebarProvider mobile={false} defaultCollapsed={collapsed}>
          <SidebarItem label="Numarataj" asChild disabled={disabled}>
            <a href="/numarataj">1</a>
          </SidebarItem>
        </SidebarProvider>,
      ).match(/<a [^>]*>/)?.[0] ?? "";
    expect(item(true)).toContain('aria-disabled="true"');
    expect(item(true)).toContain('tabindex="-1"');
    expect(item(true)).toContain("pointer-events-none opacity-50");
    expect(item(true)).not.toContain('disabled=""');
    for (const on of [item(), item(false)])
      expect(on).not.toMatch(/disabled="|tabindex| pointer-events-none/);
    // The icon rail shows no name, so the pointer still has to get it.
    expect(item(true, true)).toContain('aria-disabled="true"');
    expect(item(true, true)).toContain("opacity-50");
    expect(item(true, true)).not.toContain(" pointer-events-none");
  });
});

describe("Sidebar badges", () => {
  const render = (defaultCollapsed = false) =>
    renderToStaticMarkup(
      <SidebarProvider mobile={false} defaultCollapsed={defaultCollapsed}>
        <Sidebar>
          <SidebarContent>
            <SidebarTree aria-label="Modüller">
              <SidebarTreeBranch icon={ShieldIcon} label="Güvenlik" badge={4} badgeTone="danger" defaultOpen>
                <SidebarItem label="Olaylar" badge={4} badgeTone="danger" />
                <SidebarItem label="Oturumlar" badge={12} />
              </SidebarTreeBranch>
            </SidebarTree>
          </SidebarContent>
        </Sidebar>
      </SidebarProvider>,
    );

  it("paints a danger badge red and leaves the other counts quiet", () => {
    const html = render();
    expect(count(html, 'data-tone="danger"')).toBe(2);
    expect(count(html, "bg-(--danger-bg)")).toBe(2);
    expect(count(html, 'data-tone="default"')).toBe(1);
  });

  it("keeps the red on the icon rail, where the badge is a dot", () => {
    const html = render(true);
    expect(html).toContain("bg-(--sidebar-danger)");
    expect(html).not.toContain("bg-(--danger-bg)");
  });
});
