# Helpers

## `lib/utils` — `cn`, `idRefs`, `ariaOn`, `switchedOff`

`cn(...classes)`: `clsx` + `tailwind-merge`, later classes win over earlier
conflicting ones. `idRefs(...ids)` joins the ids of an `aria-describedby` or an
`aria-labelledby` and leaves out the parts that are not there.
`ariaOn(props["aria-invalid"])` is true for `true` and for `"true"`: a control
takes the state so, as a `Field` hands it down. `switchedOff` holds the props that
switch off a link, which knows no `disabled`: `{...(disabled && switchedOff)}`,
after its other props.

## `lib/format` (tr-TR)

| Function                                                     | Example                                             |
| ------------------------------------------------------------ | --------------------------------------------------- |
| `formatNumber(n)`                                            | `12.345`                                            |
| `formatDecimals(n, digits)`                                  | `1.284,50`, for measured values                     |
| `decimalsOf(values, most?)`                                  | the digits of the most exact of some values         |
| `formatCompact(n)`                                           | `1,2 Mn` (exact below 10.000)                       |
| `formatPercent(ratio)`                                       | `%12,5`                                             |
| `formatBytes(n)`                                             | `1,4 MB`                                            |
| `formatDuration(ms)`                                         | `3 dk 12 sn`                                        |
| `formatDateTime(d)` / `formatDate(d)` / `formatShortDate(d)` | `26 Eylül 2026 14:32:05` / `26 Eyl 2026` / `26 Eyl` |
| `formatTime(d)` / `formatClock(d)`                           | `14:32` / `14:32:05`                                |
| `formatRelative(d, now?)`                                    | `az önce`, `5 dk önce`, `2 gün sonra`               |
| `initials(name)`                                             | `AY`                                                |

Numbers accept `number | bigint` (`Numeric`); dates are `Date`.

The date and time formatters take an optional `{ timeZone }`
(`formatDate(d, { timeZone: "Europe/Istanbul" })`). Without it they use the
runtime's zone, which differs between a server and a browser; server-rendered
applications pass the zone. A calendar day stored as midnight UTC is formatted
with `{ timeZone: "UTC" }`.

Type: `DateFormatOptions` (`{ timeZone?: string }`).

## `lib/search`

`foldText(text)` (Turkish lowercase without diacritics, index-preserving),
`matchesQuery(query, label, keywords?)`, `matchRange(text, query)` — for
client-side filters such as the sidebar search. `matchRanges(text, query)`
gives every occurrence of every query word, merged, as `[start, end)` pairs
to mark (TreeView's search). `compareText(a, b)` is the order of two texts in
Turkish, for `sort`: numbers by their value ("Kat 2" before "Kat 10"), small
and capital letters alike. It keeps its collator, where `a.localeCompare(b,
"tr", …)` makes a new one for each pair: a thousand rows take 4 ms instead of
80 on a slow computer. `DataTable` sorts with it.

## `lib/theme`

`useAppearance()`, `setAppearance`, `resetAppearance`, `setTheme`,
`configureAppearance` (`AppearanceOptions`: storage key, the institution's
`brandColor`, `defaults`, and `choices` as `AppearanceChoices`),
`setBrandColor(color)` for a colour that arrives later, `classesOf`,
`defaultAppearance` and the types `Appearance`, `ThemeMode`, `FontChoice`, `Density`, `Radius`, `Accent`,
`Elevation`. `onAppearanceChange(listener)` tells an application each change
the user makes, with the parts they chose as the second argument, and
`restoreAppearance(value)` applies one kept elsewhere (the user's settings on
its server). See [theming.md](../theming.md).

Also `MonoChoice` and `TextSize`.

## `lib/use-mobile` — `useIsMobile`, `useIsNarrow`, `mobileQuery`

`useIsMobile(force?)` is true below the `md` breakpoint (768px), updated
live; `mobileQuery` is the media query (`(max-width: 767px)`). This is the
kit's single phone/desktop switch: adaptive components (`ActionMenu`,
`Combobox`, `DatePicker`, `Drawer`, `DataTable`, the shell and page frame)
read it. Under server rendering it is `false` (desktop markup) until
hydration. Prefer CSS breakpoints (`md:`) for layout; use the hook only when
the component tree differs (popover vs bottom sheet).

