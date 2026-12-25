# @kentos/components — guide for agents using the kit

The KentOS design system: React 19 + Tailwind CSS v4 components on Radix,
shipped as TypeScript source. Paths below are relative to this file (in an
application: `node_modules/@kentos/components/`).

## Find before you build

1. [docs/catalog.md](docs/catalog.md): every module in one line plus a
   "need → component" table. Read it instead of browsing `src/`.
2. Then only the one area file it links (`docs/components/<area>.md`) for
   props and examples. Do not read the whole `docs/` folder.
3. Designing a screen: [DESIGN.md](DESIGN.md) (mobile-first rules M1–M10,
   page patterns, copy). Tokens: [docs/tokens.md](docs/tokens.md).
   Wiring a new app: [docs/integration.md](docs/integration.md).
4. Moving to a newer version: [CHANGELOG.md](CHANGELOG.md), "Look at this when
   you update".

## Rules when using the kit

- Import per file: `import { Button } from "@kentos/components/ui/button"`.
  No barrel, no deep `src/` paths.
- Build screens from kit parts: `AppShell` → `PageWrapper` → `DataTable` /
  `Field` / `EmptyState`. Do not re-create a component the catalog has; wrap
  it in the app when you need app types (map API errors to `ErrorState`'s
  `message`, API series to `Point[]`).
- **Charts are Apache ECharts** through `EChart` (`charts/echart`; the app
  installs `echarts`). Never hand-draw a chart and never add another chart
  library ([docs/components/charts.md](docs/components/charts.md),
  DESIGN.md §9).
- **Maps** through `MapView` (`common/map-view`; the app installs `ol`); do not
  import `ol` for what it shows ([docs/components/maps.md](docs/components/maps.md)).
- Style with tokens only: `bg-card`, `text-muted-foreground`,
  `text-status-danger-fg`, `h-(--control-h-md)`, `text-sm`. No hex colours,
  no `text-[13px]`, no Tailwind palette (`bg-blue-500`), no palette ramps
  (`--navy-700`). The user's appearance choices must keep working.
- Mobile first: unprefixed classes are the phone; `md:` and up enhance.
  Use the adaptive components (sheets, FAB, table lists) rather than
  hiding things on phones. Check 360px wide.
- Interface text is Turkish (sentence case, plain verbs); code is English.
  Numbers and dates through `lib/format` / `lib/date`.
- Accessibility: icon-only buttons get `aria-label`; dialogs and sheets get
  a title (`sr-only` if hidden); never colour alone.
- Ask with `ConfirmDialog` / `dialogs.confirm`, report with `toast()`;
  never `window.alert/confirm/prompt`.
- Mount once at the root: `TooltipProvider`, `Toaster`, and
  `configureAppearance({ storageKey })` with `public/theme-init.js`; the
  institution's colour is its `brandColor` ([theming.md](docs/theming.md)),
  never a stylesheet of the application.

## When the kit lacks something

Compose it in the app from kit parts first. If two applications need it,
propose it for the kit (repository `kentos-components`; follow its
`AGENTS.md`). Never patch files inside `node_modules`.
