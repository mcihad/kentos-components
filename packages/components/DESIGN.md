# KentOS design

The visual language and interaction rules of KentOS applications: what to
build and why. Values live in `src/styles/tokens.css` (reference:
[docs/tokens.md](docs/tokens.md)); components in
[docs/catalog.md](docs/catalog.md). Rules here are numbered so reviews can
cite them ("breaks M3").

## 1. Character

Municipal and administrative software used all day, on office desktops and
in the field on phones. Calm, dense but readable, trustworthy. The interface
recedes; the user's records and next action stand out.

1. **One primary action per view.** One `variant="default"` button (or FAB);
   everything else is secondary, outline or ghost.
2. **Accent means "act here".** Brand colour marks the primary action,
   selection, focus and links, nothing decorative. The user picks the
   accent; never assume navy.
3. **Honest states.** Every view designs its loading, empty, error and
   success states. No silent failures, no spinners without a reason.
4. **Turkish, plainly.** Interface copy is Turkish, sentence case, plain
   verbs (§7).
5. **The user's appearance wins.** Mode, typeface, text size, density,
   corners, accent and elevation are user choices applied by token scopes;
   components never fix what a scope controls.

## 2. Mobile first (M)

Every component and page is designed for a 360px phone first, then
enhanced. `md` (768px) is the single phone/desktop switch (`lib/use-mobile`).

- **M1 Base = phone.** Unprefixed classes describe the phone; `sm:` `md:`
  `lg:` add space and columns. A desktop-only layout with `max-md:` patches
  is a smell; use `max-*` only for small overrides.
- **M2 Touch targets.** Touch is a pointer, not a width: an iPad is 820px
  wide and has fingers. Below `md` and on every `pointer: coarse` screen,
  controls are touch size whatever the density: default 40px, `sm` 36px, `lg`
  44px; bottom nav and FAB 56px. Heights come from the tokens, which carry the
  floor: `--touch-min` (0 on a fine pointer, 2.5rem on a coarse one) lifts
  `--control-h-sm/md/lg` (`docs/tokens.md`), so `md:h-(--control-h-md)` is
  already 40px on a tablet. Write `h-[max(var(--control-h-md),2.5rem)]
  md:h-(--control-h-md)` as `Button` does (the `max()` keeps a narrowed
  desktop window phone-sized); a fixed `md:h-8` on something a finger presses
  stays 32px on a tablet: take the token (`md:h-(--control-h-sm)`), or
  `md:h-[max(var(--control-h-sm),2rem)]` to keep a smaller desktop size.
  `xs` / `icon-xs` (24px) are not standalone touch targets. Small
  visuals (the × of a chip, a clear button, a tab) extend their hit area to
  40px, not their look: `relative touch-area` measures it from the visible
  size; where it may grow one way only, `relative after:absolute
  after:content-[''] after:inset-x-0 md:pointer-coarse:after:-inset-y-N`. The
  parent must not clip it (`overflow-visible`). Keep 8px between targets.
- **M3 No hover-only affordances.** Anything revealed on hover is always
  visible on touch: hide it only with `pointer-fine:opacity-0` plus a
  `group-hover`/`focus-within` reveal. Tooltips never carry essential text;
  tooltips on non-controls (avatars, times) use `openOnTap`. The one that
  says why a button is off opens on a tap too (`DisabledReason`). `HoverCard`
  only previews what its link opens.
- **M4 Inputs at 16px on phones** (iOS zooms below it); the kit's inputs do
  this. `textsize-small` applies from `md` only.
- **M5 Adapt, don't shrink.** On phones, popovers and dropdowns become
  bottom sheets (`ActionMenu`, `Select`, `Combobox`, `DatePicker`, `Drawer`,
  `ToolbarMenu` with `entries` do it),
  a form's `WindowDialog` too, side panels become sheets, tables become lists (`DataTable` `mobile`
  roles), page actions become a FAB with a sheet (`PageWrapper`), split
  views stack (`Resizable`). Use these components instead of re-solving it.
  A part that can stand beside a menu or in a drawer goes by its own width,
  not by the screen's: an upright tablet leaves it 480px. Container queries
  (`@container/pages`, `@md/pages:`) do it, or `useIsNarrow` where the parts
  differ.
- **M6 Viewport.** Use `svh`/`dvh`, never `vh` or `h-screen`. Fixed bottom
  elements add `env(safe-area-inset-bottom)` (and top ones the top inset;
  apps set `viewport-fit=cover` so the insets are real).
  Bottom sheets stay above the on-screen keyboard (`lib/sheet-viewport`).
