# Page frame and actions

## `layout/page`

`PageWrapper`, `PageHeader`, `PageBreadcrumb`, `PageActions`, `PageBody`, `PageFooter`,
`PageAction`, `PageActionMenu`, `PageActionToolbar`, `PageActionSeparator`,
`PageActionDesktop`, type `PageSubject`.

The frame of every content page: header (icon tile, title, tagline, meta,
actions), a body that fills the width with density-aware gutters, and an
optional footer of height `--footer-h` (the sidebar footer's height) that can
stay fixed. On phones the actions move into an extended floating button that
opens an `ActionSheet`; it hides while the page scrolls down and comes back
at the end of the page, where the body keeps room for it under the last row
(so that room never shows as an empty band). The page clips what the hidden
button slides into, so hiding it never makes the page longer. When the page
has exactly one `PageAction` (directly or inside fragments), the floating
button is that action: its icon and label, run with one tap, or its link with
`asChild` (`soleAction(actions)` tells which). When all it has is one
`PageActionMenu` that shows its name, the floating button takes the icon and the
name of that menu, and its sheet begins with the actions (`soleMenu(actions)`).

In an `AppShell` with `pageHeader="tabs"` the tab in the app bar names the
page (see `layout/page-tabs`), so the page shows no title: the `h1` and the
description are for screen readers. The slim row at the top of the page is
then the page's own toolbar: its `meta`, then its `filters` (the search and
the filters of a list), which take the room, and its `actions` at the end.
A list's table then shows only its rows. A record page without filters has
only its actions there. With an `AppShellPageActions` in the header the
actions stand at the end of the tabs instead, at the small size, and the
slim row keeps the meta and the filters. On phones the actions are the
floating button. Its `title`
reaches `AppShell`'s `onPageTitle`, so the application can name the tab
after a record.

A tab cuts a long name off. On the page of a record `subject` says it whole at
the start of that row, beside the page's icon: the `name`, which is the `h1`
then, and in a quieter line under it what else people call the record
(`detail`). **It never takes more than two lines**, however long they are and
however narrow the page is: each ends in "…", a resting mouse or a tap shows it
whole, and nothing in the row wraps. When the name would get less than about
16rem, the secondary actions keep only their icons, with their names in tooltips,
and when it would get less than 12rem beside those, they stand in one menu, so
nothing cuts off the primary action. With an
`AppShellPageActions` the actions stand at the end of the tabs, and the row has
only the name. A phone leaves it out, because its app bar names the page; so do a
page with a header and one in bar mode. Leave what the two lines say out of the
facts below them, but not on a phone. It is made for a page without `filters` and
`meta`, whose row has room for it.

```tsx
<PageWrapper
  icon={BuildingIcon}
  title="Bina: Gül Apartmanı"
  subject={{ name: "Gül Apartmanı", detail: "Bina · Çınaraltı Caddesi No: 12" }}
  actions={<PageAction icon={PencilIcon} label="Düzenle" variant="default" onClick={edit} />}
>
  …
</PageWrapper>;
```

In an `AppShell` with `pageHeader="bar"` there is no header by default: the
app bar shows where the page is (see `layout/app-shell`), the title and
description remain for screen readers (`h1` and paragraph, visually hidden;
keep the description plain text and put chips or links in `meta`).
`pageDescription` on the shell, or `showDescription` on one page, shows the
description as a quiet line under the slim row, on phones above the filters.
`showHeader` draws the header for one page; `showHeader={false}` hides it in
any shell. Without a header the page opens with a slim row on a thin rule:
on the left the icon (in a small tile) and the title, a 2px accent line under
them sitting on the rule like the current tab, and the meta beside them; on
the right the filters and the actions as a `Toolbar` (`common/toolbar`): the secondary actions in one
frame (`PageAction` a labelled button unless `hideLabel`, `PageActionMenu` a
dropdown, `PageActionToolbar` a group of icon buttons, `PageActionSeparator`
a divider), the primary action (a `PageAction` or a `PageActionMenu` with
`variant="default"`, passed directly) beside it as a filled button. When the room gets short, the search of a joined
`FilterBar` narrows first, down to 10rem. What then has no room beside the
title moves above it, the filters before the actions, and a `FilterBar` wider
than the row narrows in it. On phones the meta and filters open the page and
the actions are the floating button. In bar mode a header drawn with
`showHeader` shows its actions as the same toolbar.

