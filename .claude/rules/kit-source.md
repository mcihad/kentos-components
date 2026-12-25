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
- Turkish default texts as overridable props. A new part asks for its own words
  through `useKitWords()` of `../lib/words` (`closeLabel ?? say("Kapat")`) and
  gets their English in `lib/english.ts`; `kit-lint` compares the two. Settled
  words: DESIGN.md §7.
- Controlled API: `value` + `onValueChange` (or Radix's `open` /
  `onOpenChange`); optional uncontrolled `defaultValue`.
- No `"use client"` in `common/`, `layout/`, `charts/`, `lib/` (apps add
  boundaries); no data fetching, routers or app types.
- Look in `lib/` before writing a helper (`ls`, then `rg "export function"`):
  selections, dates, money, files, focus, drags and sizes are there.

One name for one thing in new parts and props. Older parts keep the names they
have, because renaming a prop breaks applications:

| Name                               | Means                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| `tone`                             | what a colour says: `neutral`, `info`, `success`, `warning`, `danger` (not `destructive`, `bad`)  |
| `variant`                          | how a part is drawn: `outline`, `ghost`, …                                                        |
| `loading`                          | its data is on the way                                                                            |
| `pending`                          | the action that it started is still running                                                       |
| `emptyText`, `empty`               | what stands there without records: words, or a node                                               |
| `clearLabel`, `labels`             | one word of the part, or an object with several (not `texts`, `messages`)                         |
| `checked`, `expanded`, `value`     | what is chosen; each with its `default…` and `on…Change`                                          |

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

A box that scrolls (`overflow-*-auto`, `-scroll`) is positioned, by `relative`
where nothing else does it (`kit-lint`: `scroll-box`). Otherwise what is
absolutely positioned in it, such as a hidden text, does not belong to it
(DESIGN.md M7). So is a box that cuts off (`truncate`, `overflow-hidden`), where
a hidden text can stand beyond its edge.

The package declares only CSS as having side effects. A setup written as a
bare statement beside a re-export is dropped from production builds: do it in
the code that makes the export (see `lib/echarts.ts`).

A heavy optional library has one file that imports it, loaded by `import()` on
first use: `lib/echarts.ts`, `lib/pdf.ts` (pdf.js), `lib/map.ts` (`ol`).

Every control is drawn at rest, under the pointer, with the keyboard's focus,
pressed, disabled, wrong (`aria-invalid`) and read-only, in light and dark. What
only a fill tells needs help in forced colours: a state an outline, a dot
`forced-colors:bg-[CanvasText]`, a swatch `forced-color-adjust-none`.

A control for a form takes the `id`, `aria-invalid` and `aria-describedby` that
a `Field` hands down and puts them on the element that gets the focus (`ariaOn`,
`idRefs` of `../lib/utils`), and its frame turns red by them. Add it to the list
in `common/field.test.tsx`, which holds every control to that. A value that is
typed and may be none for a while goes through `lib/typed-value`: a form never
stores something else than its field shows. Whoever takes the focus away gives
it back: a layer with `lib/focus-return`, a bar or a row that goes with
`focusPlace`.

Tests: pure logic (`lib/`, helpers such as `pageWindow`, `mobileLayout`) gets
a colocated `*.test.ts(x)` (vitest). Run `pnpm test`.

When an export is added or changed: update `docs/components/<area>.md`,
`docs/catalog.md` and the showcase demo in the same change, and
`CHANGELOG.md` under "Unreleased" when an application notices it.