`useIsNarrow(box, rem, force?)` is for a part that can be narrow on a wide
screen, such as a list and a record side by side: true on a phone, and while
the element in the ref `box` is narrower than `rem`. The box gets its width
from its place, not from its content. `ReportViewer` (44) and `Stepper` use it.
Where only the layout differs, take a container query (`@container`, `@md:`).

```tsx
const box = useRef<HTMLDivElement>(null);
const narrow = useIsNarrow(box, 44);
return <div ref={box}>{narrow ? <ListWithDrawer /> : <ListBesideRecord />}</div>;
```

## `lib/size-memory` — `SizeMemoryProvider`, `useSavedSize`, `browserSizeMemory`, `toSavedSize`, types `SizeMemory`, `SavedSize`, `SavedSizeAccess`

What remembers the sizes that people give to parts of the page: the
`sizeStorageKey` of `WindowDialog`, `Drawer`, `SidePanelArea`,
`AdvancedFilterPanel` and the pickers. The browser remembers them
(`browserSizeMemory`, localStorage) unless the application gives its own
memory, such as the settings of the user on the server, so they follow the
user to another computer:

```tsx
<SizeMemoryProvider value={memory}>…the application…</SizeMemoryProvider>;
// memory: { read: (key) => SavedSize | null, write: (key, size | null) => void }
```

`read` is called as a part opens and answers at once, from what the
application has loaded; `write` once after each change, `null` to forget the
key. `SavedSize` has `width`, `height`
and `full` of a window, `size` of a drawer, `panel` (percent) and `panelOpen`
of the panel in a `SidePanelArea`; a window and the panel in it may share a
key. `toSavedSize(value)` keeps only what makes sense of a stored value. For a
part of your own: `const saved = useSavedSize(key)`, then `saved.read()` as it
opens and `saved.save({ width })` after a change (`undefined` forgets a field).

## `lib/shortcut` — `useShortcutFocus`, `useShortcuts`, `ShortcutBinding`, `matchesShortcut`, `typesText`, `formatShortcut`, `ariaShortcut`, `isTypingTarget`

Shortcuts are strings: `"/"`, `"enter"`, `"escape"`, `"mod+k"`,
`"shift+mod+c"`, `"alt+n"` (`mod` is ⌘ or Ctrl; symbol keys ignore Shift, so
`"/"` works on Turkish keyboards).

