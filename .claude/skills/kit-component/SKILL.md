---
name: kit-component
description: Add a new component to the KentOS kit or change an existing one end to end (source, showcase demo, docs, catalog, checks). Use for any new export, new prop or variant, or behaviour change in packages/components/src.
argument-hint: "<dir/file> [what to add or change]"
---

# Add or change a kit component

Target: `$ARGUMENTS`. Work through the steps in order; skip only what does
not apply.

## 1. Decide

- Check [catalog.md](../../../packages/components/docs/catalog.md): extend an
  existing component (prop, variant) before adding a sibling.
- Kit or app? Kit only if two applications need it and it knows no API,
  router or domain (DESIGN.md §6). Otherwise build it in the app.
- Folder: `ui/` shadcn primitive · `common/` composite · `layout/` app frame
  · `charts/` Apache ECharts only, never a chart written from scratch
  (`.claude/rules/charts.md`) · `lib/` framework-free helper or hook.
- Changing an export's name or props? It is public API: find consumers
  (`rg "@kentos/components/<dir>/<file>"` in `../kentos-izci/web/src` and
  other apps) and update them in the same change.

## 2. Build (phone first)

Start from [templates/component.tsx](templates/component.tsx). Follow the
source rules (loaded with the file) and DESIGN.md §2:

- design the 360px layout first, then `md:`; touch sizes below `md`;
- adaptive overlays via existing parts (`ActionMenu`, `Drawer`, sheets);
- tokens only, Turkish defaults as props, `aria-*` and keyboard support;
- names of props, words and helpers as the source rules say; look in `lib/`
  before writing a helper;
- pure logic in a function with a colocated `*.test.ts`.

## 3. Show it

Add a `Demo` to an area file in `apps/showcase/src/pages/` (see
[templates/demo.tsx](templates/demo.tsx)) and give a new component its own
page in `apps/showcase/src/pages.ts`.

## 4. Document it

- Section in `packages/components/docs/components/<area>.md` from
  [templates/doc-entry.md](templates/doc-entry.md); name every export
  (types too) in backticks.
- One line in `packages/components/docs/catalog.md` (and the "Choosing"
  table if it answers a common need).
- New token: `docs/tokens.md`. New appearance value: `docs/theming.md`.
- A line in `packages/components/CHANGELOG.md` under "Unreleased" when an
  application notices the change; what it must look at comes first.

## 5. Verify

```bash
node scripts/kit-lint.mjs <changed files>   # the edit hook runs this too
pnpm docs:check
pnpm check                                  # before reporting done
```

Then ask the `kit-reviewer` agent to review the diff, fix what it finds,
and report: what changed, the showcase page, any consumer impact.
