# Navigation and layout

## `ui/tabs` — `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `TabsBadge`, `TabsNav`, `TabsNavItem`, `tabsListVariants`

Sections of a page. `TabsList` `variant`: `default` (segmented track, short
equal options), `line` (underline with an indicator that slides to the
active tab, page sections) or `pill` (rounded chips, filter-like choices).

```tsx
<Tabs defaultValue="issues">
  <TabsList
    variant="line"
    aria-label="Bölümler"
    action={
      <Button size="icon-sm" variant="ghost" aria-label="Ekle">
        <PlusIcon />
      </Button>
    }
  >
    <TabsTrigger value="issues" icon={BugIcon} badge={12}>
      Hatalar
    </TabsTrigger>
    <TabsTrigger value="ai" icon={BotIcon} badgeVariant="dot">
      Yapay zekâ
    </TabsTrigger>
    <TabsTrigger value="draft" onClose={() => close("draft")}>
      Taslak
    </TabsTrigger>
    <TabsTrigger value="archive" disabled>
      Arşiv
    </TabsTrigger>
  </TabsList>
  <TabsContent value="issues" mount="lazy">
    <IssueList />
  </TabsContent>
</Tabs>;
```

| Part                     | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Tabs`                   | Radix root (`value`/`defaultValue`/`onValueChange`, `orientation`). Remembers visited tabs for lazy content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `TabsList`               | `variant`, `fullWidth` (equal widths), `action` (controls after the tabs, outside the scroller), `rowClassName`. A row that does not fit scrolls: the wheel scrolls it sideways until an end (then the page scrolls), touch swipes, edge chevrons appear for mice (`pointer: fine`), the edges fade, and the active tab is scrolled into view on change and resize; the focus ring of a tab shows whole, also at the ends of the row. Vertical orientation stacks full-width rows (line: marker on the left edge). Triggers and the close button have a 40px hit area on phones and touch screens (the segmented and pill triggers reach it through the list's padding, without growing).                                                                                                                    |
| `TabsTrigger`            | `icon`, `badge` (numbers above 99 show 99+), `badgeVariant` (`default \| primary \| danger \| warning \| success \| dot`), `onClose` (a close button, out of the tab order but reachable by touch screen readers; Delete/Backspace closes the focused tab, announced through `aria-keyshortcuts`; axe reports the button inside the tablist as `aria-required-children`, an accepted trade-off), `closeLabel`, `disabled`. Closing the active tab is the caller's choice of the next one. A tab that a mouse or a finger presses shows no focus ring: Radix focuses it by script, which browsers take for the keyboard, so the tab marks that focus with `data-pointer-focus` until the next key or until the focus leaves. The ring of the keyboard shows over the look of the active tab in every variant. |
| `TabsContent`            | `mount`: `active` (default, mounted while selected), `lazy` (from the first visit on, kept hidden so state survives), `eager` (always). Children suspend into `fallback` (a skeleton by default), so `React.lazy` sections need no extra boundary.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `TabsNav`, `TabsNavItem` | The same row for links (sections in the URL). `TabsNav`: `label`, `variant` (`line`), `fullWidth`, `action`, `className` (row). `TabsNavItem`: `active`, `disabled`, `icon`, `badge`, `badgeVariant`; with `asChild` wrap a router link and pass the text as `label`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `TabsBadge`              | The badge on its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Keep the active section in the URL when it should be shareable (TabsNav);
use `Tabs` for state within a card or dialog.

Types: `TabsVariant` (`default | line | pill`), `TabsBadgeVariant` (`default | primary | danger | warning | success | dot`).

## `ui/breadcrumb` — `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator`, `BreadcrumbEllipsis`

Where a page sits: links to the pages above it, then the current page
(shadcn's breadcrumb). In the app bar use `AppShellBreadcrumb`
(`layout/app-shell`), which shows only the current page on phones.

```tsx
<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink asChild>
        <Link to="/projeler">Projeler</Link>
      </BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>e-Belediye</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>;
```

| Part                  | Props and behaviour                                                                                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Breadcrumb`          | `<nav>`, `aria-label` "Konum" by default.                                                                                                                                        |
| `BreadcrumbList`      | `<ol>`, muted `text-sm`; wraps (pass `flex-nowrap` to keep one line; items then truncate).                                                                                       |
| `BreadcrumbItem`      | `<li>`; text without a link is a level that has no page.                                                                                                                         |
| `BreadcrumbLink`      | A page above; `asChild` for router links. Hover and focus states.                                                                                                                |
| `BreadcrumbPage`      | The current page: `aria-current="page"`, not a link, stronger text. Always last.                                                                                                 |
| `BreadcrumbSeparator` | Presentational `<li>` with a chevron; children replace it.                                                                                                                       |
| `BreadcrumbEllipsis`  | Levels left out of a long trail; put it in a `DropdownMenuTrigger` with an `aria-label` listing them in a menu. Its hit area is 40px on phones, so the trigger needs no padding. |

## `common/site-menu` — `SiteMenu`, types `SiteMenuItem`, `SiteMenuLink`

The main menu of a site citizens visit, from data: a bar whose entries open
panels of links on desktop, a "Menü" button and a sheet on phones and where
the entries do not fit. It fills the room beside the brand (`className="justify-end"`
moves it to the end). Behind a sign-in use `Sidebar`.

```tsx
<SiteMenu
  items={[
    {
      label: "Hizmetler",
      groups: [
        {
          title: "Ödeme ve borç",
          links: [
            { label: "Emlak vergisi", href: "/odeme/emlak", icon: HomeIcon, description: "Borç sorgulayın" },
          ],
        },
      ],
    },
    { label: "İletişim", href: "/iletisim" },
  ]}
  footer={<Button className="w-full">153 Çağrı Merkezi</Button>}
/>;
```

| Prop            | Notes                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------- |
| `items`         | an entry is a link (`href`) or a panel (`groups`); `current` marks the open page            |
| `linkComponent` | draws the links for a router; takes the props of an `<a>` (define it outside the component) |
| `footer`        | under the links in the phone sheet                                                          |
| `mobile`        | forces the phone or desktop menu                                                            |

The panel is drawn in place, so no ancestor may clip it (`overflow-hidden`).

## `ui/navigation-menu` — `NavigationMenu`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuTrigger`, `NavigationMenuContent`, `NavigationMenuLink`, `NavigationMenuViewport`, `navigationMenuItemClass`

The Radix parts behind `SiteMenu`, for a panel that is not a list of links.
Opens on hover and press; keyboard and focus are Radix's. A panel opens above
its menu where there is no room below, and stays inside the window
(`lib/place-panel`). `viewport={false}`
gives each menu a panel of its own instead of the shared one; set its width
on `NavigationMenuContent`. A plain link in the bar takes
`className={navigationMenuItemClass}`. No phone form of its own.

## `lib/place-panel` — `placePanel`, type `PanelPlace`

`placePanel(anchor, panel, screen)` says on which side of its anchor a panel
drawn in place opens, how far it moves sideways to stay in the window, and the
height it may have. Panels in a portal get this from Radix.

## `ui/collapsible` — `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent`

## `ui/scroll-area` — `ScrollArea`, `ScrollBar`

## `ui/separator` — `Separator` (`orientation="horizontal" | "vertical"`)

## `common/kbd` — `Kbd`

```tsx
<Kbd>{formatShortcut("mod+k")}</Kbd>; // "Ctrl+K", and "⌘K" on an Apple keyboard
```
