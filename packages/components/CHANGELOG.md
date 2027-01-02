# Changelog

What an application notices when it moves to a newer version of the kit: what
to look at, what is new, what was wrong. The newest comes first. What nobody
outside the kit sees, and versions before 0.4.0, are in the git history.

## 0.23.0 — 2027-01-02

### Added

- `TwoSidedBar` of `common/two-sided-bar`: two amounts that stand against each other on the two sides of a stem, such as the debit and the
  credit of an account. In a column of a table the stems of the rows meet to one line.
- `DescriptionItem`: `unbroken` keeps an amount in one piece, and in a narrow `inline` row its label wraps instead.
- `DataTable`: `opening` says above the sums what they begin from, such as what stood on an account before the days of the list.
- `DataTable`: `freezeLastColumn` keeps the last column in sight while a wide table scrolls sideways, as the first one already stays.

### Fixed

- `DataTable` on a phone: a word that is longer than the screen breaks in the card of a row and in a heading between the rows
  (`groupOf`), and no longer pushes the amounts beside it out of the card.

## 0.22.0 — 2027-01-02

### Added

- `subjectHint` of a `LedgerLine` and a `LedgerChoice`: what the empty cell of a line asks for, in a sheet whose codes ask for
  records of different kinds, such as a firm here and a budget there.

### Changed

- `LedgerSheet`: a record that came with its code (`subjectOfCode`) is no longer marked when the keyboard comes into its cell, and stays
  when somebody types behind it, because they mean the line. Backspace at the beginning of the cell or Delete in an empty one lets it
  go, and a press on it opens the list, as before.
- `LedgerSheet`: the list of records is wider where there is room, so a long name is not cut.
- `LedgerSheet` that is only read: a long name of a record leaves room for what its line is about, which was lost behind it. A link
  that `formatSubject` gives alone ends with its own dots.
- `LedgerSheet` on a phone: a long mark of a record, such as what is left of a budget, stands below its name instead of squeezing it.

### Fixed

- `LedgerSheet` on a phone: the search above a long list of accounts or records keeps its height.
- `LedgerSheet`: the focus of a link in the cell of a record, and of the buttons below the lines on a phone, shows on every side.

## 0.21.0 — 2027-01-02

### Added

- `LedgerControl` gives a control at the foot of a `LedgerSheet`, such as the picker of somebody who signs, the frame of its entry.
- `sideFor` of `lib/ledger-lines`: the side on which somebody most likely writes the amount of a line.

### Changed

- `LedgerSheet`: a code that is there already goes on at its own side, as in a payment to several firms, and proposes nothing at
  the other one. `afterEnter` takes that side in the place of the gap.
- `LedgerSheet`: the sums say that they count the added lines (`labels.addedSum`), and the list of codes says what its amounts are
  (`labels.amount`). Checks that one row does not hold go on in the next, instead of being cut.
- `LedgerSheet`: fields that take more than half of the sheet scroll away with the lines, up to the names of the columns.
- `OverflowTip` shows the cut text inside a button or a link that has the keyboard's focus, and `LedgerSheet` after a tap too.

### Fixed

- `LedgerSheet`: a filled field gives its text the room of the signs that only show under the pointer, so an ordinary name is not
  cut beside an empty place, and only one sign shows there.

## 0.20.0 — 2027-01-02

### Changed

- `LedgerSheet` is calmer: what opens or empties a filled field shows under the pointer or with the focus, a chosen record stands
  in its line without its number, which the list still shows, and on a phone the added lines begin as one closed line.
- `LedgerRow` has an `action` beside its title, such as the button that adds an entry, and its title stands at the first of several
  rows. An empty `<span />` keeps a place empty, and `begins` of a `LedgerEntry` draws a line above it on a phone.

### Fixed

- `LedgerSheet`: where it was narrow on a desk, as on a magnified screen, the height that the page gave it cut off its end. It is
  as high as its content there, and its fields and entries stand beside each other.
- `Input` and `SearchInput`: a placeholder or a value without room ends in an ellipsis.
- `Tabs`: the surface of the menu with the hidden tabs keeps clear of the edge of its card.

## 0.19.0 — 2027-01-02

### Added

- `LedgerSheet`: a code can ask for a record, such as the firm of a debt. `searchSubject` finds it from the cell beside the code,
  by words or a number, proposes the last ones, and keeps words that no record has. A record that the code brought goes again
  with it; saved lines say so with `subjectOfCode`. `formatSubject` writes the record where the sheet is only read, such as with
  a link.

## 0.18.0 — 2027-01-02

### Added

- `LedgerSheet`: a paper with debit and credit, such as a voucher, written with the keyboard alone. It finds the codes, proposes
  what the sides still lack, keeps its fields and its sums in sight while thousands of lines scroll, and finds one of them.

## 0.17.2 — 2027-01-01

### Fixed

- `DataTable`: the dots of an `outline` reach the next column after a long name too.

## 0.17.1 — 2027-01-01

### Changed

- `DataTable`: the dots of an `outline` are a little darker, so they lead the eye in light mode too.

## 0.17.0 — 2027-01-01

### Added

- `DataTable`: `outline` draws a tree as an outline, such as a chart of accounts: a line only between its top rows, unbroken
  guides below them, and dots from a name to what its second column says.

### Changed

- `DataTable`: on a phone the arrow of a tree row stands on the line of its name, also where the row has several lines, and a
  tree without `count` does not count the rows in its closed branches above the list.

## 0.16.5 — 2027-01-01

### Changed

- `DataTable`: on a phone a tree indents its rows only a little further from the fifth level on, so the deepest rows of a large
  tree, such as a chart of accounts, keep their width.

## 0.16.4 — 2027-01-01

### Fixed

- `DataTable`: with `flush` the column chooser stands in the narrow first column, as in every list. It had a row of its own
  above the table, with nothing else in it.

## 0.16.3 — 2026-12-31

### Fixed

- `FilterBar`: on a phone the ring of a focused control at the edge of its row is no longer cut.

## 0.16.2 — 2026-12-31

### Changed

- The spreadsheets that `DataTable`, `TableExport`, and `tableFile` make are plain black on white. The header row is bold
  over a thin line and has no tint any more.

## 0.16.1 — 2026-12-31

