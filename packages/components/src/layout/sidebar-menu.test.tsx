import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { SidebarCollapsible, SidebarItem, SidebarProvider } from "./sidebar";

// On the icon rail the entries of a group stand in a menu. That is drawn into the page of a browser, and only while it
// is open: here it is open at its place.
vi.mock("../ui/dropdown-menu", async (load) => ({
  ...(await load<typeof import("../ui/dropdown-menu")>()),
  DropdownMenuContent: ({ children }: { children: ReactNode }) => (
    <DropdownMenu.Content forceMount>{children}</DropdownMenu.Content>
  ),
}));

it("switches off an entry in the menu of a collapsed sidebar, also a link", () => {
  const entry = (link: boolean, disabled?: boolean) =>
    renderToStaticMarkup(
      <SidebarProvider mobile={false} defaultCollapsed>
        <SidebarCollapsible label="Harita">
          <SidebarItem label="Numarataj" asChild={link} disabled={disabled}>
            {link ? <a href="/numarataj">1</a> : null}
          </SidebarItem>
        </SidebarCollapsible>
      </SidebarProvider>,
    ).match(/<(?:a|button) [^>]*role="menuitem"[^>]*>/)?.[0];
  for (const link of [false, true]) {
    const off = entry(link, true);
    expect(off).toContain('aria-disabled="true"');
    // The menu knows it: it is pale, and the arrow keys pass it by. The attribute `disabled` tells the menu nothing.
    expect(off).toContain(' data-disabled=""');
    expect(off).not.toContain(' disabled=""');
    for (const on of [entry(link), entry(link, false)]) {
      expect(on).toContain('role="menuitem"');
      expect(on).not.toContain('disabled="');
    }
  }
});