Every action takes `hidden` (left out everywhere, e.g. `hidden={!can("…")}`)
and `disabled` (shown inactive, with the reason in its `description`); a
disabled `PageActionMenu` disables its actions in the phone sheet. Give
`disabled` at all times to an action that can be off (`disabled={!ready}`): its
button then stays the same one, and keeps the focus as that changes. Hidden
actions do not count for the floating button: none left, no button; one left,
the button is that action.

```tsx
<PageWrapper
  icon={BoxesIcon}
  title="Projeler"
  description="Hata ve olay toplayan uygulamalarınız"
  meta={<Badge variant="outline">9</Badge>}
  actions={
    <>
      <PageActionToolbar label="Liste">
        <PageAction icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
        <PageActionSeparator />
        <PageAction icon={PrinterIcon} label="Yazdır" description="Listeyi yazıcıya gönder" onClick={print} />
      </PageActionToolbar>
      <PageActionMenu icon={EllipsisIcon} label="Diğer işlemler" hideLabel>
        <PageAction icon={Trash2Icon} label="Seçilenleri sil" variant="destructive" onClick={remove} />
      </PageActionMenu>
      <PageAction icon={PlusIcon} label="Proje oluştur" variant="default" onClick={create} />
    </>
  }
  footer={<Pagination />}
  showFooter
  footerFixed
>
  …
</PageWrapper>;
```