### Changed

- `SheetTable`: on a phone the names of a table of up to 200 rows show whole, on as many lines as they need.

## 0.16.0 — 2026-12-31

### New

- `SheetTable`: an official table to read, with headings in two levels, lines between the cells, sums in bold, and its
  first columns in place while the others scroll. Thousands of rows stay quick.
- `printFile`: prints a PDF that the application holds, without a detour over the downloads.
- `FormRows` counts its rows from `firstNumber`, for those that go on with a list, and `align: "end"` puts the heading of a
  column over the amounts at its right.
- `PdfViewer` also takes a `Blob`, such as the answer of a request.

### Changed

- `FormRows`: numbers and days stand on one line with the texts beside them, no longer a pixel higher.
- `PdfViewer`: a page that fits the width gets no larger than 1¼ of its size on paper, so a letter in a wide window is read
  and not looked at.

## 0.15.0 — 2026-12-31

### New

- `EntryTable`: `groupOf` may return several headings, from the outermost to the innermost, such as a department and its
  projects; each has the sums of all its rows.

### Changed

- `DataTable`: in a narrow table, a text gives way as soon as it does not fit into the `minWidth` of its column. Before, a
  name of 25 letters kept its full width also in a column that needs only 8rem.

## 0.14.0 — 2026-12-31

### Changed

- `WindowDialogHeader`: on a phone, a description that does not fit beside the title stands below
  it, in two lines at most, instead of ending after a word.
- `EntryTable`: only the cells that people type into are tinted, no longer those of other rows in
  the same column, and the sums of a column with `editable: false` are as strong as the others.

## 0.13.0 — 2026-12-31

### New

- `EntryTable`: `note` of a column says before a number what it amounts to, such as the money of a
  percentage, and the `sum` of a `total` also adds up what a function says of each row.

### Changed

- `EntryTable`: on a phone, a number that nobody types stands pale beside those that people type,
  as on a desktop.

## 0.12.0 — 2026-12-31

### New

- `EntryTable`: `min` and `max` of a column may ask the row, and a cell that takes nothing above zero writes the minus by
  itself, for rows that count against the others, such as the refunds among the income.

### Changed

- `Stepper`: on a phone the description of the current step stands under its title, such as the day on which it ends.

## 0.11.0 — 2026-12-31

### New

- `EntryTable`: a column may have a `fallback`, the number in force while its cell is empty, such as an estimate that
  follows from a rate. It stands pale in the field, counts in the sums, and comes back when what was typed is deleted.
- `EntryTable`: a `total` that works itself out from other sums also learns with `isFilled("amount")` whether every row has a
  number there, so a comparison such as "+%12" waits until the last amount is typed.

### Changed

- `EntryTable`: a sum of `total: true` is empty where none of its rows has a number, instead of 0.
- `EntryTable`: a column with `editable: false` keeps its place on a phone, with its number instead of a field and with its
  sums. A column that a phone should leave out has no `editable`.
- `EntryTable`: on a phone the fields of a table without a menu reach the edge at which their sums end, and "Yeniden dene"
  takes the finger a little above and below its letters.
- `EntryTable`: a `ref` or an `onKeyDown` from outside no longer takes the place of its own, without which its columns and
  its keys did not work.
- `CardContent flush`: around an `EntryTable` it drops the padding above and below too, and the last row keeps inside the
  round corners of the card, as around a `DataTable`.
- `WindowDialog`: a window without a field takes the focus itself when it opens, and not the first button of its header.
- `WindowDialogHeader`: a description of which only a letter or two would show beside its title is only read out.

## 0.10.1 — 2026-12-31

### Changed

- `Combobox`, `ComboboxList`: `createLabel` may answer null, and no row offers the typed text then, such as for a code that has another form.

## 0.10.0 — 2026-12-31

### New

- **`EntryTable`** (`common/entry-table`): a table for many numbers typed one after the other,
  such as the amounts of a budget. Enter goes to the next row, the arrows to the cells around, a
  column copied from a spreadsheet fills the rows below, and each number saves itself as its cell
  is left; one that could not be saved stays in its cell and can be tried again. Its head and its
  sums stay in sight, and a phone shows one field beside each name.

### Changed

- **`OverflowTip`** also shows the whole of a text of several lines that "…" cuts (`line-clamp`).

## 0.9.0 — 2026-12-31

### Changed

- **`ActionMenu`** shows the dot of a `radio` option that has an icon at the end of its row, as
  the check of a checkbox, so the icons of a menu stay in one column, and in one colour. The menu
  of the grounds of `MapView` looks like that too.

## 0.8.0 — 2026-12-30

### New

- **`DataTable`** puts the rows of a subject under its name with `groupOf`, on a phone too. Every
  row stays in sight, a sort orders the rows within each group, and a file gets the names as a
  column of its own (`groupLabel`).

## 0.7.0 — 2026-12-30

### New

- **`PictureEditor`** (`common/picture-editor`): a picture on which somebody shows what they
  mean, with a pen, arrows, frames, numbered notes, covers over what nobody else should see,
  and a crop. What is drawn is plain data; **`drawPicture`** (`lib/picture-marks`) makes the
  finished file, in which nothing under a cover is left, and `pictureNotes` gives the words
  of the notes.
- **`takePagePicture`** (`lib/page-picture`) takes a picture of the page as somebody sees it,
  without a question of the browser and without sharing a screen. A `MapView` asks for its
  tiles so that its ground is in it.
- **`ImagePreview`** (`common/image-viewer`): one picture, whole and as large as its place, that
  opens in the viewer when somebody presses it.
- **`AppShellAction`**: an icon button for `AppShellActions` in the colours of the app bar or
  of the frame around the tabs, whose line `AppShellActions` now shares.
- **`WindowDialogAction`**, a small button for the header of a window, and
  **`WindowDialogActions`**, which puts one into the header of every window.
- `startPointerDrag` hands over every place that a fast pointer went through (`through`).
- **`MarkdownViewer`** takes the whole room around it with `fill`, such as the body of a window.
- **`SecretValue`** names its button with `copyLabel`, for a window in which another one copies too.

### Fixed

