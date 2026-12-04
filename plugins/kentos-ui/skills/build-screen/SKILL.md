---
name: build-screen
description: Build or change a screen, page, form, list or dialog in an application that uses the KentOS kit (@kentos/components), phone first and from kit parts only. Use for any UI work in a KentOS application repository.
argument-hint: "<what the screen does>"
---

# Build a screen with the KentOS kit

Task: `$ARGUMENTS`.

Kit root: `node_modules/@kentos/components/` (inside the kit repository:
`packages/components/`). Its `AGENTS.md` has the rules; do not read the
whole `docs/` folder.

## 1. Plan (phone first)

- Sketch the 360px layout first: one column, main action at the bottom
  (FAB or footer), then what `md:` adds (columns, toolbar, table).
- Pick parts from `docs/catalog.md` ("Choosing" table), or ask the
  `kit-scout` agent ("which component for …?") to keep docs out of your
  context. Typical frame: `AppShell` → `PageWrapper` (title, `PageAction*`)
  → `DataTable` / `Field` + controls / `EmptyState` / `ErrorState`.
- Read `DESIGN.md` §2 (mobile M1–M10) and §4 (page patterns) if the screen
  is new.

## 2. Build

- Imports per file: `@kentos/components/<dir>/<file>`.
- Tokens only (`bg-card`, `text-muted-foreground`, `text-sm`,
  `h-(--control-h-md)`); no hex, palette classes or `text-[Npx]`.
- Every state: loading (`Skeleton` shaped like content), empty
  (`EmptyState` with one action), error (`ErrorState` with retry),
  success (`toast()`); confirmations with `ConfirmDialog` / `dialogs.confirm`.
- Charts: always Apache ECharts through `EChart`
  (`@kentos/components/charts/echart`; the app installs `echarts`). Never
  hand-draw a chart or add another chart library (`DESIGN.md` §9).
- App types stay in the app: map API errors to text, API dates to `Date`,
  in thin wrappers next to the screen.
- Turkish UI text: sentence case, plain verbs ("Kaydet" → "Kaydedildi");
  numbers and dates via `@kentos/components/lib/format`.
- Accessibility: `aria-label` on icon buttons, `Field` labels on every
  control, titles on dialogs and sheets.

## 3. Check

- Type-check and build the app; run its tests.
- View it at 360×800 and desktop width, light and dark (if a browser tool
  is available).
- Report what was built, which kit parts were used, and anything the kit
  lacked (a candidate for the kit, not a local re-implementation).