| Part                     | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PageWrapper`            | `icon`, `title`, `description`, `subject` (`{ name, detail? }`, with `pageHeader="tabs"` only), `meta`, `breadcrumb` (a `PageBreadcrumb`), `filters` (selects that stay visible on phones: beside the actions on desktop, a scrolling row under the heading on phones, where a `FilterBar` takes the whole width and scrolls its own filters), `actions`, `actionsLabel` and `fabIcon` (name of the floating button and title of its sheet; default "İşlemler", or the name and icon of a `PageActionMenu` that is the only action), `showHeader` (default: shown, hidden in bar mode), `showDescription` (bar mode: the description under the slim row; default: the shell's `pageDescription`), `footer`, `showFooter` (default `false`: the footer is hidden until enabled), `footerFixed`, `padded` (false for edge-to-edge content, such as a table; the slim row above it then has its own room below), `fills` (the body reaches to the edges and the bottom of the page, such as a map that is a page of its own: never with gutters, and the floating button of a phone stands over it, for which a `MapView` or a `MapPanel` in its corner makes room; another body keeps `--page-fab-room` clear there, the height that the button reaches with a gap, and is unset without a button), `mobile` (force layout; follows the shell's `mobile` otherwise), `bodyClassName`. Minimum height: viewport minus `--topbar-h`; pass `className="min-h-full"` inside a fixed-height preview. Without `title` no header is drawn. |
| `PageHeader`             | `icon`, `title`, `description`, `meta`, `actions` (desktop only; on a row of their own when the title would have less than 16rem), `children` (tabs or filters under the heading).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `PageBreadcrumb`         | Children are links and the current page; chevrons between them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `PageBody`, `PageFooter` | Body with `padded`; footer with `fixed` (sticky to the bottom of the scroll container, so it also works in framed previews). Footer lays out its children `justify-between`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `PageAction`             | `icon`, `label`, `description` (second line in the sheet; while `disabled` also in a menu and, where the action is a button, in a tooltip that the keyboard and a tap open too: say why there), `variant` (`outline` default; `default` for the page's one primary action, which also goes first in the sheet; `destructive`), `hideLabel` (icon button with tooltip), `asChild` (links; one that is `disabled` leads nowhere), `disabled`, `onClick`, `hidden` (left out everywhere), `className` (the place and the width of its button). In the page toolbar a labelled button (icon only with `hideLabel`); the primary one stands beside the frame.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `PageActionMenu`         | `icon`, `label`, `variant`, `hideLabel`, `align`, `disabled` (also disables its actions in the sheet), `hidden`; children are `PageAction`s. Dropdown in the header and the page toolbar, titled group in the sheet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `PageActionToolbar`      | `label`, `hidden`; children are `PageAction`s (icon buttons) or toolbar controls. Joined toolbar in the header, a frame of its own in the page toolbar, titled group in the sheet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `PageActionSeparator`    | Divider for the surface it is on; in the page toolbar it shows only between two visible actions.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `PageActionDesktop`      | Children appear in the header only (e.g. a search field).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

Rules: one `variant="default"` action per page; give actions that end up in
the sheet a `description` when the label alone is ambiguous; keep the
footer to one row (pagination, totals, save/cancel). What sticks to the lower
edge in the body (`FormActions`, the bar of the checked rows of a `DataTable`)
stands above a fixed footer: `--shell-bottom` ends there.

Type: `PageActionProps` (the props of `PageAction`).

## `common/action-sheet` — `ActionSheet`, `ActionSheetTrigger`, `ActionSheetContent`, `ActionSheetItem`, `ActionSheetGroup`, `ActionSheetSeparator`, `ActionSheetClose`

Bottom sheet on Radix Dialog. `ActionSheetContent` takes `title` (required),
`description`, `hideTitle`, `cancelLabel` ("Vazgeç"), `showCancel`,
`bodyClassName` (the scrolling area around the children).
`ActionSheetItem` takes `icon` (or `media`, an avatar), `label`, `description`, `variant`
(`default | primary | destructive`), `keepOpen`, `disabled`, `asChild` (a link,
which `disabled` switches off too); choosing an item
closes the sheet. Drag the handle down to dismiss (over 28% of the height or
a flick); a short drag springs back. Mark a non-scrolling part of your
content (a header) with `data-sheet-drag` to make it drag the sheet too;
controls inside it still work. Only `transform` and `opacity` animate
(keyframes `kentos-sheet-*` in `tokens.css`, timing `--duration-sheet`,
`--ease-sheet`); items rise in one after another.

On-screen keyboard (`lib/sheet-viewport`, also used by bottom `Drawer`s):
on touch screens the sheet focuses itself on opening instead of its first
field, so the keyboard does not pop up mid-slide (Android opens it even for
programmatic focus); the user taps the field to type. While the keyboard is
up, `followVisualViewport` sets `data-keyboard`, `--kb-inset` and `--vv-h`
on the sheet: it sits on top of the keyboard, is capped to the visible
height and keeps the focused field in view. Mouse and keyboard users keep
the default focus on the first focusable element.

## `common/fab` — `Fab`, `useHideOnScroll`, `useFabRoom`, `hiddenAfterScroll`, `needsFabRoom`

`Fab` props: `icon` (default plus), `label`, `extended`, `hidden`, `asChild`
(renders its child, e.g. a router link, as the button), `disabled` (such a link
then leads nowhere). It has no position; place it with `className`.
`useHideOnScroll(ref)` returns true while the nearest scrolling ancestor (or
the window) scrolls down and at its end, and false with the first move up. The
keyboard and a screen reader reach a hidden button too, and it shows itself
while the keyboard is on it. Hidden, the button slides
below where it stands: inside a sticky strip at the end of a page, clip the page
(`overflow-y-clip`) or every hide lengthens it.
A page keeps no room for the button below its content, which would be an empty
band under every list. `useFabRoom(ref)` says when it needs some: where the
button covers the last row and the page scrolls too little to hide it.
`hiddenAfterScroll(last, y, max)` and `needsFabRoom(end, view)` are the
decisions of the hooks as plain functions.

## `common/toolbar` — `Toolbar`, `ToolbarButton`, `ToolbarMenu`, `ToolbarPanel`, `ToolbarGroup`, `ToolbarToggleGroup`, `ToolbarToggleItem`, `ToolbarSeparator`, `ToolbarNames`, type `ToolbarTone`

Radix Toolbar: one tab stop, arrow keys move between the controls. By
default the controls share one bordered frame; with `framed={false}` framed
groups and standalone buttons sit side by side (a page's secondary actions
in a frame, the primary one beside it). On phones and touch screens of any
width its controls reach touch size (36px `sm`, 40px `md`). A toolbar wider
than its place scrolls sideways inside itself; give its flex or grid parent
`min-w-0` so the parent does not grow instead.

```tsx
<Toolbar aria-label="Proje işlemleri" size="md" framed={false}>
  <ToolbarGroup framed>
    <ToolbarButton icon={RefreshCwIcon} label="Yenile" onClick={refetch} />
    <ToolbarSeparator />
    <ToolbarMenu icon={PrinterIcon} label="Yazdır" showLabel>
      <DropdownMenuItem onSelect={printLabels}>Etiketler</DropdownMenuItem>
    </ToolbarMenu>
    <ToolbarSeparator />
    <ToolbarButton
      icon={Trash2Icon}
      label="Sil"
      showLabel
      tone="danger"
      hidden={!canDelete}
      disabled={!selection}
      disabledReason="Önce bir kayıt seçin"
      onClick={remove}
    />
  </ToolbarGroup>
  <ToolbarButton icon={PlusIcon} label="Proje oluştur" showLabel tone="primary" onClick={create} />
