# Application shell

## `layout/app-shell`

`AppShell`, `AppShellSidebar`, `AppShellBanner`, `AppShellHeader`,
`AppShellMenuButton`, `AppShellBrand`, `AppShellBreadcrumb`, `AppShellNav`,
`AppShellNavItem`, `AppShellSearch`, `AppShellActions`, `AppShellAction`, `AppShellSpacer`,
`AppShellMain`, `AppShellFooter`, `AppShellBottomNav`,
`AppShellBottomNavItem`, `useAppShell`.

The skeleton of every KentOS application. Each region is a component that
appears only when used and takes `hidden` to disappear; each places itself
in a named grid area (`sidebar`, `banner`, `header`, `main`, `footer`,
`bottom`), so their order and wrapper components do not matter. Regions
register with the shell and adapt to each other.

```tsx
<AppShell sidebarStorageKey="app-sidebar">
  <AppShellSidebar label="Menü">
    …SidebarHeader, SidebarSearch, SidebarContent, SidebarFooter…
  </AppShellSidebar>
  <AppShellBanner tone="warning">Bakım duyurusu</AppShellBanner>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBrand logo={<Logo />} title="İzci" asChild>
      <Link to="/" />
    </AppShellBrand>
    <AppShellSearch placeholder="Ara" onClick={openPalette} />
    <AppShellActions>
      <NotificationsMenu />
    </AppShellActions>
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
  <AppShellFooter>İzci 1.4.0</AppShellFooter>
</AppShell>;
```

**Phones.** The app bar clears the status bar (`env(safe-area-inset-top)`)
when the app runs full screen (installed PWA with `viewport-fit=cover`); with
`AppShellBottomNav` page footers and floating buttons sit above the tab bar,
which alone clears the home indicator.

**Page in the app bar.** With `pageHeader="bar"` pages draw no big header:
the app bar shows where the page is (`AppShellBreadcrumb`) and the page
opens with a slim row on a thin rule, its icon, title and `meta` on the left
(an accent line under the title sits on the rule like the current tab), its
`filters` and `actions` (a toolbar) on the right (see `layout/page`). The
description is read by screen readers only; `pageDescription` shows it as a
quiet line under that row, for an application whose users meet its words for
the first time. On phones the breadcrumb shows
only the current page, as the screen's title, the meta and filters open the
page and the actions stay in the floating button. A page can still draw the
big header with `showHeader`.

```tsx
<AppShell pageHeader="bar">
  <AppShellSidebar label="Menü">…</AppShellSidebar>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBreadcrumb>
      <BreadcrumbItem>
        <BreadcrumbLink asChild>
          <Link to="/kimlik">Kimlik ve erişim</Link>
        </BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbPage>Kullanıcılar</BreadcrumbPage>
      </BreadcrumbItem>
    </AppShellBreadcrumb>
    <AppShellSpacer />
    <AppShellActions>
      <ThemeToggle />
    </AppShellActions>
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
</AppShell>;
```