- **`CopyButton`**, **`SecretValue`**, and **`copyText`** copy on a page without https too, where a
  browser has no `navigator.clipboard`. They only said there that it did not work. The link of a
  **`ReportViewer`** does too; it said nothing. **`writeClipboard`** (`lib/clipboard`) is new for that.
- A **`Badge`** in a line of text or a cell of a table stands in the middle of its line. One with a
  dot stood two pixels lower than one with an icon beside it.
- **`ImageViewer`** shows no "1 / 1" for a single picture, and keeps some room below it.
- A very narrow **`ShareList`**, as on a phone with the largest text, puts the share below the
  value. The two columns left the names so little room that they broke into pieces.
- A **`TreeView`** with check boxes says during a search how much of the whole branch is checked.
  The box said "all" as soon as everything that the search shows was checked, although the rest of
  the branch was not. A press still changes only what the search shows.

## 0.6.0 — 2026-12-30

### Look at this when you update

- **`Button`** sends the form around it only with `type="submit"`. One without a
  `type` sent it too, so somebody who zoomed a map or turned the page of a table in
  a form saved it. A button that saves and does not say so does nothing now.
- **`PageWrapper`** on a phone keeps no room for the floating button any more: 96px stood
  empty under every list. The button hides at the end of the page as it does while the
  page scrolls down, and comes back with the first move up. Only where it covers the last
  row and the page does not scroll far enough to hide it does the page end lower.
- **`useHideOnScroll`** and `hiddenAfterScroll` have no `showAtEnd` any more, which only
  that room needed. A hidden **`Fab`** stays in the order of Tab and shows itself there.
- **`SearchInput`** no longer sends the form around it with Enter. In a form that is
  the search itself (`role="search"`) it still does.

### New

- **`AppShell`** with `pageDescription`: in `pageHeader="bar"` every page shows
  its `description` as a quiet line under the title row. `showDescription` of
  `PageWrapper` decides for one page.
- **`TreeView`** with `sections` sets its top items apart as headings, with a
  line between them, for a long tree of a few large groups. An item may have a
  `badge` before its label, such as its kind in a colour.
- **`ModuleGroup`** puts a heading and a sentence above a `ModuleGrid`, for a
  page that gets its modules from a server page by page.
- **`MapView`** has colours: a shape or a layer takes a `color` of the tags, a
  `mark` for its points and a `look`: `bold` for the answer to a question, which
  stands out from everything else, and `broken` for what is no longer in use.
  A `quiet` layer steps back while the map shows such an answer. For a map that is a
  page of its own, the application keeps where it stands (`defaultPlace`,
  `home`, `target`, and `place` in `onMove`, which `target` takes too, to go back
  to exactly there) and what is chosen (`selected`, `onSelectedChange`), and a
  `still` layer lies on the others without taking their press. `shapes` may be
  left out. The mark `bowtie` is the sign of a valve, `gauge` that of a place
  where something is measured, and `number` a disc with the label in it, for the
  few points that a list beside the map names in an order; a press on one chooses
  it. With `stays` the map keeps its place while the reader chooses such points on
  it one by one.
- **`MapView`** shows which way a line runs, such as the water in a sewer: a
  shape with `direction` has arrows, filled where the way is `known` and hollow
  where it is `assumed`. Those of `shapes` glide for five seconds after they came.
  A `sketch` with `direction` has them while somebody draws, and `MapSign` for the
  words beside the map, there turned the same way with `bearing`.
- **`MapView`** with a `sketch` lets somebody put a point or draw a line: a press
  near a line or a point goes exactly onto it, a place can be dragged, and the
  length stands at the end of the line. A `whole` line takes another course: its
  corners are dragged, pulled out, and taken away. With `picks` its corners are points that
  the map shows already, such as those of a survey: a press takes one in, and another press
  takes it out again. An `area` gets a corner for each press, says in its middle how large
  it is, and goes onto the edges of other areas. The keys draw too. The application keeps
  the places, and says in `card`, a **`MapSketchCard`**, what they mean.
  `maxZoom` lets the reader come closer than the tiles of the ground.
- **`PageWrapper`** with `fills`, for a body that reaches to the bottom of the
  page, such as a map: the floating button of a phone stands over it instead of
  over an empty band. A `MapView` moves its own buttons and its card above it, and
  the last row of a `MapPanel` scrolls out from under it.
- **`MapView`** has a button, "Altlık", that changes the ground of all maps or takes it
  away, and the browser remembers the choice. **`MapBases`** (`common/map-base`) names
  the grounds of an application, such as `openStreetMap` and the new
  `googleSatellite`; without it a map offers the street map and none. A `MapBase` has a
  `label` and an `icon` for this.
- A layer of a **`MapView`** with `overview` fills its areas lightly and outlines them
  wider, for what a map shows from far away, such as the parks of a town.
- A layer of a **`MapView`** with `labelsAbove` writes the names of its areas above them and
  over every other layer, for areas that others fill.
- A **`MapView`** tells the kinds of a layer apart: a layer or a shape in it has a `pattern`
  for its area, such as `grass` or `bricks`, and an `icon`, a pictogram in the middle of
  an area or in the disc of a point. The layer names them in `kinds`, and a button of
  the map opens the key, **`MapKey`**. `common/place-icons` draws what lucide-react
  lacks, such as `SwingIcon` and `BenchIcon`.
- **`ShareStrip`** and **`ShareList`** (`common/share-list`) show what a whole is made of, in the
  colours, patterns and pictograms of a map.
- A `dashed` layer of a **`MapView`** divides the ground, such as neighborhoods.
- **`ActionMenu`** opens at another `side` of its button, and a `radio` choice `closes`
  the menu when it stands alone. After a choice with the mouse its button has the focus
  without a ring.
- **`lib/map-sketch`** measures on the ground: `metersBetween`, `metersAlong`,
  `nearestOnLine`, which says how far along a line a place lies, and
  `bearingBetween`, which way another place lies; and areas with `squareMetersOf`,
  `squareMetersText`, and `crossesItself`, which finds edges that cross.
- **`MapPanel`** stands beside the map that fills a page, and under it on a
  phone. It looks like a page that became narrow: an icon, a name, and a button
  that closes it, and a body of cards, `MapPanelSection`, that scrolls and never
  makes the map higher.
- **`MapSign`** draws the sign of a layer or a shape, also broken or with its
  number, for the words beside a map that speak of it.
