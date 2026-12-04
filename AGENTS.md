# AGENTS.md — kentos-components

The KentOS design system: one package, `@kentos/components` (tokens and theme
scopes in Tailwind CSS v4, shadcn/ui primitives on Radix, composites, the
application shell, Apache ECharts charts, Turkish formatting), shipped as TypeScript source,
plus its showcase. This file is for agents working **on** the kit; using it
in an application: [packages/components/AGENTS.md](packages/components/AGENTS.md).

## Read only what the task needs

| Task                             | Read                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| Any visual or UX decision        | [DESIGN.md](packages/components/DESIGN.md) (mobile-first rules M1–M10)                             |
| Find a component, its props      | [catalog.md](packages/components/docs/catalog.md), then one `docs/components/<area>.md`            |
| Add or change a component        | [kit-component skill](.claude/skills/kit-component/SKILL.md) (procedure and templates)             |
| Check a component on phones      | [mobile-audit skill](.claude/skills/mobile-audit/SKILL.md)                                         |
| Draw or change a chart           | DESIGN.md §9, [charts.md](packages/components/docs/components/charts.md)                           |
| Tokens, appearance scopes        | [tokens.md](packages/components/docs/tokens.md), [theming.md](packages/components/docs/theming.md) |
| How applications consume the kit | [integration.md](packages/components/docs/integration.md)                                          |

Scoped rules for the files you edit live in `.claude/rules/` (Claude Code
loads the matching one automatically; other agents read it by area):
`kit-source.md` (src/), `ui-primitives.md` (src/ui/), `styles.md` (tokens,
theme), `charts.md` (charts), `showcase.md` (apps/showcase), `docs.md` (docs,
guides).

Do not read whole folders or `pnpm-lock.yaml`; search with `rg` and open the
one file you need.

## Map

| Path                              | Content                                                                                                   |
| --------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `packages/components/src/ui/`     | shadcn/Radix primitives (shadcn code style, not Biome-formatted)                                          |
| `packages/components/src/common/` | Composites built from primitives                                                                          |
| `packages/components/src/layout/` | `app-shell`, `sidebar`, `page` (the application frame)                                                    |
| `packages/components/src/charts/` | `echart` (Apache ECharts); two small SVG charts                                                           |
| `packages/components/src/lib/`    | Framework-free helpers and hooks (`cn`, theme, format, date, …)                                           |
| `packages/components/src/styles/` | `index.css` (apps import this), `tokens.css`, `fonts.css`                                                 |
| `packages/components/docs/`       | Reference shipped with the package (English)                                                              |
| `apps/showcase/`                  | Vite showcase: one page per area, live demos with their code                                              |
| `scripts/`                        | `kit-lint.mjs` (kit rules), `docs-check.mjs` (docs cover the API), `bundle-check.mjs` (built charts draw) |
| `plugins/kentos-ui/`              | Claude Code plugin for application repos (skill + agent)                                                  |

## Absolute rules

1. **Language.** Interface text is Turkish; code, comments, docs and commit
   messages are English.
2. **Relative imports inside the package** (`../lib/utils`), never `@/` or
   `@kentos/components/…`: consumers compile the source.
3. **Tokens, not values.** Colours, sizes, radii, shadows, type come from
   tokens (`bg-card`, `text-muted-foreground`, `h-(--control-h-md)`,
   `text-sm`). No hex, no `text-[13px]`, no Tailwind palette, no ramps
   (`--navy-700`) outside `tokens.css`.
4. **Mobile first.** Unprefixed classes are the 360px phone; `md:` and up
   enhance (DESIGN.md §2).
5. **No application knowledge.** No API types, routers or data fetching;
   components take plain values (`Date`, `number`, `ReactNode`).
6. **Stable public API.** Every file is an entry point
   (`@kentos/components/<dir>/<file>`). Renaming or removing an export breaks
   consumers (izci `kentos-izci/web/src`, ihale-ecrimisil): update them in the
   same change and say so in the commit.
7. **Code, demo and docs move together.** A new or changed export gets a
   showcase demo and its entry in `docs/components/<area>.md` and
   `docs/catalog.md`; `pnpm docs:check` enforces coverage.
8. **Accessibility.** Keep Radix semantics; icon-only buttons need
   `aria-label`; dialogs and sheets need a title; text ≥ 12px; text contrast
   4.5:1 with the `*-fg` / `*-ink` tokens.
9. **Charts are Apache ECharts.** Never write a chart from scratch (SVG,
   canvas or CSS) and add no other chart library: draw with `charts/echart`
   (`EChart`) and import `echarts` only in `lib/echarts.ts`. `stacked-bars`
   and `sparkline` are old, small exceptions: do not extend them or add more
   (DESIGN.md §9, `kit-lint`).

## Commands

```bash
pnpm install       # once
pnpm dev           # showcase on http://localhost:5320
pnpm check         # biome + kit-lint, docs-check, typecheck, tests, showcase build, bundle-check
pnpm format        # biome --write
node scripts/kit-lint.mjs <file>   # kit rules for one file (also run by the Claude Code edit hook)
```

## Definition of done

- `pnpm check` is green.
- The showcase shows the change in light and dark mode, at 360px and
  desktop width.
- Docs and catalog describe it; exports are stable or consumers updated
  (izci: `pnpm -C web components:sync && pnpm -C web typecheck && pnpm -C web build`,
  which enforces its 200 KB first-load budget).
