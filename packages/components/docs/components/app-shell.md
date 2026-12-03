# Application shell

## `layout/app-shell`

`AppShell`, `AppShellSidebar`, `AppShellBanner`, `AppShellHeader`,
`AppShellMenuButton`, `AppShellBrand`, `AppShellBreadcrumb`, `AppShellNav`,
`AppShellNavItem`, `AppShellSearch`, `AppShellActions`, `AppShellSpacer`,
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
description is read by screen readers only. On phones the breadcrumb shows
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

| Part                                         | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`                                   | `sidebarStorageKey`, `defaultSidebarCollapsed`, `sidebarShortcut` (⌘/Ctrl letter, default "b", `null` off), `mobile` (force), `pageHeader` (`"page"` default: `PageWrapper` draws its header; `"bar"`: the app bar shows where the page is, the page opens with a slim title row and its actions as a toolbar; see above), `height` (a fixed-height box that scrolls inside, for previews), `skipLinkLabel` ("İçeriğe geç"). Fills the window by default; renders the skip link and the sidebar state (`useSidebar`). |
| `AppShellSidebar`                            | The kit `Sidebar` in the `sidebar` area (sticky rail, drawer on phones).                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `AppShellBanner`                             | `tone`: `info`, `warning`, `danger`, `brand`. Above the app bar in the content column.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `AppShellHeader`                             | Sticky app bar, `--topbar-h` tall (60px at standard density, 52 compact, 68 roomy), with a light shadow (`--topbar-shadow`) that follows the elevation choice and the theme: stronger when raised, none when flat.                                                                                                                                                                                                                                                                                                    |
| `AppShellMenuButton`                         | Sidebar present: opens/collapses it. Otherwise, with `AppShellNav`: opens the nav drawer on phones. Neither: renders nothing.                                                                                                                                                                                                                                                                                                                                                                                         |
| `AppShellBrand`                              | `logo`, `title`, `asChild` (home link). Hidden from md up when a sidebar shows the brand. Followed by an `AppShellBreadcrumb`, it shrinks to the logo on phones (the title stays its accessible name).                                                                                                                                                                                                                                                                                                                |
| `AppShellBreadcrumb`                         | `label` ("Konum"), `children`: `ui/breadcrumb` items, the current page last. One line: when it is narrow the pages above shorten first, the current page last. On phones only the last item shows, as the screen's title. After an `AppShellBrand`, start with a `BreadcrumbSeparator` (hidden on phones).                                                                                                                                                                                                            |
| `AppShellNav`, `AppShellNavItem`             | Horizontal navigation in the app bar (underlined current item) for apps without a sidebar; on phones a left drawer with the same items (`drawerHeader`). Items: `icon`, `label`, `active` or `asChild` link with `aria-current`.                                                                                                                                                                                                                                                                                      |
| `AppShellSearch`                             | `placeholder`, `shortcut` ("⌘K", display only), `onClick`. Field-like button on desktop, icon on phones.                                                                                                                                                                                                                                                                                                                                                                                                              |
| `AppShellActions`, `AppShellSpacer`          | Trailing button group; a flexible gap.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `AppShellMain`                               | `#app-main`, the skip link's target; `contained` (default) keeps pages within `--content-max-wide`. A `PageWrapper` inside fills it.                                                                                                                                                                                                                                                                                                                                                                                  |
| `AppShellFooter`                             | Quiet status line under the content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `AppShellBottomNav`, `AppShellBottomNavItem` | Phone tab bar (up to five destinations; items `icon`, `label`, `badge` with `badgeLabel` for screen readers and `badgeTone` (`danger` for counts needing attention, `neutral` for plain totals), `active`/`asChild`), sticky at the bottom; hidden from md up unless `always`. While shown it sets `--shell-bottom`, which `PageFooter` and the page FAB add to their offsets. A light shadow above it (`--bottom-nav-shadow`) follows the elevation choice like the app bar's.                                       |
| `useAppShell()`                              | `has(part)`, `navOpen`, `setNavOpen`, `mobile` (forced layout), `pageHeader`; null outside a shell.                                                                                                                                                                                                                                                                                                                                                                                                                   |