- **M7 One column, no sideways page scroll.** Content fits 360px. Wide
  content scrolls inside its own container (`relative overflow-x-auto`,
  `scrollbar-none fade-end` for chip strips). `relative` belongs to every box
  that scrolls: a hidden text (`sr-only`) is absolutely positioned, and without
  that word it neither scrolls nor ends with its box, but widens the page.
  List cards run edge to edge below `sm`
  (`max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0`).
- **M8 Thumb reach.** The main phone action sits at the bottom (FAB, sheet
  buttons, page footer); app sections in `AppShellBottomNav` or `NavRail` (at most five tabs).
  Destructive actions are never the easiest tap.
- **M9 Gestures are extras.** Swipe to close, long-press menus and pull
  handles always have a button equivalent.
- **M10 Cheap on phones.** Animate `transform` and `opacity` only: the GPU
  moves the picture that is there, and nothing is laid out or painted again (a
  bar fills by `translate`, not by `width`). `will-change` stands on what
  moves, while it moves. Respect `prefers-reduced-motion` (the duration tokens
  do); virtualise long lists (`VirtualList`, `LogViewer`); no layout shift
  when data arrives (`Skeleton` shaped like the content).

Check every change at **360×800**, **390×844**, **768** and **1280** wide, in
light and dark mode, with the showcase's "Görünüm" panel at `larger` text
and `compact` density.

## 3. Visual language

| Aspect    | Rule                                                                                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour    | By role, never by value: `--surface-*`, `--text-*`, `--border-*`, `--status-*`, brand. Coloured text uses `*-fg`/`*-ink` tokens (4.5:1). The brand is the user's accent or the institution's one colour; status colours stay.                         |
| Status    | success/warning/danger/info/neutral as `bg`/`fg`/`border` triples; always with text or an icon, never colour alone.                                                                                                                                   |
| Type      | Sans (Jakarta default) for UI, mono for code and identifiers only. Scale `text-2xs` 12 → `text-3xl` 30; body `text-md` 15; nothing below 12px.                                                                                                        |
| Headings  | `text-strong`, semibold, `tracking-tight`; sentence case. No all-caps except tiny `tracking-caps` labels.                                                                                                                                             |
| Numbers   | `tabular` in tables and stats, aligned to the end; formatted by `lib/format` (Turkish separators).                                                                                                                                                    |
| Space     | Density sets it: control heights, `--gutter`, `--card-p`/`--panel-p` insets, `--field-gap` in a field, `--form-gap` between fields, `--section-gap` between sections; never a fixed gap between them. Tailwind spacing (4px grid) only inside a part. |
| Radius    | `rounded-md` controls, `rounded-lg` cards and menus, `rounded-xl`/`2xl` sheets and FAB; scopes reshape them.                                                                                                                                          |
| Elevation | `card` utility (border/shadow by `elevation-*`); overlays `shadow-lg`. Shadows are accent-tinted, black in dark mode.                                                                                                                                 |
| Motion    | `--duration-fast` hover, `--duration-base` state, `--duration-panel`/`--ease-sheet` sheets. Purposeful, short, reduced-motion aware.                                                                                                                  |
| Icons     | `lucide-react`, 16px (`size-4`) in controls, 20–24px in empty states and FAB; decorative icons `aria-hidden`; icon props take components.                                                                                                             |

## 4. Layout and pages

- **Shell.** Every app is an `AppShell`: `AppShellSidebar` for admin tools
  (or `AppShellNav` in the bar for small sites), `AppShellHeader` starting
  with `AppShellMenuButton` and ending with `AppShellActions`,
  `AppShellMain` around the routes, `AppShellBottomNav` on phone-first apps.
  Add regions instead of writing frames.
- **Page.** Every content page is a `PageWrapper`: icon, title, one-line
  tagline; actions as `PageAction*` (primary rightmost, `variant="default"`);
  full-width body; `filters` and `breadcrumb` slots; `showFooter` for
  pagination or save/cancel. Phones get the actions as a FAB + sheet.
- **Page in the app bar** (`AppShell pageHeader="bar"`): `AppShellBreadcrumb`
  in the bar; on the page a slim title row with `meta` and the actions as a
  toolbar. The description stays plain text (screen-reader only); visible
  chips and links go in `meta`. Unavailable actions: `hidden` if the user
  may never use them, `disabled` if not now, with a `description` that says
  why.
