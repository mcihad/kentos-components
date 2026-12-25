# Application sidebar

## `layout/sidebar`

`SidebarProvider`, `Sidebar`, `SidebarInset`, `SidebarHeader`, `SidebarBrand`,
`SidebarSearch`, `SidebarContent`, `SidebarGroup`, `SidebarItem`,
`SidebarCollapsible`, `SidebarTree`, `SidebarTreeBranch`, `SidebarSeparator`,
`SidebarFooter`, `SidebarUser`, `SidebarTrigger`, `useSidebar`, types
`SidebarIcon`, `SidebarBadgeTone`.

The application's left navigation: a dark rail (colours from `--sidebar-*`,
widths `--sidebar-w` / `--sidebar-w-collapsed`: set these for another width,
not a `w-*` class, since what is inside takes its width from them too). On
desktop it collapses to an icon rail (labels in tooltips, badges as dots,
collapsibles as flyout menus); below `md` it is a drawer that closes when an
item is chosen. The search filters items Turkish-aware and without diacritics
("musteri" finds "Müşteriler", keywords included), highlights the match, hides
empty groups and shows an empty state.

```tsx
<SidebarProvider storageKey="app-sidebar">
  <Sidebar label="Menü">
    <SidebarHeader>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarBrand logo={<Logo />} title="Bursa Belediyesi" subtitle="Yönetici" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">…</DropdownMenuContent>
      </DropdownMenu>
    </SidebarHeader>
    <SidebarSearch />
    <SidebarContent>
      <SidebarGroup label="İzleme">
        <SidebarItem icon={BugIcon} label="Hatalar" badge={12} keywords={["issue"]} asChild>
          <Link to="/issues" />
        </SidebarItem>
      </SidebarGroup>
      <SidebarCollapsible icon={SettingsIcon} label="Ayarlar">
        <SidebarItem label="Üyeler" asChild>
          <Link to="/settings/members" />
        </SidebarItem>
      </SidebarCollapsible>
    </SidebarContent>
    <SidebarFooter>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarUser name="Ayşe Yılmaz" description="ayse@kentos.dev" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start">
          …
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarFooter>
  </Sidebar>
  <SidebarInset>
    <header>
      <SidebarTrigger />…
    </header>
    <main>…</main>
  </SidebarInset>
</SidebarProvider>;
```