- **`RecordList`** with `dense` has low rows for a narrow place. A `RecordRow`
  takes a number at the end of the line of its title (`trailing`), and with
  `onSelect` and `selected` the whole row is one button that chooses the record.
- **`FileUpload`** with `compact` has a box as low as the row of a file, for one file
  among other fields: nothing below it moves when somebody picks it. With `fill` the
  box takes the height of its place.
- **`Alert`** with `flush` reaches from edge to edge at the top of what frames it, such
  as above a table in a window.
- **`WindowDialog`** leads through work in steps: `steps` of the header name them, and
  those that are done lead back. `WindowDialogMain` puts a `WindowDialogAside`, a
  column with what the work is about, beside the body, and both stay from step to
  step. `useWindowIsNarrow` says where a window has no room for it.
- **`LineStops`** draws the points of a line in their order beside the map that shows
  it, as the plan of a tram line does.
- **`DataTable`** with `checkedBar={false}` leaves the number of the checked rows to the
  place around it, and an option of a `CheckboxGroup` that is `partial` has a dash.
- **`formatDecimals`** and `decimalsOf` of `lib/format` write measured values with the
  same digits after the comma, so the numbers of a column stand under one another.

### Changed

- A press on a **`MapView`** takes the area of the highest layer in which it lies, and of
  several in one layer the smallest. The edge of an area below it took the press before.
- **`FileUpload`** with `multiple={false}` puts the chosen file where its box was,
  with a button for another one, "Değiştir": the field is one row high instead of
  a box and a row below it. The label `replace` is the text of that button, which
  was the text of the box, "Dosyayı değiştirin".
- **`PageWrapper`** names the floating button of a phone after a `PageActionMenu`
  that is its only action, with its icon: "Ekle" instead of "İşlemler", and its
  sheet begins with the actions. `actionsLabel` and `fabIcon` still decide.
- **`DescriptionList`** with `layout="record"` fills its rows: nine facts stand in three
  rows of three and not in two of four with one left over, and what the last row
  leaves goes to its last facts. `span` of a `DescriptionItem` says that a fact takes a
  whole row, always (`full`) or only on a phone (`narrow`); `col-span-full` still works.
  Those after a whole row first fill the row above it.
  The label column is up to 12.5rem wide unless `labelWidth` says otherwise.
- **`PageActionToolbar`** has a frame of its own in the page toolbar, apart from the
  other actions, which looked like another choice of a switch such as "Liste" and
  "Harita".
- **`MapView`** takes a press that slips by up to four pixels, as a finger does,
  which moved the map a little before instead of choosing a shape.
- **`MapView`** gives a press to the nearest point or line instead of the one that
  lies on top, to a line of a layer before one of the surroundings, and lets a
  finger miss a thin line by twelve pixels. Of two points or lines of a layer in
  one place it chooses the first, whose label the map shows, and no longer the
  last. The names of the layers stay in one row, as many as stand there whole, with
  a menu that has all of them, and another `base` leaves the map where the reader took
  it. A
  pressed shape does not hide under its own card: the map moves just so far that
  it stands beside it.
- **`MapView`** draws the lines of `shapes` over those of the layers, so the way
  through a network stands out from its pipes. They were hidden under them. The
  labels of the covered lines stay readable on top. The lines of a whole network,
  more than forty, are thin from far away, and the labels of the shapes are light
  enough to read at night. The label of a line stands beside it, never on it.
- **`MapView`** draws a line of a layer that has a `color` in its full colour and 3
  pixels wide instead of 2, and 2.5 from farther away. The chosen one and a `bold`
  one are wider too, and the gaps of a `broken` one grow with its width.
- **`MapView`** leaves more room around its shapes at the top, where the names of
  the layers stand, and at the bottom, for the label of the lowest point.

### Fixed

- **`WindowDialogBody`** kept what sticks to its lower edge, such as the bar of the
  checked rows of a `DataTable`, 16px above that edge, and rows showed below it. On a
  phone with a home bar that bar no longer keeps clear of it a second time.
- **`FileUpload`** lost the focus when somebody removed a file with the keyboard: it
  goes to the box now.
- **`NumberInput`** read "1.250" as 1,25 and emptied itself at "1.250,5". It reads
  a number as Turkish texts write it now, as a `RangeInput` does (`readNumber`):
  dots before groups of three digits stand between thousands, and any other dot is
  a decimal point, as in "2.5" and "0.250", which `readNumber` read as 250. It also
  read "3x5" as 35, and says now that this is no number.
- **`NumberInput`** without its buttons drew its unit at the very edge of the field.
- **`MapView`** lost the focus with the card of a shape when somebody closed the
  card with its button. The focus goes on at the map now, and not at the top of
  the page.
- **`MapView`** left a strip as wide as its close button empty beside the whole
  card of a pressed shape, and cut off the name of a layer that its row does not
  show whole. The buttons of a card are now as wide as the card, and the row shows
  only whole names. It no longer moves while a layer loads.
- **`MapView`** hid itself on a phone under the card of a chosen shape when a
  `MapPanel` stood below it. The card lies over the panel now.
- **`MapView`** hid the chosen line of a layer under a line of `shapes`, such as a
  pipe under the way of its water. It stands out from that line now, in its colour
  and twice as wide.
- **`MapView`** stayed where a double press had taken it when the reader showed the
  shapes in the same moment and had asked their system for less motion.
- **`MapView`** drew the ring of the focus around the whole map after a press
  with the mouse. Now only the keyboard shows it.
- **`PageWrapper`** with `padded={false}` left no room between the slim row and
  the body, so the search over a map touched it.
- **`FilterBar`** faded its last filter on a phone also when nothing more stood
  behind it.
- **`PageWrapper`** with a `subject` cut off the primary action where several others had
  no room beside the name, as on a tablet. They stand in one menu there.
- **`DataTable`** on a phone: two badges beside the name of a card stand one under the
  other, and take at most half of the card. The name no longer breaks inside its words.
- **`DataTable`** on a phone: a button among the facts of a card no longer pushes the
  words beside it out of their line.
- **`FilterBar`** in a tight row cut off the name of an empty field of the type `text`,
  "Baba …", to keep room for letters that nobody had typed.