</Toolbar>;
```

| Part                                       | Props and behaviour                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Toolbar`                                  | `aria-label` (required), `size` (`sm` default: compact controls in content, the height of small buttons; `md`: a page's actions, the height of default buttons), `framed` (default `true`), `keepFocus`: a press with the mouse leaves the focus where the work is, in a text or on a drawing, and a menu or a panel gives it back there.                                                     |
| `ToolbarButton`                            | `icon`, `label`, `showLabel` (with an icon and no `showLabel` the label is a tooltip), `tone` (`neutral`, `primary`: filled, `danger`: red), `pressed` (on or off by itself, such as bold), `disabled`, `disabledReason` (why, in its tooltip and for a screen reader, as [`DisabledReason`](buttons.md) says it; give it always, `null`: none), `hidden` (not rendered), `asChild` (links).  |
| `ToolbarMenu`                              | A button opening a menu: `icon`, `label`, `showLabel` (label with a chevron), `tone`, `align`, `disabled`, `hidden`. Prefer `entries` (`MenuEntry[]`, as `ActionMenu`): a dropdown on desktop, a bottom sheet on phones. Children (`DropdownMenu` items) stay a dropdown everywhere.                                                                                                          |
| `ToolbarPanel`                             | A button opening a small panel of its own (a sheet on phones): a palette, a picture to pick from, a few fields. `icon`, `label`, `showLabel`, `tone`, `align` (`start` default), `disabled`, `hidden`, `contentClassName`; `mark` draws a colour under the icon (`null`: none), as the letter and the bucket of a text editor carry theirs. Children may be a function that is given `close`. |
| `ToolbarGroup`                             | Related controls (`role="group"`, give it an `aria-label`); `framed` draws its own frame in a `framed={false}` toolbar.                                                                                                                                                                                                                                                                       |
| `ToolbarSeparator`                         | A vertical divider. It shows only between two visible controls: leave a control out and no separator is stranded at an edge or doubled.                                                                                                                                                                                                                                                       |
| `ToolbarToggleGroup` / `ToolbarToggleItem` | Exclusive or independent toggles (`icon`, `label`, `showLabel`).                                                                                                                                                                                                                                                                                                                              |

A toolbar or group with no visible control left draws nothing, so a user
without any of the permissions sees no empty frame. Leave controls out with
`hidden` or by not rendering them; only `hidden` ones count as absent for
the separators when they would otherwise render.

A label that is longer than the width its button is given (`className="max-w-44"`)
ends with "…" instead of running over its neighbours.

## `common/folding-toolbar` — `FoldingToolbar`, `ToolbarPart`, `foldedParts`

The toolbar of an editor: its controls change with what is in hand, and it
stays one line however much there is to offer. The parts that do not fit fold
behind one button at its end ("Diğer araçlar"), each under its label, and come
back when there is room. For a row of the same few buttons use `Toolbar`.

An icon that is clear beside its neighbours is a riddle alone in that panel: a
part with `named` shows the names of its buttons there. It does so through
`ToolbarNames` of `common/toolbar`, a context in which every button, menu and
panel of a toolbar has its label beside its icon.

```tsx
<FoldingToolbar
  aria-label="Düzenleme araçları"
  keepFocus
  parts={[
    {
      id: "history",
      label: "Geri al ve yinele",
      content: (
        <>
          <Undo />
          <Redo />
        </>
      ),
    },
    { id: "font", label: "Yazı tipi", folds: 1, content: <FontTools /> },
    { id: "lines", label: "Kenarlıklar", folds: 2, content: <LineTools /> },
  ]}
/>;
```

| Prop        | Meaning                                                                                                                                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parts`     | `ToolbarPart[]`: `id`, `label` (its group's name, and the heading once it has folded), `content`, `folds` (the highest number goes first; without one the part stays), `named` (its buttons say their names once it has folded) |
| `moreLabel` | the button that holds what did not fit                                                                                                                                                                                          |

It takes the width of its flex parent (`flex-1`), so give it a row of its own or
one it shares with fixed controls. A part whose content draws nothing leaves no
line behind. The controls are those of `common/toolbar`; the same ones stand in
the panel, so nothing has to be written twice. `foldedParts(parts, widths, room)`
is the rule alone.