| Export                             | Use                                                                                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useShortcutFocus(key, onKey)`     | one unmodified key outside fields (`"/"` focuses a search box); `undefined` disables it                                                                                                                                       |
| `useShortcuts(bindings, owner?)`   | page-wide `ShortcutBinding[]` (`shortcut`, `run`); mod/alt fire anywhere (unless Alt is typing a character into a field), other keys not while typing; a held key runs once; silent while `owner` is hidden or behind a modal |
| `matchesShortcut(event, shortcut)` | for your own `onKeyDown`                                                                                                                                                                                                      |
| `typesText(shortcut)`              | true when it types a character, so it cannot work inside a field                                                                                                                                                              |
| `formatShortcut`, `ariaShortcut`   | keycap text for `Kbd`, as the keys of the computer name it (`"Ctrl+K"`, `"⌘K"` on Apple keyboards, `hasAppleKeys()`); the `aria-keyshortcuts` value                                                                           |
| `isTypingTarget(target)`           | inputs, textareas, selects and editable elements                                                                                                                                                                              |

## `lib/sheet-viewport` — `followVisualViewport`, `focusSheetOnTouch`

Keeps bottom sheets usable with the on-screen keyboard.
`followVisualViewport(el)` tracks `window.visualViewport` and writes
`data-keyboard`, `--kb-inset`, `--vv-h` and `--vv-top` on the element (no
React re-render); returns the cleanup. `focusSheetOnTouch(event, panel)` is
an `onOpenAutoFocus` handler that focuses the panel instead of its first
field on touch screens, so the keyboard does not open mid-animation and over the
panel. Used by `Dialog`, `Drawer`, `WindowDialog` and `ActionSheet`; use it in
panels of your own.

## `lib/sheet-drag` — `useSheetDrag`, type `SheetDragHandlers`

Pulls a bottom sheet down to close it. `useSheetDrag({ panel, backdrop,
onDismiss })` returns the pointer handlers for its handle (give that
`touch-none` too); the panel has the class `kentos-sheet`, its backdrop
`kentos-backdrop`. Past 28% of its height or on a flick it calls `onDismiss`,
where a Radix sheet clicks a hidden `Close`; a shorter pull glides back, and so
does a sheet that the application keeps open, such as to ask about unsaved
changes. A finger that rests before it lets go makes no flick, and one that the
system takes away closes nothing. `offsetOf` and `onSettle` are for a sheet
that also changes its height. Used by `Drawer`, `ActionSheet` and
`WindowDialog`. A pull is an extra: the sheet has a close button too (M9).

## `lib/scrollbar` — `useScrollbarWidth`, `scrollbarWidth`

The room of a scroll bar, so that nothing moves sideways when it comes or goes.
`useScrollbarWidth()` sets `--scrollbar-w` on `<html>`, also after a zoom:
`AppShell` and `WindowDialog` call it. A box of your own that scrolls keeps the
room free in the space at its edge:
`relative overflow-y-auto pl-5 pr-[max(0px,1.25rem-var(--scrollbar-w,0px))] [scrollbar-gutter:stable]`.
`scrollbarWidth()` measures it once, in pixels: 0 where the bar lies over what it
scrolls, as on phones.

## `lib/hold-place` — `holdPlace`

Call it before the content of an element gets shorter: `holdPlace(element)`
gives it the height that ends at the lower edge of what shows now, so somebody
who has scrolled down is not thrown up. `Tabs` calls it when another tab opens.
At the top of the page the element needs no height and gets none.

## `lib/fullscreen` — `usePortalContainer`

Where an overlay must be drawn to be seen: inside the element shown full
screen (`requestFullscreen()`), otherwise `undefined` (the body). Every kit
overlay and the `Toaster` use it; pass it to your own portals:
`<Portal container={usePortalContainer()}>`. An overlay left open on the way
out of full screen keeps its state. Not covered: a page that only imitates
full screen with a fixed element (MapLibre on iPhones); keep that element's
`z-index` under 50.

## `lib/layers` — `stopSubmitAtEdge`, `keepOpenOnToast`, `isInToast`, `toasterSelector`

What every layer of the kit shares (`Dialog`, `AlertDialog`, `Sheet`,
`Drawer`, `ActionSheet`, `Popover`); use it in a layer of your own.
React passes the events of a portal to the components around it in the React
tree, so a form inside a dialog opened from inside another form would submit
that form too and close or save the layer below:
`onSubmit={stopSubmitAtEdge(onSubmit)}` on the content runs the handler and
stops the submit at the layer's edge. Toasts stand above every layer:
`onInteractOutside={keepOpenOnToast(onInteractOutside)}` keeps the layer open
when a toast is pressed or takes the focus. `isInToast(target)` tells whether
an element is inside the toaster (`toasterSelector`).

## `lib/opening-press` — `OpeningPress`, `endsOpeningPress`

Tells the release that ends the press which opened a menu from one that
chooses an entry; the two menus use it. A menu of your own that opens at a
press puts the time of it (`event.timeStamp`) into `OpeningPress` and stops
`onPointerUpCapture` of its content while `endsOpeningPress` is true.

## `lib/swipe-dismiss` — `attachSwipeDismiss`

`attachSwipeDismiss(panel, { side, overlay, onDismiss })` adds swipe-to-close
to a panel sliding in from the left or right edge (touch and pen only; the
panel follows the finger, closes past 30% or on a flick, which a finger that
rests first does not make). Returns the cleanup. Used by `Sheet`, `Drawer`
and the phone sidebar.

## `lib/table-file` — `tableFile`, `tableFileName`, types `TableFileContent`, `TableFileFormat`, `TableFileValue`

A table as a file, made in the browser without a library.
`tableFile(format, { title, columns, rows })` resolves to a `Blob`;
`tableFileName(title, format)` names it after the title and the day
(`su-aboneleri-2026-12-21.xlsx`). A `TableFileFormat` is `xlsx`, `ods`, `csv`
or `txt`. `DataTable` and `TableExport` use both.

A `TableFileValue` is a text, number, bigint, boolean ("Evet", "Hayır"),
`Date` or nothing; a text that is an ISO day or time, as JSON brings it,
counts as a date in the reader's time zone. A spreadsheet holds 1.048.575
records; with more `tableFile` fails with a Turkish message. Every file is
plain black on white: the header row of a spreadsheet is bold over a thin line.

| Format | What it holds                                                                                                                                                               |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `xlsx` | one sheet named after the title: numbers and dates as such, a header row that stays in place, repeats on every printed page and filters the rows, columns as wide as needed |
| `ods`  | the same for OpenOffice and LibreOffice                                                                                                                                     |
| `csv`  | what a Turkish Excel opens: UTF-8 with its mark, semicolons, a decimal comma; a text that could run as a formula starts with `'`                                            |
| `txt`  | the title, the time and the number of records, then columns that line up in a fixed-width font; a long value goes on in the next line                                       |