- **Records.** `DataTable`: sentence-case labels on a light band, numbers
  and dates end-aligned and tabular, the primary column
  `font-medium text-strong`, row actions as ghost buttons or `ActionMenu`;
  toolbar, header and cells share one 16px inset; wide tables freeze the
  first column. A cell is one line, its "…" whole under the pointer. A list
  that people read by its subjects has them as headings between the rows
  (`groupOf`), not as branches that somebody must open first. The
  download of the records is the table's own, at the start of its footer,
  never an action of the page. On phones a list: title, "label value"
  pairs, a sort sheet.
- **Numbers typed one after the other.** `EntryTable`: what people type stands in
  one tinted column, beside the numbers that they look at to type it. Enter goes
  to the next row, each number saves itself, and a phone shows one field beside
  each name. No row opens for editing, and no button saves the whole table.
- **Records in folders.** Records that people have put into folders stand in
  them, not in one long list: `Explorer` under its `ExplorerPath`, or the
  folders as the branches of a `DataTable` (`togglesBranches`), with a switch
  between the two. What can be done to a folder or a record is in the menu on
  it, not in the header of the page. A search says where each match stands.
- **Lists.** A `card` with `divide-y` rows. The heading of a group of rows, such
  as a day, is a quiet band with a line below it (`bg-(--surface-sunken)`,
  `text-xs`, muted); in a list without a frame, the same words with a line
  beside them.
- **Beside a map.** A `MapPanel` is a page that became narrow, not a column of
  text: the icon and the name of the thing at the top, then `MapPanelSection`s
  with dense rows, each number at the end of its row. What the map numbers has
  the same disc there, and a press on a row chooses it on the map.
- **One frame.** A part that fills a card from edge to edge has no frame of
  its own: `flush` on a `DataTable` or a `RecordList`. Where two frames meet,
  the line is doubled and the corners do not match. A card with coloured
  bands cuts them to its round corners (`overflow-hidden`).
- **Whole letters.** A box that hides what overflows, such as `truncate` or a
  line clamp, is as high as its letters: `leading-snug` at least. `leading-none`
  and `leading-tight` cut the dots of "Ö" and "İ" and the tails of "ş" and "y".
- **Forms.** Short forms (up to about ten fields): one column, `max-w-2xl`,
  `grid gap-(--form-gap)` (two short fields side by side:
  `grid gap-(--form-gap) sm:grid-cols-2`), a `Field` for every control,
  submit at the end; the sections and cards of a page stack with
  `grid gap-(--section-gap)`. Longer ones:
  `FormLayout` with `FormSection`s; as many columns as the fields are short,
  one on phones; `FormActions` in sight at the bottom; from about forty
  fields `nav` (section menu, field search) and `FormErrorSummary`. A form
  in a window that would scroll on a desktop is divided with `FormTabs`. What
  to type stands in the `placeholder` of the empty field, not in a hint under
  it. A required field has an asterisk (`Field required`), and an optional one
  says nothing. A wrong field is softly red with its message below; nothing
  else is framed, flashed or outlined around it. Field
  order is tab order: never reorder with CSS. Dangerous actions in their own
  section (`rounded-lg border border-destructive/35 px-5 py-4`) with a
  destructive button and a confirming dialog.
- **States.** `EmptyState` says what is missing and offers one action;
  `ErrorState` says what failed and offers a retry; loading is a `Skeleton`
  shaped like the content.

## 5. Telling and asking

- Result of an action → toast ("Kaydedildi").
- A state that stays → `Alert` on the page.
- Before destructive or far-reaching actions → `ConfirmDialog` /
  `dialogs.confirm`; irreversible deletions with `tone="danger"` and
  `confirmText`.
- Work that must block the screen → `BusyDialog` / `ProgressDialog` only.
- Never the browser's `alert`, `confirm` or `prompt`.

## 6. Extending the kit

- A component belongs in the kit when two applications need it and it
  knows no API, router or domain. Otherwise it stays in the app, built from
  kit parts.
- Compose before you create: check [docs/catalog.md](docs/catalog.md) and
  extend a component with a prop or variant before adding a sibling.
- A new component is phone-first (§2), token-only (§3), accessible (§8),
  Turkish by default (§7), takes plain values (`Date`, `number`,
  `ReactNode`, icon components) and forwards `className` and native props.
- No new token without a role: add semantic tokens (light and `.dark`) to
  `tokens.css` and [docs/tokens.md](docs/tokens.md); never use palette ramps
  in components.

