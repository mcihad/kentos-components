# Design tokens

Defined in `packages/components/src/styles/tokens.css` as CSS custom
properties, in layers:

1. **Palette ramps** — raw colours, `--<ramp>-<step>` with ramps `navy`
   (brand), `teal`, `neutral` (cool grey, `0`–`950`), `green`, `amber`, `red`,
   `violet` and steps `50, 100, … 900, 950`. Generated in OKLCH for even
   perceptual steps, written as sRGB hex. **Only token definitions use
   ramps.** Plus `--chrome-*` (dark-mode surfaces), `--tint-900` /
   `--tint-950` (the accent's darkest steps) and categorical chart colours
   `--cat-1` … `--cat-8`.
2. **Semantic tokens** — what components read (below).
3. **Theme scopes** — classes on `<html>` that redefine semantic tokens:
   `.dark`, `.font-*`, `.textsize-*`, `.density-*`, `.radius-*`, `.accent-*`, `.elevation-*`.
4. **Bridge** — shadcn names (`--background`, `--primary`, …) mapped to
   semantic tokens, exposed to Tailwind with `@theme inline` as
   `bg-background`, `text-primary`, `border-border`, ….

## Accent tint

The accent (`.accent-*`) sets the brand tokens and `--tint-900` /
`--tint-950`. Everything that used to be navy-tinted derives from the tint:
shadows and scrollbars (`color-mix(in oklab, var(--tint-900) N%,
transparent)`), the dialog overlay, the tooltip, light-mode headings
(`--text-strong`) and, in dark mode, the whole `--chrome-*` ramp (rebuilt
from the tint for non-navy accents). Never hardcode a navy rgb value: mix the
tint instead, or the accent will stop at the sidebar.

## Semantic colours

| Token                                                                      | Use                                                                     | Tailwind                                                                   |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `--surface-page`                                                           | grey page background                                                    | `bg-background`, `bg-page`                                                 |
| `--surface-card`                                                           | cards, popovers                                                         | `bg-card`, `card` utility                                                  |
| `--surface-muted`                                                          | quiet fills (segmented track, empty-state icon)                         | `bg-muted`                                                                 |
| `--surface-sunken`                                                         | code boxes, footers                                                     | `bg-sunken`                                                                |
| `--surface-hover`                                                          | hovered rows and items                                                  | `bg-accent` / `bg-(--surface-hover)`                                       |
| `--surface-selected`                                                       | selected item                                                           | `bg-selected`                                                              |
| `--surface-brand-subtle`                                                   | brand-tinted fill                                                       | `bg-brand-subtle`                                                          |
| `--text-strong`                                                            | headings                                                                | `text-strong`                                                              |
| `--text-body`                                                              | body text                                                               | `text-foreground`                                                          |
| `--text-muted`                                                             | secondary text                                                          | `text-muted-foreground`                                                    |
| `--text-subtle`                                                            | faint text (still ≥ 4.5:1 on cards)                                     | `text-subtle`                                                              |
| `--text-link`, `--text-link-hover`                                         | links                                                                   | `text-link`, `hover:text-link-hover`                                       |
| `--text-brand`                                                             | brand-coloured text (readable in both modes)                            | `text-brand-ink`                                                           |
| `--brand-bg`, `--brand-bg-hover`, `--brand-bg-active`, `--brand-fg`        | primary fills in their states, and their text                           | `bg-primary text-primary-foreground hover:bg-(--brand-bg-hover)`           |
| `--brand-soft-{bg,bg-hover,bg-active,border}`                              | the quiet fill of an action beside the primary one, with `--text-brand` | `Button variant="soft"`                                                    |
| `--danger-bg`, `--danger-bg-hover`, `--danger-bg-active`                   | the fill of a button that deletes                                       | `bg-(--danger-bg) text-(--danger-fg)`                                      |
| `--border-subtle`, `--border-default`, `--border-strong`, `--border-brand` | borders                                                                 | `border-border`, `border-input`, `border-border-strong`                    |
| `--danger-ink`, `--danger-fg`                                              | destructive actions                                                     | `text-destructive`, `bg-destructive`                                       |
| `--status-{success,warning,danger,info,neutral}-{bg,fg,border}`            | alerts, badges, banners                                                 | `bg-status-warning-bg text-status-warning-fg border-status-warning-border` |
| `--tag-{gray,red,orange,amber,green,teal,blue,indigo,purple,pink}`         | the tone of a tag that people colour, for a dot                         | `bg-(--tag-red)`; a whole tag: the `tag-tone` utility                      |
| `--focus-ring`, `--focus-shadow`                                           | focus indication: a 2px line (3:1) in a halo                            | `focus-visible:shadow-(--focus-shadow)`                                    |
| `--focus-shadow-bordered`                                                  | the same line, half of it the control's border                          | with `focus-visible:border-(--input-border-focus)`: fields, check boxes    |
| `--focus-shadow-inset`                                                     | the same line inside, where a box cuts it off; also on a filled control | `focus-visible:shadow-(--focus-shadow-inset)`: rows, scrolling areas       |
| `--selection-bg`, `--selection-text`                                       | selected text                                                           | set once for the whole page in `tokens.css`                                |
| `--chart-seq-1` … `--chart-seq-5`                                          | one hue, faint to strong, for magnitude charts                          | read by `lib/chart-theme` (`theme.sequence`)                               |
| `--media-{backdrop,scrim,control,control-hover,fg,fg-muted,border,ring}`   | photo viewer, dark in both modes                                        | `bg-(--media-backdrop) text-(--media-fg)`                                  |

Rules:

- Coloured **text** uses an `*-fg` or `*-ink` token (contrast 4.5:1), never a
  fill colour: `text-primary` is a fill colour and too dark on dark
  surfaces; use `text-brand-ink` or `text-link`.
- Do not use palette ramps in components; if no token fits, add a semantic
  token (light and `.dark` values) to `tokens.css` and document it here.

## Sizes and motion

| Token                                                                                     | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--control-h-sm`, `--control-h-md`, `--control-h-lg`                                      | control heights: density sets the base (standard 28/32/38px, compact 24/28/34, roomy 30/36/42), `--touch-min` is the floor (36/40/44px on a coarse pointer)                                                                                                                                                                                                                                                                              |
| `--touch-min`                                                                             | the touch floor: `0px` on a fine pointer, `2.5rem` under `@media (pointer: coarse)`, at any width; do not override it per density; use it for a hit area or minimum size of your own: `min-h-(--touch-min)`                                                                                                                                                                                                                              |
| `--control-px-sm`, `--control-px-md`, `--control-px-lg`                                   | control horizontal padding                                                                                                                                                                                                                                                                                                                                                                                                               |
| `--row-h`                                                                                 | table row height: 2.5rem at standard, 2.125rem compact (at least `--touch-min`), 2.75rem roomy; in rem, so it grows with the text size. A cell with a line of text, a badge, or a picture of up to 1.5rem does not raise it                                                                                                                                                                                                              |
| `--topbar-h`, `--sidebar-w`, `--sidebar-w-collapsed`                                      | application shell (app bar and sidebar top 52px at standard, 48px compact, 60px roomy)                                                                                                                                                                                                                                                                                                                                                   |
| `--page-tab-h`                                                                            | the open pages in the app bar (`PageTabs`) and the corner of `AppShellPageActions`: 38px at standard, 34px compact, 42px roomy, at least `--touch-min`, whatever the height of the app bar                                                                                                                                                                                                                                               |
| `--frame-r`                                                                               | the round corners between the dark frame and the light page (the open tab of `PageTabs`, `AppShellPageActions`, the corner of the page): a little rounder than a card, 2px more than `--radius-lg` and at most twice as much, so a whole number of pixels in every choice of corners                                                                                                                                                     |
| `--scrollbar-w`                                                                           | how wide a scroll bar is, set on `<html>` by `AppShell` and `WindowDialog` (`lib/scrollbar`): `0px` where it lies over the content                                                                                                                                                                                                                                                                                                       |
| `--topbar-shadow`, `--bottom-nav-shadow`                                                  | the light shadow under the app bar and over the phone tab bar: accent-tinted, stronger with `elevation-raised`, none with `elevation-flat`, black in dark mode                                                                                                                                                                                                                                                                           |
| `--footer-h`                                                                              | footer height shared by the sidebar footer and page footers                                                                                                                                                                                                                                                                                                                                                                              |
| `--gutter`, `--card-p`, `--panel-p`, `--content-max-wide`                                 | page gutters, card inset, the inset of dialogs, drawers and sheets (a little more than `--card-p`), max content width beside an open sidebar (a collapsed one adds what it gave up)                                                                                                                                                                                                                                                      |
| `--field-gap`, `--form-gap`, `--section-gap`                                              | space by density, in rem: inside a field, between fields (`grid gap-(--form-gap)`), between the sections and cards of a page (`gap-(--section-gap)`); standard 4/12/16px, compact 2/8/12, roomy 6/20/24                                                                                                                                                                                                                                  |
| `--card-bg`, `--card-border-color`, `--card-radius`, `--card-shadow`                      | the `card` utility (elevation-dependent)                                                                                                                                                                                                                                                                                                                                                                                                 |
| `--border-w`, `--border-w-focus`, `--ring-w`, `--ring-offset`                             | strokes: 1px, 2px; how far the ring of the focus reaches; the gap of an outline                                                                                                                                                                                                                                                                                                                                                          |
| `--duration-sheet`, `--ease-sheet`                                                        | bottom sheet and FAB motion (1ms under `prefers-reduced-motion`)                                                                                                                                                                                                                                                                                                                                                                         |
| `--duration-fast`, `--duration-base`, `--duration-panel`, `--ease-out`, `--ease-entrance` | motion (zero under `prefers-reduced-motion`; `animate-in` and `animate-out` then take 1ms, whatever duration they ask for); a `transition-*` without a duration takes `--duration-fast`                                                                                                                                                                                                                                                  |
| `--tracking-tight`, `--tracking-caps`                                                     | letter spacing for headings and caps labels                                                                                                                                                                                                                                                                                                                                                                                              |
| `--table-header-bg`, `--table-row-hover`                                                  | the light band behind table column labels; the row hover                                                                                                                                                                                                                                                                                                                                                                                 |
| `--table-entry-bg`, `--table-entry-head-bg`                                               | the tint of a column that people type into (`common/entry-table`), and that of its header                                                                                                                                                                                                                                                                                                                                                |
| `--table-head-fg`, `--table-head-rule`                                                    | accent-mixed label colour and rule for custom table heads; `DataTable` and `common/table` use muted labels on `--table-header-bg`                                                                                                                                                                                                                                                                                                        |
| `--rating-star`                                                                           | a given star (`common/rating`), drawn with a `--status-warning-solid` line                                                                                                                                                                                                                                                                                                                                                               |
| `--folder-back`, `--folder-front`, `--folder-edge`                                        | the picture of a folder (`common/explorer`), three tones of the brand                                                                                                                                                                                                                                                                                                                                                                    |
| `--folder-ink`                                                                            | a small icon in the colour of the folders beside a name, in light and dark                                                                                                                                                                                                                                                                                                                                                               |
| `--paper`, `--paper-edge`, `--paper-line`, `--paper-shade`, `--paper-tint`, `--paper-ink` | the picture of a page: paper, white in the dark too, and what stands on it                                                                                                                                                                                                                                                                                                                                                               |
| `--tag-fill`, `--tag-fill-hover`, `--tag-line`, `--tag-ink`, `--tag-ink-chroma`           | how the `tag-tone` utility makes a tag from its tone: how much of it is in the fill (and the hovered one) and the line, and how light and how colourful the text is; 4.5:1 for every colour, in light and dark                                                                                                                                                                                                                           |
| `--choice-off`, `--choice-off-hover`                                                      | an unticked check box or radio button, a switch that is off: 3:1 on every surface                                                                                                                                                                                                                                                                                                                                                        |
| `--sidebar-*`, `--topbar-*`, `--table-*`, `--tabs-*`, `--tooltip-*`, `--input-*`          | component-specific tokens (`--sidebar-tree-line`: tree menu connectors, mixed from the rail in light and dark; `--sidebar-danger`: the rail's dot for a danger badge; `--input-hover`: a hovered control on a field's surface, which `--surface-hover` matches in dark mode; `--input-chip-bg`: a chosen value as a chip in its field; `--input-border-invalid`, `--input-bg-invalid`: a wrong field, softly red until it has the focus) |

Use them through Tailwind's arbitrary-value syntax: `h-(--control-h-md)`,
`px-(--gutter)`, `duration-(--duration-fast)`.

## Type

- Families: `--font-family-sans` (`--font-stack-jakarta` by default;
  `--font-stack-inter` / `--font-stack-plex` via `.font-inter` /
  `.font-plex`) and `--font-family-mono` (`--font-stack-mono-jetbrains` by
  default; Fira Code, IBM Plex Mono or the system's monospace via `.mono-fira`
  / `.mono-plex` / `.mono-system`) → `font-sans`, `font-mono`. `fonts.css` imports Fontsource's variable-font stylesheets,
  whose family names end in "Variable"; refer to the stacks, never to a
  family name, so a renamed or self-hosted font changes in one place. Monospace is for code and
  identifiers only; ligatures are off for code.
- Scale (`@theme`): `text-2xs` 12px, `text-xs` 13px, `text-sm` 14px,
  `text-md` 15px (body), `text-base` 16px, `text-lg` 18px, `text-xl` 20px,
  `text-2xl` 24px, `text-3xl` 30px, each with its line height. Nothing
  readable below `text-2xs`; no `text-[Npx]`. The sizes follow the root
  font size (`textsize-*` scopes); `text-tab` (tab bar labels) stays at
  12px at most so five labels share a phone's width.
- Figures in tables and stats: `tabular` utility (tabular numerals).

## Radii and shadows

`--radius-xs` 3px … `--radius-2xl` 20px (`rounded-*`), redefined by the
`.radius-*` scopes; `--radius` (controls) is `--radius-md`. Shadows
`--shadow-xs` … `--shadow-xl` are tinted with the accent (`--tint-900`) and
defined once, in `@theme static`, which emits them for `var()` readers too;
the `.elevation-*` scopes redefine them; dark mode has its own, in black. The
focus ring (`--shadow-focus`, for danger `--shadow-focus-danger`; both with a
`-bordered` form) is a line in `--focus-ring` (`--danger-ink`) as wide as
`--border-w-focus`, in a halo that reaches `--ring-w`, so it follows the accent.
A box that scrolls keeps `--ring-w` of room around what can have the focus.

## Dark surfaces

Dark mode layers `--chrome-*`: 900 the page, 800 cards and bars, 700 quiet
fills and fields, 600 selection. The steps have fixed OKLCH lightness
(0.165, 0.218, 0.258, 0.298, 0.345, 0.39), so a card stands clear of the
page; each accent repeats them in its own hue (`.dark.accent-*`). Text
tokens keep 4.5:1 up to `--chrome-600`.

## The institution's colour

`--brand-seed` is the one colour of `brandColor` / `setBrandColor`
([theming.md](theming.md#the-institutions-colour-defaults-and-choices)). Only
`.accent-brand` reads it and derives the tokens of an accent; components use
those, never the seed.

## Contrast

`styles/contrast.test.ts` works out every accent, light and dark, and more than
two hundred institution colours: 4.5:1 for text on its surfaces and on filled
controls at rest, hovered and pressed; 3:1 for the focus ring and for what
marks a choice. A new pair of tokens that can meet belongs in its list.

## Utilities

- `card` — the basic surface: card background, border, radius, shadow.
- `tag-tone` — fill, line and text of a tag from one tone:
  `tag-tone [--tag-tone:var(--tag-red)]`; `Badge` does it with `tagColor`.
- `tabular` — tabular numerals.
- `scrollbar-none` — horizontal strips without a visible scrollbar.
- `touch-area` — on a coarse pointer, a positioned control (`relative`,
  `absolute`) smaller than `--touch-min` takes touches around it up to that
  size, and nothing beside it moves.
- `fade-end` — fade out the end of a horizontally scrolling strip.
- `on-dark` — on dark surfaces (sidebar) use the inverse scrollbar colour.

## Theme scopes

| Class on `<html>`                                                                | Effect                                          |
| -------------------------------------------------------------------------------- | ----------------------------------------------- |
| `dark`                                                                           | dark mode (layered navy surfaces)               |
| `font-inter`, `font-plex`                                                        | interface typeface (default Jakarta)            |
| `mono-fira`, `mono-plex`, `mono-system`                                          | code typeface (default JetBrains Mono)          |
| `textsize-small`, `textsize-large`, `textsize-larger`                            | root font size: 87.5% (md and up), 112.5%, 125% |
| `density-compact`, `density-roomy`                                               | control heights, rows, gutters, insets, space   |
| `radius-square`, `radius-tight`, `radius-soft`                                   | corner radii (default moderate)                 |
| `accent-teal`, `accent-violet`, `accent-green`, `accent-amber`, `accent-neutral` | brand colour (default navy)                     |
| `elevation-flat`, `elevation-raised`                                             | card borders/shadows (default bordered)         |

Applications set them only through `lib/theme` (see [theming.md](theming.md)).
