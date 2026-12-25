---
name: mobile-audit
description: Audit a KentOS kit component, showcase page or application screen for phone-first behaviour (DESIGN.md M1–M10) and fix what fails. Use when asked to make something mobile friendly, check it on phones, or before releasing a layout change.
argument-hint: "<file or component name> [--report-only]"
context: fork
---

# Mobile-first audit

Target: `$ARGUMENTS`. Read the target file and only the kit parts it uses
(catalog: `packages/components/docs/catalog.md`). The rules are in
`packages/components/DESIGN.md` §2; cite them by number.

## Check

| Rule | Look for                                                                                                                                                                                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1   | Desktop-first classes patched with `max-md:`; fixed widths (`w-[600px]`, `min-w-*`) without a phone value                                                                                                                             |
| M2   | Interactive elements under 40px (36px for `sm`) below `md`; `size="xs"`/`icon-xs` as main phone targets; icon targets without hit area                                                                                                |
| M3   | `opacity-0 group-hover:` without `pointer-fine:`; essential text only in `title` or tooltips                                                                                                                                          |
| M4   | Custom inputs with text under 16px below `md`                                                                                                                                                                                         |
| M5   | `Popover`/`DropdownMenu`/side `Sheet` used where `ActionMenu`/`Combobox`/`DatePicker`/`Drawer` adapt; wide tables without `DataTable` mobile roles or a card list; `sm:`/`md:` columns in what can stand in a drawer or beside a menu |
| M6   | `vh`, `h-screen`; fixed/sticky bottom elements without `env(safe-area-inset-bottom)`; bottom sheets not using `lib/sheet-viewport`                                                                                                    |
| M7   | Content wider than 360px; horizontal strips without `relative overflow-x-auto scrollbar-none`; nowrap text without `truncate`/`min-w-0`                                                                                               |
| M8   | Main phone action out of thumb reach (top-right only); more than five bottom-nav items                                                                                                                                                |
| M9   | Gesture-only actions (swipe, long-press) without a button                                                                                                                                                                             |
| M10  | Animating layout properties (`height`, `top`, `width`); long lists not virtualised; content shifting on load                                                                                                                          |

`node scripts/kit-lint.mjs <file>` catches the mechanical part (vh, colours,
sizes); the rest needs reading. If a browser tool is available, also open the
showcase (`pnpm dev`, http://localhost:5320) at 360×800 and 390×844. What is
cut off or covered with large text, or beside a menu on a tablet, is found by
`pnpm test:e2e room.spec.ts -g "shows <page>"`.

## Fix

Unless `--report-only`: fix failures in place with the kit's own patterns
(touch-size classes from `ui/button.tsx`, `pointer-fine:` reveals, adaptive
components). Keep public props stable. Then run
`node scripts/kit-lint.mjs <files>` and `pnpm typecheck`.

## Report

Return at most 15 lines: `file:line — M<n> — problem — fixed | open`, then
anything that needs a design decision.