| Part                           | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SidebarProvider`              | `storageKey` (remembers the collapsed rail), `defaultCollapsed`, `collapsed` + `onCollapsedChange` (controlled), `toggleShortcut` (letter with ⌘/Ctrl, default `"b"`, `null` disables), `mobile` (forces drawer or rail). Puts `data-sidebar` on the frame, for the styles of what is inside: `expanded`, `collapsed` (the rail) or `drawer` (nothing beside the page), as in `in-data-[sidebar=collapsed]:px-8`. Renders the flex frame and a `TooltipProvider`. |
| `Sidebar`                      | `label` (accessible name, drawer title). Sticky `h-svh` rail; pass `className="h-full"` inside a fixed-height container.                                                                                                                                                                                                                                                                                                                                          |
| `SidebarHeader`                | Top section; adds the drawer's close button on phones.                                                                                                                                                                                                                                                                                                                                                                                                            |
| `SidebarBrand`                 | `logo`, `title` (string), `subtitle`, `chevron`. A button without a frame of its own (tinted on hover and while open), as high as the header less a small margin; use as `DropdownMenuTrigger asChild` child for switches. Icon only on the rail.                                                                                                                                                                                                                 |
| `SidebarSearch`                | `placeholder` (default "Menüde ara"). Enter opens the first match, ↓ moves into the list, Esc clears. On the rail: a button that expands and focuses.                                                                                                                                                                                                                                                                                                             |
| `SidebarContent`               | `label` (nav name, default "Ana menü"), `emptyText`. Scrolls; ↑ ↓ Home End move between items.                                                                                                                                                                                                                                                                                                                                                                    |
| `SidebarGroup`                 | `label`, `action` (control beside the label), `collapsible`, `defaultOpen`. Divider on the rail; hidden when a search finds nothing in it.                                                                                                                                                                                                                                                                                                                        |
| `SidebarItem`                  | `icon`, `label` (searched), `keywords`, `badge`, `badgeTone`, `active`, `asChild`, `disabled` (a link then leads nowhere, and the arrow keys and Enter in the search pass it by). Active when `active` or the element has `aria-current="page"` (TanStack/React Router links set it). Choosing it clears the search and closes the drawer.                                                                                                                        |
| `SidebarCollapsible`           | `icon`, `label`, `keywords`, `badge`, `badgeTone`, `defaultOpen`; children are `SidebarItem`s. Opens itself when a child becomes the current page or matches a search.                                                                                                                                                                                                                                                                                            |
| `SidebarFooter`, `SidebarUser` | Footer section; user button with `name`, `description`, `src`.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `SidebarTrigger`               | Button for the top bar: collapses on desktop (tooltip with Ctrl+B or ⌘B), opens the drawer on phones.                                                                                                                                                                                                                                                                                                                                                             |
| `useSidebar()`                 | `collapsed`, `setCollapsed`, `toggle`, `isMobile`, `responsive` (`mobile` not forced; the rail is then also hidden below md by CSS, so server-rendered pages do not show it on phones before hydration), `openMobile`, `setOpenMobile`, `query`, `setQuery`, `iconOnly`.                                                                                                                                                                                          |

### Tree menu

For hierarchies deeper than one level: a `SidebarTree` inside a
`SidebarGroup`, holding `SidebarTreeBranch` rows at any depth and
`SidebarItem` leaves, joined by connector lines. The strokes leading to the
current page and the branches above it are lit in `--sidebar-accent-fg`;
branches on the way open by themselves, and a closed one hiding the page shows
a dot. Search, footer and drawer work as above; on the icon rail a top branch
is a menu with submenus (inside it only the current page is marked, not the
submenu leading to it). → opens a branch or enters it, ← closes it or goes to
the parent.

```tsx
<SidebarGroup label="Modüller">
  <SidebarTree aria-label="Modüller">
    <SidebarTreeBranch icon={Building2Icon} label="İmar ve şehircilik">
      <SidebarTreeBranch label="Ruhsatlar">
        <SidebarItem label="Yapı ruhsatı" badge={12} asChild>
          <Link to="/permits/building" />
        </SidebarItem>
      </SidebarTreeBranch>
      <SidebarItem label="Numarataj" asChild>
        <Link to="/numbering" />
      </SidebarItem>
    </SidebarTreeBranch>
  </SidebarTree>
</SidebarGroup>;
```

| Part                | Props and behaviour                                                                                                                       |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `SidebarTree`       | The root list (native `ul` props; give it `aria-label`). Children are `SidebarTreeBranch` and `SidebarItem`.                              |
| `SidebarTreeBranch` | `icon` (required on top branches), `label` (searched), `keywords`, `badge`, `badgeTone`, `defaultOpen`. Folds only: it is not a link.     |
| `SidebarItem`       | Same props as above; inside a tree it hangs on the connector lines. Top leaves carry an icon on a tile; nested ones usually have no icon. |

**Badge tone.** `badgeTone` (`SidebarBadgeTone`): `"default"` is the quiet
count; `"danger"` paints it red (`--danger-bg` / `--danger-fg`) for a count
that asks for attention: open security alerts, failed jobs. Not for every
count, or red stops meaning anything. On the icon rail the badge becomes a dot
in `--sidebar-danger`, a lighter red that holds 3:1 against every rail colour;
in a flyout menu it is red text (`--danger-ink`). A count on a folded branch
is the only place it can be seen, so give the branch the same tone as the
item:

```tsx
<SidebarTreeBranch icon={ShieldIcon} label="Güvenlik" badge={open} badgeTone="danger">
  <SidebarItem label="Güvenlik olayları" badge={open} badgeTone="danger" asChild>
    <Link to="/security/alerts" />
  </SidebarItem>
</SidebarTreeBranch>;
```

Rules: every item has an icon at the top level (the rail shows only icons);
labels are short nouns ("Hatalar", not "Hataları görüntüle"); add
`keywords` for synonyms and English terms users may type.
`SidebarCollapsible` holds one level of nesting; for more use the tree, and
keep it to three or four levels (deep labels truncate on narrow rails). A
branch with a page of its own gets that page as its first leaf ("Genel
bakış"). Do not put a `SidebarCollapsible` inside a tree.