CSV has texts only, and the program that opens it guesses what they are: Excel
makes 123 of the code "00123" and a day of the parcel "12/3". The two
spreadsheets keep such texts, so the menu of `TableExport` names them first.

## `lib/save-file` — `saveFile`

`saveFile(name, blob)` puts a file made in the browser in the user's downloads.

## `lib/print-file` — `printFile`, `canPrintPdfInFrame`

`printFile(blob)` prints a PDF that the application holds: the print window of the
browser opens over the page. Safari and phones cannot print a frame, so there the
file opens in a tab of its own. `canPrintPdfInFrame()` says which of both it will be.

## `lib/zip` — `zip`, `unzip`, `crc32`, types `ZipEntry`, `UnzippedFile`

`zip(entries)` packs files (`{ name, content, stored? }`) into a ZIP archive
without a library, for formats that are archives inside; `crc32(bytes)` is
the checksum it keeps of each. `unzip(bytes)` lists the files of an archive, each
unpacked by its `bytes()` up to a limit (100 MB), or is `null` for what is none.

## `lib/words` — `KitWords`, `useKitWords`, `sayTurkish`, types `KitDictionary`, `KitSay`

The components say a few words by themselves, such as "Kapat" or "Renk tonu",
and write numbers with a comma. An application that can be read in another
language gives them the other words once, around everything:

```tsx
import { english } from "@kentos/components/lib/english";
import { KitWords } from "@kentos/components/lib/words";

<KitWords value={language === "en" ? english : null}>{children}</KitWords>;
```

A prop such as `closeLabel` comes before them. A component of the library asks
with `const say = useKitWords()` and `say("Kapat")`, or `say("{0} seçili",
count)`. `sayTurkish` is the same where there is no component, as in the check
of a file.

## `lib/english` — `english`

The words of the components in English, for `KitWords`, by the Turkish ones.
`pnpm lint` fails when a component asks for a word that is missing here.

## `lib/focus-return` — `useFocusReturn`, `FocusOrigin`, `focusOrigin`, `focusPlace`

Gives the focus back when a window closes that no trigger opened, which Radix
leaves to the application: `<FocusOrigin remember={…} />` as the first thing in
the layer notes where it was, and `giveBack(event)` in `onCloseAutoFocus` returns
it. The dialogs, sheets, and drawers of the library do this already; it is
for a layer of your own. An entry of a menu is gone by then, so the focus goes to
what opened the menu. Where the button has gone with what was confirmed (the row
that was deleted), the focus goes to the nearest part around it that is still
there. `focusPlace(element)` does that by hand: the part takes the focus until it
moves on, and Tab continues from it.
