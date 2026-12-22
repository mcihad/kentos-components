---
paths:
  - "packages/components/src/**/*.{ts,tsx}"
---

# Kit source rules

Anatomy of a kit component (copy `common/switch-list.tsx` or `common/states.tsx`):

- Named `function` exports, one public concept per file; the file is a public
  entry point (`@kentos/components/<dir>/<file>`), so keep exports stable.
- A one-line JSDoc on every export: what it is and when to use it.
- Props: plain values (`Date`, `number`, `ReactNode`), icons as
  `LucideIcon` / `ComponentType<{ className?: string }>`, `className`
  merged last with `cn()`, native props spread (`...props`) onto the root,
  `data-slot="<name>"` on each part.
- Turkish default texts as overridable props (`closeLabel = "Kapat"`).
- Controlled API: `value` + `onValueChange` (or Radix's `open` /
  `onOpenChange`); optional uncontrolled `defaultValue`.
- No `"use client"` in `common/`, `layout/`, `charts/`, `lib/` (apps add
  boundaries); no data fetching, routers or app types.

Mobile first (DESIGN.md §2): unprefixed classes are the phone; controls use
`h-[max(var(--control-h-md),2.5rem)] md:h-(--control-h-md)`; hover reveals
need `pointer-fine:`; `svh`/`dvh` and safe-area insets; menus and pickers
switch to sheets through `useIsMobile()` from `../lib/use-mobile` (layout
differences: CSS `md:`, not the hook). What can stand in a narrow box on a wide
screen goes by its own width: a container query, or `useIsNarrow`.

Tokens only (`kit-lint` enforces): `bg-card`, `bg-(--surface-muted)`,
`text-muted-foreground`, `text-status-warning-fg`, `rounded-md`,
`shadow-(--shadow-lg)`, `duration-(--duration-fast)`, `text-sm`. Missing a
token? Add a semantic one (see `.claude/rules/styles.md`).

The package declares only CSS as having side effects. A setup written as a
bare statement beside a re-export is dropped from production builds: do it in
the code that makes the export (see `lib/echarts.ts`).

Tests: pure logic (`lib/`, helpers such as `pageWindow`, `mobileLayout`) gets
a colocated `*.test.ts(x)` (vitest). Run `pnpm test`.

When an export is added or changed: update `docs/components/<area>.md`,
`docs/catalog.md` and the showcase demo in the same change.