- A title that is cut off to one line lost the end of its last letter, such as an
  "r" or an "ı". It keeps a pixel for it now.
- **`Select`** on a phone, in a window or a panel, opened its sheet behind that
  window with `radix-ui` 1.9: it took the taps, but nobody saw it.
- **`Select`** pushed the rows of a long list down when it began to scroll,
  because the button that scrolls it took its room from them, so a quick tap could
  land on the next row. On a computer the buttons lie on the rows now; the sheet
  of a phone has none, like that of a `Combobox`.

## 0.5.0 — 2026-12-25

No export was renamed or removed. Every new prop is optional.

### Look at this when you update

- **The focus ring** is a line of 2px in a soft halo; it was the halo alone,
  which was hard to see (1.4:1, now at least 3:1). A control of the
  application's own that gives its border the ring's colour takes
  `--focus-shadow-bordered` (`--shadow-focus-danger-bordered` where it is
  wrong) in place of `--focus-shadow`, or its line is 1px wider there. One that
  draws the ring inside takes `--focus-shadow-inset` in place of
  `inset var(--focus-shadow)`, or the halo shows outside.
- **Buttons under the pointer** go darker in the accents teal, green and amber,
  where they went lighter and their white text lost its contrast. Selected text
  has the colour of the accent, and dark mode has shadows of its own.
- **Default texts** that tests of an application may look for: "Seçiniz" →
  "Seçin" (`ReportParameterForm`), "Rapor süzgeci" → "Rapor filtresi"
  (`ReportViewer`), "İşleme göre süz" → "İşleme göre filtrele" (`AuditViewer`),
  and the description of `AdvancedFilterPanel`. The kit says "filtre"
  everywhere. A screen reader hears "etiketler sağa yaslı" for that choice of a
  `FormViewPreview`, as its menu calls it; it was "etiketler solda, girdiye
  yaslı".
- **A `MultiSelect` in a `Field`** (`AssigneePicker` too) is called by its
  label: a test that finds it by its placeholder ("Seçin") looks for the label
  instead.
- **`ErrorState`** looks like `EmptyState`: an icon in a tile above the message.
- **`DataTable`** cuts off what leaves its frame with `overflow: clip`, not
  `hidden`, so the bar of the checked rows can stick to the screen.
- **Every box of the kit that scrolls is positioned**, and an `AccordionContent`
  too. An `absolute` element of the application in one takes its place from that
  box and scrolls with it, and `offsetTop` counts from there. Before, something
  around the box was the measure. Such boxes are, among others, a `DataTable`, a
  `ChatThread`, a `DialogBody`, a `DrawerBody`, a `WindowDialogBody`, an
  `ActionSheetContent`, a `SidePanel`, a `PopoverContent`, a `HoverCardContent`, a
  `SidebarContent`, a `ScrollArea`, a `ResizablePanel`, a `Toolbar`, a `FormTabs`
  and a panel of a `DockLayout`. What should lie over a whole dialog stands beside
  its body, not in it.
- **The rows of a table** (`DataTable`, `tdClass`) are as high as `--row-h`
  says, also with a badge or a small picture in them: a compact row is a few
  pixels lower. `--row-h` is in rem now and grows with the text size.
- **The header of a `Card`** is up to 15px shorter where its `CardAction` holds
  something small: a button or a badge there stands level with the title.
- **`WindowDialog`** has a larger title (16px, 18px on a phone; it was 14px and
  looked small above the text of the fields), a header of 44px instead of 40px,
  and 4px more room at its left and right edges on a desktop. A part of the
  application's own that reaches the edges of the body takes `--form-bleed` and
  `--form-bleed-top` instead of fixed margins.
- **The page of an `AppShell`** keeps the room of its scroll bar on a short page
  too, on a desktop where the bar takes room: its content is as much narrower.
  `<html>` gets a background and `<body>` a right margin for it
  (`html[data-app-shell]`), so an application sets neither itself.
- **A `PageAction` that is `disabled`** and has a `description` is
  `aria-disabled` now where it is a button, so that the keyboard reaches it and
  its reason: a test that looks for the attribute `disabled` there finds none.
  An action that is given `disabled`, also `false`, has a box around its button.
  Its `className` goes to the box: it is for the place and the width, and
  `variant` for the colours. The box needs a `TooltipProvider` above it, also
  without a `description`. An `AppShell` has one; a test that draws such an action
  alone throws until it is put into one.
- **A link with `disabled` is off**: a `Button`, a `Fab`, a `SidebarItem` or a
  `ToolbarButton` with `asChild`, and a `TabsNavItem`. It is pale, Tab passes it
  by, and it leads nowhere. Before, `disabled` did nothing there, or stopped only
  the pointer.
- **The `className` of a `Combobox`, a `MultiSelect` and a `MultiSelectButton`** is on
  their outermost element on a desktop too, as on a phone: a class for the place in
  a row (`md:w-60`, `flex-1`, `ml-auto`) does something now. That of a `TagInput`
  goes around its message as well, not on its box.
- **A `SecretValue` with `wrap`, and a `CodeBlock` while it wraps**, also one
  without a `language`, have a text with a hyphen, a slash or a similar sign in
  several elements, as a `CodeBlock` with colours has: a test that looks for one
  element with the whole text (`getByText` of Testing Library) reads the
  `textContent` of its `code` instead.
