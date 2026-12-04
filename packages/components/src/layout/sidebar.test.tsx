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