## 7. Copy (Turkish)

- Sentence case, plain verbs, no filler: "Proje oluştur", "Değişiklikleri
  kaydet". One verb through a flow: "Kaydet" → toast "Kaydedildi".
- Errors say what happened and what to do, without apologising:
  "Bağlantı kurulamadı. GitHub erişim anahtarını yenileyin." Never only "Bir
  hata oluştu".
- Empty states invite the next step: "Henüz proje yok. İlk projenizi
  oluşturun."
- Name things as users do ("bildirimler", not "webhook yapılandırması").
- One word for one thing, in every application: "filtre" and "filtrele" (not
  süzgeç, süz), "klasör" (not dizin), "Seçin" (not Seçiniz), "Vazgeç" leaves a
  dialog, "Kapat" closes what has nothing to save, "Seçimi temizle" empties a
  selection, "Dışa aktar" saves a file.
- Keys as the keyboard at hand has them: `formatShortcut("mod+k")` of
  `lib/shortcut` ("Ctrl+K", "⌘K" on an Apple keyboard).
- Numbers and dates through `lib/format` / `lib/date`; never
  `toLocaleString()` without `"tr-TR"`. In a text write a time as they do:
  "09:15". Casing with `toLocaleUpperCase("tr-TR")` (İ/ı).

## 8. Accessibility

- Every control has a visible label or `aria-label` (icon buttons,
  segmented groups take `label`).
- Dialogs and sheets have a title (`sr-only` if hidden) and ideally a
  description.
- Focus is visible: `focus-visible:shadow-(--focus-shadow)` on custom
  controls, a 2px line at 3:1; a fill alone is too faint. A control whose own
  border takes the ring's colour uses `--focus-shadow-bordered`, so the line is
  as wide there; a row, or what fills a box that cuts off its edge, draws it
  inside with `--focus-shadow-inset`. A strip that scrolls cuts it off as well:
  give it `-my-(--ring-w) py-(--ring-w)`, or let what stands in it draw inside
  (`[--focus-shadow:var(--focus-shadow-inset)]`, and `--focus-shadow-bordered`
  in the same way), as `Toolbar` does. Never remove outlines without a
  replacement: after `outline-none` an `outline-2` draws nothing, and a
  `shadow-none` with a variant takes the ring away. A control that Radix focuses
  by script on a press, as it does a tab, shows the ring only for the keys, as
  `TabsTrigger` does with `data-pointer-focus`.
- Keep Radix semantics and keyboard behaviour; one tab stop per composite
  (toolbar, radio group, tree).
- Contrast 4.5:1 for text (use `*-fg`/`*-ink`), 3:1 for control borders and
  icons; colour is never the only signal. It holds in every state: a fill
  under the pointer and pressed too, in every accent and for any colour of an
  institution (`styles/contrast.test.ts`).
- What only a fill or a shadow tells is lost in the high contrast themes of
  Windows: a state gets an outline there, a small mark the colour of the text,
  and a swatch keeps its own
  ([theming.md](docs/theming.md#contrast-forced-colours-print)).
- Motion respects `prefers-reduced-motion`; text resizes to 125% without
  clipping.

## 9. Charts

- **Apache ECharts, always.** A chart is an ECharts option drawn by `EChart`
  ([docs/components/charts.md](docs/components/charts.md)). Nobody writes a
  chart engine, hand-draws axes in SVG or canvas, or adds a second chart
  library. A single figure is not a chart: use `Stat`.
- **Colour has a job.** Identity: `theme.palette` in order; the same thing
  keeps its colour, and past eight the rest fold into "Diğer". Magnitude: one
  hue, `theme.sequence`. State: status colours with a label. Never brand or
  accent colours for series, never a hex value in an option.
- **One value axis.** Two measures of different scale are two charts.
- **Never colour alone.** Two or more series get a legend or names on the
  marks; every chart gives its `table`; use `patterns` when fills touch and
  must survive print or colour blindness.
- **Phone first.** Branch on `theme.narrow`: fewer ticks, a shorter range,
  names on the marks. Values on tap, nothing only on hover, no pinch or drag
  needed, and the page still scrolls over a chart. Heights in rem.
- **Artistic, then honest.** Gradients, glows and staggered entrances are
  welcome; they never distort a value. Bars start at zero, units are named,
  numbers go through `lib/format`, invented figures say "Örnek veri" on the
  chart itself.