- **A form with an `editable` `DatePicker`, `TimePicker` or `DateTimePicker`** is
  not sent while the text in one of them says no value: `onSubmit` is not called,
  and the focus goes there. The form needs nothing for it. A screen that saves from
  an `onClick` instead reads the new `onValidityChange`
  ([dates.md](docs/components/dates.md#typed-days-and-times-in-a-form)).
- **`FormTabs`** directly in a `WindowDialogBody`: each part scrolls by itself, not
  the body. Code that scrolled the body to something calls `scrollIntoView` on it.
- **`PageTabs`** draws the open tab as one part, `data-slot="page-tab-shape"`, in
  place of its background and its two `page-tab-curve`. The strip stands in a frame
  of its own, `data-slot="page-tabs-frame"`, which takes the `className`.
- **A row of tabs that does not fit** (`TabsList`, `TabsNav`, `PageTabs`) has a menu
  at its end with the tabs that it does not show: "+3" and a chevron. The arrows
  that scrolled the row of a mouse are gone; the wheel, a finger and the keys still
  do.
- **`SearchInput`**: Tab goes from the field to the next one and no longer stops at
  its ×, which Escape does for the keyboard.
- **`Pagination`** leaves out the choice of the page size when all the records
  fit on a page of the smallest one.
- **`ReportViewer`** opens a page in the width of the window but at most at
  120 % (`defaultZoom="auto"`); a wide window made its letters twice the size of
  everything around it.
- **`Accent`** has the value `brand`: an application that lists every accent in
  a `Record<Accent, …>` or a `switch` needs a line for it.
- **`ReportViewerLabels`** has three more words: `otherFormats`, `giveUp` and
  `duration`. An application that writes the whole set, such as a translation,
  adds them: its type check asks for them. A `labels` with some of the words
  stays as it is.
- **`theme-init.js`** of the application may stay as it is. Only one that uses
  `brandColor`, `setBrandColor`, `defaults` or `choices` (below) copies it
  again, or a page shows the kit's look for a moment as it opens.
- **The appearance on a server**: an application that saves it from
  `onAppearanceChange` saves the second argument, the parts that the user chose,
  in place of the whole look. The browser keeps only these too, so everybody
  else follows the application when its institution gives a colour.
- **Peers**: `radix-ui` 1.9, `lucide-react` 1.95 and TypeScript 7.1 are what the
  kit is tested with now; the lowest versions it takes are the same.

### New

- **`MapView`** (`common/map-view`) shows one or a few GeoJSON drawings on an
  OpenStreetMap map. It needs the optional peer `ol`:
  `pnpm add ol` in applications that show a map. With it come `lib/map-shapes`,
  `lib/map`, and `tokenColors` in `lib/chart-theme`. `layers` draws thousands of
  shapes with a legend, `onMove` says what is in sight, and `details` fills the
  card of a pressed shape.
- **`CoordinateMenu`** (`common/coordinate-menu`) saves the corners of a drawing
  as TXT, NCN, CSV, GSI, SDR, KML, KMZ or GeoJSON, and **`CoordinateImport`**
  (`common/coordinate-import`) reads such files. Without a component:
  `lib/coordinate-file`, `lib/coordinate-read`, and `unzip` in `lib/zip`.

- **`Combobox`**: `onCreate` and `createLabel` (a last row that takes the typed
  text), `valueText` (what the field shows while `value` is set but no option
  stands for it, as in `TreeSelect`), and `open` with `onOpenChange` (open the
  list from outside, such as the next field after a choice). `comboboxText` is
  the text of the field.
- **`Button`** with `variant="soft"`: the brand's colour without its weight, for an
  action beside the primary one that should be seen.
- **`PhoneInput`** with `scope="any"`: also "0850 123 45 67", "444 1 234" and a
  number of another country, "+49 151 …", whose value keeps its code. The helpers
  of `lib/phone` take the same scope.
- **`TabsMenu`, `useTabsOverflow`** (`common/tabs-menu`): the menu of the tabs that a
  row has no room for, for a row of tabs of the application's own.
- **The colour of an institution.** `configureAppearance({ brandColor })`, or
  `setBrandColor` once the server has said which: the whole interface, light and
  dark, is drawn from that one colour, and every text on it stays readable.
  `defaults` and `choices` say what users start with and what they may change
  ([theming.md](docs/theming.md#the-institutions-colour-defaults-and-choices)).
- **More contrast** for people who ask their system for it, the high contrast
  themes of Windows, and light paper for a page that is printed in dark mode.
- **`DataTable`**: rows that are checked (`checkable`, `checked`,
  `onCheckedChange`) with a bar of what can be done with them (`bulkActions`),
  a row of totals (`total` of a column), branches that open with a click
  (`togglesBranches`), and a file of every record of a server's list
  (`exportable.loadAll`, `exportable.columns`).
- **`RecordRow`** with `renderLink` is one link to its record, and what stands
  on the row still works.
- **`TreeSelect`**: a field whose value comes from a tree, such as a chart of
  accounts or the units of an organisation. `TreeView` exports what it needs for
  that: `findInTree`, `treePath`.
- **`numberInWords`, `amountInWords`** (`lib/number-words`): a number or an
  amount as a cheque, a receipt or a payment order writes it.
- **Another language**: `KitWords` gives the components other words than the
  Turkish ones, once for the whole application; `english` holds ready ones
  (`lib/words`, `lib/english`). Not every component asks for its words yet.
- **Around a drawing or a document**: `DockLayout`, `ObjectInspector` with its
  fields, `Toolbox`, `Ruler`, `FoldingToolbar`, `GridSizePicker`.
- **Texts and code**: `RichTextEditor`, `TemplateField` (a text with named
  places in it), `CodeField`.
- **`CodeEditor`**: a field for a script or a settings file, in the colours of
  its language, with the numbers of its lines. Tab indents, and Escape before it
  leaves the field. `marks` stand at the line they speak of, such as what a
  checker found, and `CodeBlock` takes them too.
- **`TextDiff`**: two versions of a text line by line, in one column or side by
  side, with equal parts folded. `diffLines` (`lib/text-diff`) gives the lines
  alone.
- **Tags that people define**: `TagBadge`, a name in one of ten colours, also as
  a link, a button, or with a button that removes it; `TagList`, several in one
  line and the others as "+3"; `TagColorPicker` for the form in which a tag is
  made. `tagColor` gives a `Badge` one of these colours (`lib/tag-color`).
- **`Explorer`**: folders and what is in them, gone through as on a desktop.
- **`DescriptionList`** with `layout="record"` shows the facts of one record:
  rows of label and value between hairlines, several beside each other, and two
  beside each other on a phone. `action` of a `DescriptionItem` is a small button
  that belongs to its label.
  `chip` is a chip that belongs to the value, such as a `LegalChip`: it stays on
  the line of the value, is only its icon where the value leaves little room, and
  never cuts a number or a word.
- **`PageWrapper`** with `pageHeader="tabs"` takes a `subject`: the name of the
  record that the page is about, which its tab cuts off, and a quieter line under
  it, at the start of the slim row. They never take more than two lines, and the
  actions beside them never leave the row.
- **`RadioCard`** with a `picture` is a small card for a choice that is quicker
  seen than read, and `FormViewPicture` draws one for each layout of a form.
- **A `FilterFacet` with `initial`** is a filter that a list starts with, such
  as "Durum: Açık": its chip shows it, but it does not count as a filter, and
  "Filtreleri temizle" comes back to it.
- **`FilterBar`** clears what it does not hold itself, such as an advanced
  filter: `filtered` shows "Filtreleri temizle" for it and `onClear` clears
  everything at once. On a phone the button stands at the end of the chips of a
  `joined` bar, where it takes no row of its own. A facet of the type `text` is a
  small field in the bar, for what people type faster than they pick, and
  `searchAutoFocus` starts a page in its search.
- **`ChartNumbers`**: the numbers of a chart as a table without a toggle.
- **`Meter`** with `layout="inline"` is one line, for the cell of a table, and
  an entry of `ModuleLauncher` shows the logo of its application (`picture`).
- **`WindowDialog`** keeps its place while somebody works in it; `Field grows`
  and `FormTabs grows` take the height that is left.
- **`PageAction`**: an action that is off says why everywhere. Its `description`
  shows in a menu too, and as a button in a tooltip that comes with the keyboard
  and with a tap as well. `ToolbarButton` has `disabledReason` for that, and
  `DisabledReason` does it for any other button, also around an `ActionMenu` or in
  it: the menu stays closed. What else either of them is given goes to its button.
- **`useTypedValue`** (`lib/typed-value`): the text of a picker of your own that can
  be typed, and no form is sent while it says no value. `finishTyped` asks the same
  for a button that stores the values of a form without sending it. Its `leave` goes
  to the new `onLeave` of the `PickerField`.
- **`PickerField`** with `leaveOnTab`: Tab closes the list and goes on after the
  field, as a `TimePicker` does it.
- **`ErrorState`** takes a `title` and an `icon`; `ReportViewer` an `autoRun`
  and a handle that prints; `DockLayout` a `narrowBelow`.

### Fixed

- A `DataTable` that scrolls sideways no longer makes the page scroll too. The
  hidden heading of a column of buttons did not belong to the part that scrolls, and
  widened the page. The same held for what is hidden in every other box of the kit
  that scrolls, such as the body of a dialog, a drawer or a window, a list, or a
  popover: the "zorunlu" of a label or the input of a checkbox far down in it
  stretched what is around it. A box of the application's own that scrolls needs
  `relative` for that (`DESIGN.md`, M7).
- Tab in the open list of a `TimePicker` closes it and goes on in the next field; it
  did nothing.
- In a dialog or a drawer, every picker on a `PickerField` opens with the focus on
  its day, its time or its search, as on a page: a `DatePicker`, a
  `DateRangePicker`, a `DateTimePicker`, a `TimePicker`, a `MonthPicker`, a
  `YearPicker`, a `TreeSelect`, a `ColorPicker`, a `KeyValueSelect`, a
  `ForeignSelect`, and one of the application's own. The dialog kept the focus on
  the field, where the arrow keys did nothing.
- A field that is pressed while the list or the calendar of an `editable` picker is
  open keeps the focus. It went back to the picker, and what was typed next with it.
- **`WindowDialog`**: a long title takes a second line on a phone, where its end
  was cut off.
- **`WindowDialog`**: a press in a menu or a panel that opens from its header no
  longer starts to move the window, which swallowed the click.
- Nothing trembles any more when another tab opens. The new content stands there
  at once, without a moment of nothing; a window keeps one height for all of its
  tabs, and its fields their width with and without a scroll bar; the arrows at
  the ends of a row of tabs lie over it instead of pushing it aside; the page
  neither moves sideways with its scroll bar nor jumps up when a shorter tab
  opens; and the open tab of `PageTabs` changes its colour with the page.
- A `LegalChip` or `KvkkChip` with `inline` never breaks the label of a field into
  another line, whatever its width. Beside a value, give it to `chip` of the
  `DescriptionItem` instead of writing it after the text.
- The curves of the open tab of `PageTabs`, of `AppShellPageActions`, and of the
  corner of the page are smooth and meet their straight sides with every choice
  of corners and at every zoom; their steps showed, and with tight or soft
  corners a line of the dark frame stood in the right side of the tab.
- The round corners of a `WindowDialog` are smooth: several layers of colour lay
  on one another there, and the edge showed its steps, most of all around a dark
  header on a screen without a scale.
- After "Filtreleri temizle" of a `FilterBar` the focus stays at the bar; it was
  lost with the button.
- The hint and the error of a `Field` are read out for every picker as well
  (`Combobox`, `MultiSelect`, `DatePicker`, `EntitySelect`, …). `TagInput` and
  `ParcelInput` turn red with the error of their `Field`.
- After a submit a message about the whole form (`FormError`) comes into view;
  it stayed out of sight above a long form.
- The list of a `Combobox`, `MultiSelect` or `ForeignSelect` opens on the
  choice; a long one opened at its top.
- A window that no trigger opened gives the focus back when it closes, also
  `ConfirmDialog` and the others on `AlertDialog`. `MessageDialog`,
  `BusyDialog`, `ProgressDialog` and `CountdownDialog` take the focus as they
  open; it stayed on the page behind them. Where the button has gone with what
  was confirmed, the focus stays at that place.
- A drawer that can be resized opens in its first field, not on its grip. Where
  that one is filled in already, it opens in the first required field that is
  still empty, and a form that comes a moment later, because something is loaded
  first, gets the focus then, unless somebody is at work in the drawer already; it
  stayed on "Kapat". On a touch screen a drawer from the side keeps the focus
  too, as a sheet does, so that no keyboard comes up over it.
- A `WindowDialog` opens in its first field, not on the `LegalChip` beside the label
  of that field.
- A window that begins with a filled `MultiSelect` opens on the field, not on the
  × of its first value, where Enter took that away. After a × the focus stays at
  the field.
- A form cannot store something else than an `editable` `DatePicker`, `TimePicker`
  or `DateTimePicker` in it shows: "2:5" was typed over 03:00, and a press on
  "Kaydet" stored 03:00. A text that is a value but not finished, such as "9", is
  read before the form is sent, also when a key sends it and the focus is still in
  the field. Escape takes back what is being typed and no longer closes the drawer
  around the field with it, and a wrong day in a `DateTimePicker` stays there when
  its time changes. A `ReportViewer` does not run with such a text either, and
  "Sıfırla", saved values and a shortcut take it away.
- The parameters of a report show at once what somebody typed or chose. They showed
  the value before it until the service had answered, while a run took the new one,
  and a second choice in a list took the first one back. A period such as "Bu yıl"
  comes too when something else is chosen before the service has answered. A text
  that it refuses stays beside its reason, and Enter in an amount runs the report
  with it.
- "Bu değerleri kaydet" of a report saves what its fields show. With "31.02.2026" in
  one of them it saved the day before it, and it left out a day that was still being
  typed.
- A link that is off leads nowhere. As a row of an `ActionSheet` it looked ready,
  and a tap opened its page: a `PageAction` or an `ActionSheetItem` with `asChild`,
  or an entry of an `ActionMenu` with `renderLink`.
- A `Combobox` or a `MultiSelect` with a width of its own takes only that in a row.
  On a desktop it took all of it, and pushed the search of a `FilterBar` beside it
  out of the page. Its list is as wide as the field. Without room for both, as on a
  tablet with large text, the search of a `joined` bar keeps 10rem: the field
  narrows, or the bar goes under it where the row wraps.
- The × and the joined buttons of a `DatePicker`, an `EntitySelect` or another
  `PickerField` stay on the field in a row with something taller; they slid below it.
- The buttons at the foot of a `WindowDialog` and of a form are equally wide on a
  phone, also with one that says why it is off.
- The arrow keys of a `Sidebar` pass by a `SidebarItem` that is off; they stopped
  before it. Enter in the search opens the first match that is on.
- A wrapped `CodeBlock`, and a `SecretValue` with `wrap`, end a line at a space, and
  inside a word only where that word alone is longer than a line. They ended it
  anywhere, and half an option of a command reads as a word of its own. `WholeWords`
  (`common/copy-button`) does this for a command in a view of your own.
- A `SidePanel` stays open when a field in it has a use for Escape itself, such
  as a `ButtonInput` with an action on that key; it closed, and what was typed
  in it was lost. A field of your own says so with `data-own-escape`.
- In a narrow card with a `CardAction` the `CardDescription` takes the whole
  width below the title and the action; it stood in what the action left of the
  row, in many short lines. So does the description of a `FormSection` with
  `actions`. A card with such a header that is only as wide as its content needs
  a width now (`w-full max-w-md`, `flex-1`).
- A long word in a `RadioCard`, a `CheckboxCard` or a `SwitchCard` breaks; it
  widened the column and ran under the next card. Their `aside` goes under the
  title before a word of it has no room. A long word breaks in a
  `CardDescription` too.
- `Spinner` with `label={null}` is silent; it said "Yükleniyor". The button of a
  `ConfirmDialog` or an `InputDialog` says once that it waits; a screen reader
  heard it twice.
- A step of a `Wizard` that does not pass goes to its first field with an error
  (`focusErrors`); the focus stayed on "İleri". The message goes with the last
  error, also when a picker puts it right.
- Filters beside a page's title narrow with it, the search first; they ran under
  the menu, or moved above the title while there was still room.
- Every control shows where the keyboard is. The joined buttons of a
  `ToggleGroup`, the panels of `Tabs`, the free times of a `ScheduleView`, the
  pages of `PdfViewer`, the calculator of `CurrencyInput` and a `MarkdownEditor`
  in a ruled form showed nothing; the rows of a `DataTable` and the tabs at the
  bottom of a phone had a faint fill only. Where a box cut off the ring it is
  drawn inside: the headings of a `DataTable`, `ChatThread`, `CheckboxGroup` as
  a list, a `Toolbar` that scrolls. A picture of `PhotoCapture` has it around
  its frame. A `Fab` that the keyboard is on does not slide away.
- A `Fab` that is `disabled` looks so, also as the only action of a page; it
  looked ready and did nothing.
- A `Skeleton` shows on the page and on a tinted part too; it had their colour.
- An `Accordion` keeps its height in a column that is too short; an open section
  was cut off there.
- What sticks to the lower edge of a page (`FormActions`, `Wizard`, `DebtList`,
  `InspectionChecklist`) stands above its fixed footer, not under it.
- A tap of the right mouse button chooses nothing in the menu it opens, and a
  tooltip takes no press from what it names.
- The texts of a chart have the text colour of the theme; they took the colour
  of whatever stood around the chart.
- In the high contrast themes of Windows the series of a chart have their own
  colours (all of them were white or black there), a colour that was picked
  shows, and so do small marks, such as the dot of an unread notification, and
  the ring of a `CodeField`. A `CodeBlock` has an edge at its highlighted lines
  only.
- A long word in the note of a `StatStrip` breaks; it ran out of its card. The
  search box of `ModuleLauncher` keeps to a narrow phone with large text, and
  the `note` of a module takes two lines there; its end was cut off.
- The heading of a day looks the same in `AuditList` and in `NotificationPanel`.

## 0.4.0 — 2026-12-22

No export was renamed or removed.

### Look at this when you update

- The outer element of `RadioCardGroup` and `StatStrip` is a box around the
  grid, that of `Pagination` takes the whole width, and their `className` goes
  on it.
- `--sidebar-current-w` is gone: `data-sidebar` on the frame of the shell says
  how the sidebar stands.
- The header of a window is 40px high instead of 36.

### New

- `WindowDialog` for forms, `FormTabs` with the errors of each tab,
  `FormViewProvider` for one look of every form, `RequiredMark`.
- `AdvancedFilterPanel` and `FilterBuilder` with `lib/filter`: conditions in
  nested groups, or a form to fill in (`view="form"`).
- `DataTable` saves its records as an Excel, OpenOffice, CSV or text file, and
  shows trees.
- Tabs of open pages in the app bar, `SidePanelArea`, `LegalChip` and
  `KvkkChip` beside a label.
- Windows and drawers remember their size (`lib/size-memory`).
- Parts go by their own width, not by that of the screen (`useIsNarrow`,
  `stackBelow`), and a change of the appearance is one fade of the page.
