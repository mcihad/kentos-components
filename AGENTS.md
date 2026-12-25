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

| Path                              | Content                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/components/src/ui/`     | shadcn/Radix primitives (shadcn code style, not Biome-formatted)                                                                                |
| `packages/components/src/common/` | Composites built from primitives                                                                                                                |
| `packages/components/src/layout/` | `app-shell`, `sidebar`, `page` (the application frame)                                                                                          |
| `packages/components/src/charts/` | `echart` (Apache ECharts); two small SVG charts                                                                                                 |
| `packages/components/src/lib/`    | Framework-free helpers and hooks (`cn`, theme, format, date, …)                                                                                 |
| `packages/components/src/styles/` | `index.css` (apps import this), `tokens.css`, `fonts.css`, `form.css`                                                                           |
| `packages/components/docs/`       | Reference shipped with the package (English)                                                                                                    |
| `apps/showcase/`                  | Vite showcase: one page per component (`src/pages.ts`), live demos with their code                                                              |
| `scripts/`                        | `kit-lint.mjs` (kit rules), `docs-check.mjs` (docs cover the API), `bundle-check.mjs` (built charts draw), `class-check.mjs` (classes have CSS) |
| `plugins/kentos-ui/`              | Claude Code plugin for application repos (skill + agent)                                                                                        |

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
10. **Maps are OpenLayers**, behind `common/map-view`: import `ol` only in
    `lib/map.ts` (`kit-lint`).

## Commands

```bash
pnpm install       # once; also installs the pre-commit hook (scripts/install-hooks.mjs)
pnpm dev           # showcase on http://localhost:5320
pnpm check         # biome + kit-lint, docs-check, typecheck, tests, showcase build, bundle-check, class-check
pnpm format        # biome --write
node scripts/kit-lint.mjs <file>   # kit rules for one file (also run by the Claude Code edit hook)

# Browser tests (Playwright, apps/showcase/e2e; not part of pnpm check)
pnpm test:e2e              # everything below; starts the showcase on :5320 unless one already runs there
pnpm test:visual           # screenshot of every Demo card, phone light/dark and desktop, against baselines; no doubled frame, covered corner or cut letter (e2e/frames.ts)
pnpm test:visual:update    # record or accept baselines (e2e/snapshots/<project>/<page>-<section>.png, not committed: record them once per machine)
pnpm test:a11y             # on every page: axe (WCAG 2 A/AA; known findings live in e2e/a11y-known.ts), and that every kind of control on it shows its focus, all around (e2e/focus.ts)
pnpm test:interactions     # touch, keyboard, drag and drop, sheets in a real browser
```

Two more specs run with `pnpm test:e2e`: `speed.spec.ts` counts the elements
that an interaction styles again on a large page, and `room.spec.ts` looks for
text and controls that are cut off, covered or broken in the middle of a word,
and for boxes that scroll without the hidden texts in them, on a desktop, on a
tablet beside the menu, and on a phone with the largest text.

Each commit runs the fast part of `pnpm check` over what it carries
(`scripts/pre-commit.mjs`): Biome and kit-lint on the staged files and
docs-check, in about a second. Never skip it with `--no-verify`: fix what it
reports, or run `pnpm format`, and commit again. `pnpm check` still runs
before a push, for the typecheck, the tests, and the build; GitHub runs it again
for every pull request and every push to `master`
([check workflow](.github/workflows/check.yml)).

The browser tests use the system Google Chrome (`channel: "chrome"`). On a
machine without it run `pnpm exec playwright install chromium` and remove the
`channel` lines in `e2e/playwright.config.ts` and `e2e/support.ts`. A second
checkout can run beside the first with `E2E_PORT=5340 pnpm test:e2e`. Pages are
found from the menu in the DOM, so a new showcase page is covered without
touching the tests. Chrome drops what is on its way when the network of the
computer changes, as with each container that Docker starts: `openPage` loads
such a page again. Add a real-browser test to `e2e/interactions.spec.ts` when
a component's behaviour depends on touch, focus or the browser (a unit test
cannot see it). A test takes the same path on every computer: Chrome has some
APIs on some systems only, such as `BarcodeDetector` on Android and macOS, so
the test brings its own. `touchPath` lets the finger rest before it lifts, as
one that puts something down does; `"flick"` is for a swipe, after which Chrome
swallows a tap for a quarter of a second. Where two parts of one colour meet on
a base of another, such as a dark header on a white panel, the base shines
through as a thin line on screens at 125 or 150 %, which the pictures at 100 %
do not show: draw one surface, or let one part reach over the other, and add
the place to `e2e/seams.spec.ts`. A part that stays in place while others
scroll covers a line that it only meets in the same way, as the first columns
of a table did with the line under the rows. What reaches over others holds no
text: a text in a layer of its own (`isolate`, a z-index above such a part)
loses its sharp edges on a screen at 100 %. A curve that runs into a straight
side is the round corner of a box, or the shadow around one, never a gradient:
Chrome puts a box on whole pixels, but not what it paints in it, and the curve
stands a pixel beside the side. Look at such a place with every choice of
corners (`radius-*`) and at a real zoom, which `--force-device-scale-factor`
gives and the `deviceScaleFactor` of a test does not. The tests hide scroll
bars, so what must not move is tested with them in `e2e/still.spec.ts`.

## Releasing

`packages/components` is published to npm as `@mcihad/kentos-components`
(applications alias it to `@kentos/components`; the showcase does the same
with `workspace:@mcihad/kentos-components@*`). To release, raise `version` in
`packages/components/package.json` and in `docs/integration.md`, name
"Unreleased" in [CHANGELOG.md](packages/components/CHANGELOG.md) after it with
the date (`docs-check` compares the three), and push the commit to `master`. The
[publish workflow](.github/workflows/publish.yml) skips versions already on
npm. For a new version it runs `pnpm check` and publishes with provenance
using the package's GitHub Actions trusted publisher for `publish.yml`.
Pushing a matching `v<version>` tag also triggers the workflow.
`pnpm pack:check` lists what the tarball holds; `pnpm release`
publishes from this machine without provenance (needs `npm login` as the npm
user `mcihad`, who owns the scope). Only on an explicit request from the user.

## Definition of done

- `pnpm check` is green.
- The showcase shows the change in light and dark mode, at 360px and
  desktop width.
- `pnpm test:e2e` passes for UI changes; when a visual change is intended,
  record the new baselines with `pnpm test:visual:update` and look at them.
- Docs and catalog describe it, and the changelog when an application notices
  it; exports are stable or consumers updated
  (izci: `pnpm -C web components:sync && pnpm -C web typecheck && pnpm -C web build`,
  which enforces its 200 KB first-load budget).