| Part                                         | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`                                   | `sidebarStorageKey`, `defaultSidebarCollapsed`, `sidebarShortcut` (⌘/Ctrl letter, default "b", `null` off), `mobile` (force), `pageHeader` (`"page"` default: `PageWrapper` draws its header; `"bar"`: the app bar shows where the page is, the page opens with a slim title row and its actions as a toolbar; `"tabs"`: the app bar holds the open pages (`PageTabs`) on the sidebar's colour, pages show no title and their actions stand in `AppShellPageActions`; see above; type `PageHeaderMode`), `onPageTitle` (called with the title of the `PageWrapper` that shows, and again when it changes, such as after a record has loaded: to name its tab or the browser's tab; pass a stable function), `pageDescription` (bar mode: pages show their `description` under the title row), `height` (a fixed-height box that scrolls inside, for previews), `skipLinkLabel` ("İçeriğe geç"). Fills the window by default; renders the skip link and the sidebar state (`useSidebar`). |
| `AppShellSidebar`                            | The kit `Sidebar` in the `sidebar` area (sticky rail, drawer on phones).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `AppShellBanner`                             | `tone`: `info`, `warning`, `danger`, `brand`. Above the app bar in the content column.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `AppShellHeader`                             | Sticky app bar, `--topbar-h` tall (52px at standard density, 48 compact, 60 roomy; `SidebarHeader` has the same height on desktop, so both form one line), with a light shadow (`--topbar-shadow`) that follows the elevation choice and the theme: stronger when raised, none when flat. With a header `AppShell` sets `--shell-top` (the bar and the notch): sticky parts below it start at `top-(--shell-top)`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `AppShellMenuButton`                         | Sidebar present: opens/collapses it. Otherwise, with `AppShellNav`: opens the nav drawer on phones. Neither: renders nothing. On the frame of the tabs (desktop) it stands in their band at the foot of the bar, so its icon shares the line of the tab icons.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `AppShellBrand`                              | `logo`, `title`, `asChild` (home link). Hidden from md up when a sidebar shows the brand. Followed by an `AppShellBreadcrumb`, it shrinks to the logo on phones (the title stays its accessible name).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `AppShellBreadcrumb`                         | `label` ("Konum"), `children`: `ui/breadcrumb` items, the current page last. One line: when it is narrow the pages above shorten first, the current page last. On phones only the last item shows, as the screen's title. After an `AppShellBrand`, start with a `BreadcrumbSeparator` (hidden on phones).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `AppShellNav`, `AppShellNavItem`             | Horizontal navigation in the app bar (underlined current item) for apps without a sidebar; on phones a left drawer with the same items (`drawerHeader`). Items: `icon`, `label`, `active` or `asChild` link with `aria-current`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `AppShellSearch`                             | `placeholder`, `shortcut` (`formatShortcut("mod+k")`, display only), `onClick`. Field-like button on desktop, icon on phones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `AppShellPageActions`                        | Optional, with `pageHeader="tabs"`: placed last in `AppShellHeader`, on desktop the current page's `actions` (a toolbar) stand there instead of the page's toolbar row, in a corner of the page's colour, as high as the tabs (`--page-tab-h`), that curves into the page; it is hidden while the page has no actions. Left out on phones, where the actions are the floating button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `AppShellActions`, `AppShellSpacer`          | Trailing button group; a flexible gap. Beside the tabs of the pages on a desktop the group stands in their line.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `AppShellAction`                             | A button of that group: `icon`, `label` (its name and its tooltip), and the props of `Button`, such as `loading`. It has the colours of the bar, or those of the dark frame around the tabs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `AppShellMain`                               | `#app-main`, the skip link's target, directly in `AppShell`; `contained` (default) keeps pages within `--content-max-wide` beside an open sidebar; a collapsed sidebar gives the page the width that it gave up, so the frame keeps one largest width. A `PageWrapper` inside fills it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `AppShellFooter`                             | Quiet status line under the content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `AppShellBottomNav`, `AppShellBottomNavItem` | Phone tab bar (up to five destinations; items `icon`, `label`, `badge` with `badgeLabel` for screen readers and `badgeTone` (`danger` for counts needing attention, `neutral` for plain totals), `active`/`asChild`), sticky at the bottom; hidden from md up unless `always`. While shown it sets `--shell-bottom`, which `PageFooter` and the page FAB add to their offsets. A light shadow above it (`--bottom-nav-shadow`) follows the elevation choice like the app bar's.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `useAppShell()`                              | `has(part)`, `navOpen`, `setNavOpen`, `mobile` (forced layout), `pageHeader`, `onPageTitle`, `pageDescription`, `pageSlot` and `setPageSlot` (the element of `AppShellPageActions`); null outside a shell.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

**Open pages as tabs.** With `pageHeader="tabs"` the app bar holds the
pages the user has open (`PageTabs`), so pages show no title at all (their
`h1` is for screen readers). On desktop the app bar is no bar of its own: it
takes the sidebar's colour, so the sidebar and the tabs frame the page and
round into it at its top left, and the sidebar loses its edge line. The
current tab has the page's colour and curves into it, so a tab and its page
read as one. The page's `meta`, `filters` and `actions` make one toolbar
row at the top of the page: the search and the filters at the start, the
actions at the end, so a list's table only shows its rows. An application
that wants the actions beside the tabs instead places `AppShellPageActions`
last in the header: a corner of the page's colour that curves into the page
the same way and is there only while the page has actions. On phones the app bar has the
page's colour, with no line or shadow, and the actions are the floating
button. The
application keeps the list of tabs and the current one, because it knows its
router: it adds a tab when a page opens, selects it when the page is open
already, and navigates when the user picks or closes one (`tabAfterClose`).

```tsx
<AppShell pageHeader="tabs">
  <AppShellSidebar label="Menü">…</AppShellSidebar>
  <AppShellHeader>
    <AppShellMenuButton />
    <PageTabs
      tabs={tabs}
      value={current}
      onValueChange={open}
      onClose={close}
      onCloseOthers={closeOthers}
      onCloseToRight={closeToRight}
      onCloseAll={closeAll}
    />
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
</AppShell>;
```

## `layout/page-tabs` — `PageTabs`, `tabAfterClose`, type `PageTab`

The open pages as tabs in the app bar of an `AppShell` with
`pageHeader="tabs"`. The tabs stand at the foot of the app bar and keep
their own height, `--page-tab-h` (38px at standard density, 34 compact, 42
roomy), whatever the height of the bar. On desktop a row of tabs on the
sidebar's colour (`--sidebar-fg-muted`, a soft pill on hover, a thin line
between two tabs that gives way beside the current and the hovered one). A
tab is 8 to 12rem wide, with its label at the start and its close button at
the end, so the row keeps one rhythm; a `pinned` tab is its icon alone. The
current tab has the page's colour (`bg-background`), rounded at the top with
`--radius-lg` and curving into the page at its foot, so it reads as the top
of its page. The close button is round with a fine cross, shown on the
current tab and on hover (always on touch screens), and gives a little when
pressed; arrow keys, Home and End move between tabs, Enter opens one, Delete
closes it, a middle click closes it. A right click, the menu key or a long press
opens the menu of a tab: "Kapat", "Diğerlerini kapat", "Sağdakileri kapat"
and "Tümünü kapat", each with its icon (a cross, arrows folding in, an arrow
to the right edge, a crossed list), there when its handler is given and
disabled while it has nothing to close, and the tab keeps the pill of the
hover while its menu is open. The sheet of a phone gives "Diğerlerini kapat"
and "Tümünü kapat" the same icons. The strip scrolls sideways: an end that
hides tabs fades out, and the current tab stays in view, clear of the fade,
also when the strip narrows. A menu at its end
([`TabsMenu`](navigation.md)) counts the pages that it does not show and opens
them.

| Prop                                                                   | Type / values                                            | Notes                                                                                                                                          |
| ---------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tabs`                                                                 | `PageTab[]`: `id`, `label`, `icon`, `closable`, `pinned` | `closable: false` keeps a tab, such as the home page; `pinned` shows its icon alone (its label is the tooltip and the name for screen readers) |
| `value`, `onValueChange`                                               | `string`, `(id) => void`                                 | controlled: the application navigates                                                                                                          |
| `onClose`                                                              | `(id) => void`                                           | without it no tab can be closed                                                                                                                |
| `onCloseOthers`                                                        | `(id) => void`                                           | "Diğerlerini kapat" in the menu of a tab and in the phone sheet                                                                                |
| `onCloseToRight`                                                       | `(id) => void`                                           | "Sağdakileri kapat" in the menu of a tab: the closable tabs to its right                                                                       |
| `onCloseAll`                                                           | `() => void`                                             | "Tümünü kapat" in the menu of a tab and in the phone sheet                                                                                     |
| `label`                                                                | `string`                                                 | "Açık sayfalar": the list's name and the sheet's title                                                                                         |
| `closeLabel`, `closeOthersLabel`, `closeToRightLabel`, `closeAllLabel` | `string`                                                 | "Kapat", "Diğerlerini kapat", "Sağdakileri kapat", "Tümünü kapat"                                                                              |
| `mobile`                                                               | `boolean`                                                | forces the phone (true) or desktop (false) form                                                                                                |

`tabAfterClose(tabs, closing, current)` gives the tab to show after one
closes: the current one if another closes, else its right neighbour, or its
left one at the end; undefined when none is left.

Phones: one button names the current page and counts the open ones; it opens
a bottom sheet listing them, to switch (the current one checked), to close
one, or to close the others.

## `layout/nav-rail` — `NavRail`, types `NavRailEntry`, `NavRailLink`, `NavRailAction`

The navigation rail, from data: an 80px column of a few main sections, an
icon over a short label, for applications whose menu is too short for the
`Sidebar`. A pill slides to the open section; a section with `children`
opens a panel of its pages beside the rail (on hover with the mouse, on
press, with → and the arrow keys). Inside `AppShell` it takes the
sidebar's place.

```tsx
<AppShell>
  <NavRail
    brand={<Logo />}
    action={{ label: "Yeni başvuru", icon: PlusIcon, onSelect: create }}
    items={[
      { label: "Özet", icon: LayoutDashboardIcon, href: "/" },
      {
        label: "Başvurular",
        icon: InboxIcon,
        href: "/basvurular",
        current: true,
        badge: 12,
        badgeLabel: "12 yeni başvuru",
      },
      {
        label: "Ruhsatlar",
        icon: StampIcon,
        children: [{ label: "İskân", href: "/ruhsat/iskan", description: "Yapı kullanma izni" }],
      },
    ]}
    footerItems={[{ label: "Ayarlar", icon: SettingsIcon, href: "/ayarlar" }]}
    footer={<AccountMenu />}
    linkComponent={RouterLink}
  />
  <AppShellHeader>…</AppShellHeader>
  <AppShellMain>…</AppShellMain>
</AppShell>;
```

| Prop            | Notes                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `items`         | up to seven sections; an entry is a link (`href`) or a panel (`children`, then not a link itself) |
| `footerItems`   | at the bottom, an icon alone named by a tooltip (settings, help)                                  |
| `brand`         | logo mark at the top, as tall as the app bar                                                      |
| `action`        | the main action, a raised tile named by a tooltip; `href` or `onSelect`. Desktop only             |
| `footer`        | under the rail: the account button                                                                |
| `badge`         | a count on the icon, `badgeLabel` for screen readers, `badgeTone` `danger` (default) or `neutral` |
| `linkComponent` | draws the links for a router; takes the props of an `<a>` (define it outside the component)       |
| `mobile`        | forces the phone or desktop presentation (defaults to the shell's)                                |

Rules: labels are one or two short words (they wrap to two lines at most).
A menu with many sections or several levels belongs in the `Sidebar`.

Phones: the bottom tab bar, like `AppShellBottomNav` (it sets `--shell-bottom`
in a shell). Five tabs at most: with more sections, `footerItems` or a
`footer`, the fifth is "Diğer" (`moreLabel`), a sheet with the rest. A
section with pages opens a sheet of them. `brand` and `action` are not
shown: the page's floating button (`PageAction`) carries the action.
