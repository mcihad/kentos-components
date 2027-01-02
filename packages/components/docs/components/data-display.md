# Data display

## `common/stat-strip` — `StatStrip`, `Stat`, `StatTrend`

```tsx
<StatStrip stats={[{ label: "Olay", value: formatCompact(48210), note: "kotanın %48'i" }]} />;
```

A grid of cards whose columns follow the count and the width of the strip
itself (not of the screen), so no row ends in a hole: two to a row on phones
with an odd last card spanning the row; three stats go 2 → 3, four stay two by
two until four fit (42rem), five go 2 → 3 + 2 → 5 (56rem), six go 2 → 3 → 6.
Seven or more fall back to 2 → 3 → 4 and may leave a short last row. The figure
is larger in a card with the room for it. `className` goes on the box around
the grid.

A stat may carry a `trend` (`StatTrend`): the change since the period before
under the value, an arrow for its `direction` (`up`, `down`, `flat`) and
the change in the colour of its `tone` (`good`, `bad`, `neutral`), then what
it is compared with (`label`). The tone is the news, not the direction: fewer
late tasks is `down` and `good`. A `chart`, such as a `Sparkline` of the
figure, sits at the foot of the card.

```tsx
<StatStrip
  stats={[
    {
      label: "Geciken işler",
      value: "4",
      trend: { direction: "down", text: "2", tone: "good", label: "geçen haftaya göre" },
      chart: <Sparkline points={late} className="h-8 w-full text-primary" />,
    },
  ]}
/>;
```

## `common/data-table` — `DataTable`, types `DataColumn`, `DataTableExport`, `SortState`, `SortValue`

A plain table for showing records (not a spreadsheet): sortable columns, a
column chooser, pagination, a download of the records, loading/refreshing/
empty/error states, row clicks, and a list on phones. No table library: columns are plain objects.
The header is a quiet band of labels: a light fill (`--table-header-bg`),
sentence-case `text-xs` labels in the muted colour, shorter than the rows, a
rule under it firmer than the hairlines between rows; the sorted column
turns `text-strong` with its arrow in the accent. The first column names the
row and is set a little stronger (`font-medium text-strong`). Toolbar, header, cells and
footer share one 16px inset, so the search field, labels and values line up; with the
indicator column the first column starts after it.
End-aligned columns (numbers, dates) use tabular figures.

A cell is one line. A text longer than its column ends in "…" and shows in
full in a tooltip (`common/overflow-tip`): under a resting mouse, while the
row's link has the keyboard's focus and, where a row opens nothing, after a
tap. No cell asks for more than 28rem, though its column grows with the room
there is. In a narrow table the columns of long texts give way first, down to
12rem or their `minWidth`, and those of a `TagList` down to its first tag and
the counter, then the table scrolls sideways. A text is long when it does not
fit into that room. A cell of several parts writes them
like words, a text and an inline badge behind it, so they stay on one line
here and wrap on a phone. `wrap` lets a column run over several lines, for
the rare text that is the point of the table.

The footer starts with "Dışa aktar" (`common/table-export`), to the left of
the pager. Its menu asks for the records, those on the screen ("Bu sayfa") or
all of the list as the search, the filters and the sort leave it ("Tüm
sonuçlar"), and for the kind of file: Excel (.xlsx), OpenOffice (.ods), CSV or
a text document. The file has the columns that show, in their order, with the
`value` of each, so numbers and dates stay numbers and dates; a tree starts
with a "Düzey" column. With `manual` the table knows only a page of the list,
so `exportable={{ loadAll }}` brings the rest; without it only the rows on the
screen can be saved. A column without a `value` is left out, so give it an
`exportValue` if it says something, and also where the `value` is only what
the column sorts by, such as the rank of a status, so the file has the word
that the cell shows. The page needs no export of its own.

With `pageHeader="tabs"` the table only shows the rows: the page puts the
search and the filters of a list in the `filters` of its `PageWrapper`, its
toolbar row above the table. On desktop a narrow indicator column leads the
table. Its header holds the column chooser, an `ActionMenu` behind a columns
icon with a dot while columns are hidden; in its cells a short accent mark
shows the row under the pointer or the focus when rows open something, and
stays on the current row (`selectedRowId`). It stays in place with a frozen
first column and is left out when it would hold nothing. With `flush` it is
there only for the column chooser; a table whose columns are all
`hideable: false` starts at once with its first column, which lines up with
the card's title. With `indicator={false}` the chooser is a labelled button at
the end of the toolbar row instead. The count of the rows stands under them, in the pager's
summary or, with `count` on a table without pages, as "N kayıt" in the
footer.

Headings: with `groupOf` the rows of a subject stand together under its name,
such as the payments of a month, in the order in which the subjects first
appear. For a list that people read by its subjects: nothing has to be opened,
unlike a tree, and no column repeats the same word. Sorting orders the rows
within each group, a page that begins within one names it again, and a file
gets the names as its first column (`groupLabel`). With `manual` the server
keeps the rows of a group together.

Tree rows: with `getSubRows` a row's children hang indented below it while
it is expanded (`expanded`, `defaultExpanded`, `onExpandedChange`). The first
column draws a guide for each level above and a toggle (`subRowsLabel`);
a phone indents less, and from the fifth level on only a little further;
the arrow keys on a focused row open and close it. Sorting orders every
level, browser paging counts the top rows, and `count` counts all of them.
With `togglesBranches` a click on a row with rows below it opens and closes
them and `onRowClick` is for the others: folders and the reports in them.
`outline` is for a tree that people read from top to bottom, such as a chart
of accounts or a table of contents: a line parts only the top rows, what
hangs below one stands close together along unbroken guides, and dots lead
from a name to its second column where that says something. Put the number
and the name in the first column, and give the top rows the stronger type.
A tree with amounts keeps its lines, which lead the eye from column to
column.

Checked rows: `checkable` puts a check box before every row and one in the
header for the rows on the screen, to do something with several of them; it is
called "Tümünü seç" only where these are the whole list. A function says which
rows can be checked (say in the row why the others cannot). A click on the row
still opens it (`onRowClick`). Shift checks every row up to the last one
pressed, the space bar the row that has the focus. While rows are checked a bar stands at the end of the
table and at the lower edge of the screen: the count, those that a search or
another page hides, "Tümünü seç" where the table has more rows than the screen
shows (other pages, closed branches of a tree),
"Seçimi temizle", and the buttons of `bulkActions`. A `ConfirmDialog` that one
of them opens stands beside the table, not in the bar, which goes with the last
checked row. No row moves when it comes, a phone's floating button makes room for it, and it stands above the
fixed footer of a page. The ids stay checked
from page to page, so empty `checked` when the work is done, and after a
search only if the hidden rows should not take part. In a tree a row is
checked alone, without the rows under it (a tree that is ticked by branches is
`TreeView` `checkable`).

Totals: a column's `total` stands under it in a row called "Toplam"
(`totalLabel`), which stays in place with `maxHeight` and `fill`; phones list
the totals under the rows by the name of their columns. A function gets every
row of the list, also those on other pages, and the top rows of a tree. With
`manual` it has only the rows of the page, and the row is called "Sayfa
toplamı" ("bu sayfa" stands under the sum where the server gave others): pass
the sum of the server (a value, not a function) instead.
`opening` (`DataTableOpening`) is a quiet row above them for what they begin
from, which no row of the list is: what stood on an account before the days that
somebody chose.

The branches of a server's tree load when they open (`manual`, and the ids of
`onExpandedChange` say which). What is on the screen is then never all of it, so
its file is the list that `exportable.loadAll` brings, record after record and
without the "Düzey" column; name the place of each with `exportable.columns`.
To search a tree, give it the matching rows with their ancestors and expand
them; `MarkedText` marks the words found.

A table wider than its box scrolls sideways with its first column frozen
(a hairline shadow marks the edge once it scrolls); `maxHeight` makes the rows scroll inside the table under a header row
that stays in place. Both are for tables of dozens of columns. In a box of
fixed height (a dialog, a panel) `fill` does the same without a number: the
table takes the box's height, toolbar and footer stay put and only the rows
scroll, so the footer never sits over the last rows.

On phones the rows become a list: the title (with any `trailing` badge
beside it and a chevron when the row opens something), muted `subtitle`
lines, then the other fields as "label value" pairs that flow and wrap, so
four fields take two lines. The title shows whole. A text under it ends in "…"
after two lines where the row opens its record, which has all of it, and
shows whole where it opens nothing. Past `mobileDetails` fields (6) the rest fold
behind "N alan daha". A bar above the list shows the count ("60 proje") and a
"Sırala" button that opens a sheet (column, then direction). Browser paging
becomes "N proje daha göster" under the list; server paging shrinks to
"‹ 2 / 6 ›" without the range and the page size, so what stands under the rows
is one line whatever the numbers. The row is opened by its title, a real
button stretched over the row, so buttons and links in cells act on their
own. Phones have no column chooser; a choice made on a wider screen still
applies.

```tsx
const columns: DataColumn<Project>[] = [
  { id: "name", header: "Proje", value: (p) => p.name, sortable: true, hideable: false, mobile: "title" },
  { id: "events", header: "Olay", value: (p) => p.events, sortable: true, align: "end",
    cell: (p) => formatNumber(p.events) },
  { id: "owner", header: "Sorumlu", value: (p) => p.owner, hidden: true },
];

// In the browser
<DataTable columns={columns} rows={projects} getRowId={(p) => p.id} pageSize={20} pageSizes={[20, 50]}
           defaultSort={{ id: "events", desc: true }} columnsStorageKey="projects-columns" itemLabel="proje" />

// On the server
<DataTable columns={columns} rows={q.data?.rows ?? []} getRowId={(p) => p.id} manual
           sort={sort} onSortChange={(s) => { setSort(s); setPage(1); }}
           loading={q.isPending} refreshing={q.isFetching && !q.isPending}
           pagination={{ page, onPageChange: setPage, pageSize: 20, total: q.data?.total ?? 0 }}
           exportable={{ loadAll: (load) => fetchEveryPage(sort, load), maxRows: 10_000 }} />

// Several rows at once, and a sum
<DataTable columns={[…, { id: "amount", header: "Tutar", value: (p) => p.amount, align: "end",
             cell: (p) => formatMoney(p.amount), total: (all) => formatMoney(sum(all)) }]}
           rows={payments} getRowId={(p) => p.id} itemLabel="hakediş"
           checkable={(p) => p.state === "waiting"} checked={checked} onCheckedChange={setChecked}
           bulkActions={<Button size="sm" onClick={approve}>Onayla</Button>} />
```

| Prop                                              | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns`                                         | `id`, `header` (also the chooser and phone-card label), `value` (sorting and default cell), `cell`, `sortable`, `align` (`end` for numbers and dates, which also get tabular figures), `width`, `minWidth` (of its long texts), `hideable` (default true), `hidden` (hidden by default), `wrap` (several lines instead of one with "…"), `exportValue` (what a file holds instead of the `value`; `null` leaves the column out), `total` (the sum under the column: a value, or a function of all rows), `mobile` (see below), `className`. |
| `rows`, `getRowId`, `caption`                     | Data, a stable key, the screen-reader caption.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `sort`, `defaultSort`, `onSortChange`             | Controlled or uncontrolled sort. A header click cycles ascending → descending → the data's order; headers carry `aria-sort`. Browser sorting compares numbers, bigints, dates and Turkish text (numeric-aware).                                                                                                                                                                                                                                                                                                                             |
| `manual`                                          | Server mode: the table neither sorts nor pages; it reports choices.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `pageSize`, `pageSizes`                           | Browser paging (resets to page 1 on sort and when the data shrinks).                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `pagination`                                      | Server paging: `Pagination` props rendered under the table.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onLoadMore`, `loadingMore`                       | Cursor lists (more follows, the total is unknown): a "Daha fazla proje göster" button under the rows. Leave `onLoadMore` out on the last page; the noun is `itemLabel`.                                                                                                                                                                                                                                                                                                                                                                     |
| `loading`, `refreshing`                           | Skeleton rows on first load; dimmed rows and waiting controls while a new page or sort loads.                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `empty`, `error`                                  | Replace the rows / the table.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `columnsStorageKey`                               | Remembers hidden columns in the browser. The chooser keeps at least one column and offers "Varsayılana dön".                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `toolbar`                                         | Controls in a row above the table (search, a `FilterBar`), for a table without a page around it, such as one in a dialog; a page in `pageHeader="tabs"` gives them to `PageWrapper` `filters`. They get the full width on phones.                                                                                                                                                                                                                                                                                                           |
| `indicator`                                       | The indicator column with the column chooser and the mark of the row under the pointer and of the current row (desktop only; default on, with `flush` only for the chooser, left out when it would hold nothing); `false` puts the chooser in the toolbar row.                                                                                                                                                                                                                                                                              |
| `count`                                           | "N kayıt" under a table without pages, where the rows are the whole list (default off).                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `exportable`                                      | "Dışa aktar" in the footer (default `true`; `false` where the rows are only for picking). A `DataTableExport`: `loadAll` (every record of a server's list, one page after another; tell `onProgress`, heed `signal`), `maxRows` (with more, the menu asks to narrow the list), `columns` (fields that only the file has, before those of the table, such as the folder of a record that the screen shows by its place in a tree), `fileName` (default the `caption`), `onExport` (instead of the handler of `TableExportProvider`).         |
| `groupOf`, `groupLabel`                           | The heading under which a row stands, and what the headings are ("Dönem"), for the column that a file gets (default "Grup"). Not together with `getSubRows`.                                                                                                                                                                                                                                                                                                                                                                                |
| `getSubRows`                                      | Tree rows: the rows under a row, indented below it while it is expanded, with a toggle in the first column. A tree starts closed; a search opens the way to what it found.                                                                                                                                                                                                                                                                                                                                                                  |
| `expanded`, `defaultExpanded`, `onExpandedChange` | The ids of the expanded tree rows, controlled or not.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `subRowsLabel`                                    | The toggle's name for screen readers (default "Alt satırlar"), such as "Alt departmanlar".                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `togglesBranches`                                 | A click on a row with rows below it opens and closes them; `onRowClick` is for the rows without any.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `outline`                                         | A tree as an outline: a line only between its top rows, unbroken guides, and dots from a name to what its second column says. Not for amounts.                                                                                                                                                                                                                                                                                                                                                                                              |
| `selectedRowId`                                   | The row that a panel beside the table shows: tinted, marked in the indicator column, and `aria-current`.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `checkable`                                       | A check box before every row and one for all of them; a function `(row) => boolean` locks the others.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `checked`, `defaultChecked`, `onCheckedChange`    | The ids of the checked rows, controlled or not, also of those on other pages.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `bulkActions`                                     | Buttons (`size="sm"`) in the bar of the checked rows; a sum of what is checked goes before them.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `checkedBar`                                      | `false` where the place around the table says how many rows are checked and goes on with them, such as the footer of a window: no bar comes then.                                                                                                                                                                                                                                                                                                                                                                                           |
| `totalLabel`                                      | The word before the totals (default "Toplam").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `opening`                                         | A quiet row above the sums for what they begin from: `{ label: "Önceki günlerden devreden", of: { balance: "1.250,00" } }`.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onRowClick`, `rowClassName`                      | Clickable rows (Enter works too). Links, buttons and fields in a cell act on their own, without opening the row.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `renderLink`                                      | Rows that open a page: `(p, props) => <Link to={…} {...props} />` draws the first column (the title on phones) as a real link, and the whole row follows it, also into a new tab. Instead of `onRowClick`.                                                                                                                                                                                                                                                                                                                                  |
| `maxHeight`                                       | CSS max height ("28.75rem", "60svh"): rows scroll inside, the header row stays. A height that ends in half a row shows that there are more. Phones ignore it (the list scrolls with the page).                                                                                                                                                                                                                                                                                                                                              |
| `fill`                                            | The table fills its parent's height (the parent needs one); rows scroll between toolbar and footer under a fixed header row. Phones ignore it.                                                                                                                                                                                                                                                                                                                                                                                              |
| `flush`                                           | No card frame of its own, for a table that fills a card or a panel edge to edge: with a frame of its own there, the line is doubled and the corners do not match. Its first column lines up with the card's title.                                                                                                                                                                                                                                                                                                                          |
| `mobileChevron`                                   | Default `true`: a chevron ends a clickable phone row. `false` where a tap picks the row (a picker) instead of opening it.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `freezeFirstColumn`                               | Default `true`: the first column stays while a table wider than its box scrolls sideways.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `freezeLastColumn`                                | The last column stays too: what people look for in every row, such as the balance of a book (default `false`).                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `mobileDetails`                                   | Fields a phone row shows before "N alan daha" (default 6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `mobileSkipEmpty`                                 | Phones: a field whose `value` is empty is left out of its row instead of showing a dash (default `false`).                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `mobile`                                          | Forces the phone list (`true`) or the table (`false`); by default below md the rows become a list and sorting moves into a sheet.                                                                                                                                                                                                                                                                                                                                                                                                           |

Phone rows place each column by its `mobile` role: `title` (the row's
heading; default the first column), `subtitle` (a muted line under it),
`trailing` (beside the title: a status badge or a code), `leading` (at the
row's start, beside everything else: a check box, an avatar), `detail`
(default: a "label value" pair), `actions` (buttons in a row at the bottom, without a
label; tapping them is not a row click; an empty `header` is read out as
"İşlemler") or `hidden`. A lone icon action
reads best as `trailing` (tapping it is not a row click either). A subtitle
or trailing column with a `value` that is empty for a row is left out of that
card instead of showing a dash. `mobileLayout(columns)` returns the
placement. Without roles a row is a title and "label value" pairs.

Types: `DataTableProps<T>`; `DataTableExport<T>` (see `exportable`); `RowLinkProps` (what `renderLink` spreads on its link); `MobileRole` (`title | subtitle | trailing | leading | detail | actions | hidden`, set per column with `mobile`). `mobileLayout(columns)` splits columns by phone role (used by the phone card; exported for tests and custom row renderers). `groupRows(rows, groupOf)` returns the `RowGroup`s that a table with headings draws. `treeRows(rows, getSubRows, getRowId, expanded, order?)` lists the rows of a tree as they are drawn (`expanded` a set of ids, or `"all"`), each with its `TreeRowInfo` (`depth`, `branch`, `open`); `countTreeRows(rows, getSubRows)` counts the rows on all levels.

## `common/overflow-tip` — `OverflowTip`

The whole of a text that its place cuts with "…", in a tooltip. One of them
serves a whole list or table: it listens on the box around the texts, so a
text needs nothing but `truncate`. `DataTable` has it by itself.

```tsx
const box = useRef<HTMLUListElement>(null);

<ul ref={box}>
  {files.map((file) => (
    <li key={file.id} className="truncate">{file.name}</li>
  ))}
</ul>
<OverflowTip box={box} item="li" />
```

| Prop   | Notes                                                                                                                   |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| `box`  | a ref to the element around the texts                                                                                   |
| `item` | CSS selector of one text in the box; the tooltip stands at it and shows all of its text, when it or a part of it is cut |
| `tap`  | a finger's tap shows the text too, and a second one closes it: only for items whose tap does nothing else               |

A mouse opens it after 400 ms, the keyboard with the focus of a link in the
item. The text in it can be selected and copied. Escape, a press, or a scroll
closes it. Rules: for what is cut only; an explanation is a `Tooltip` or a
line of text. A list for phones shows its texts whole instead. A part that has
a tooltip of its own for its cut text says `data-own-tip`, as a `TagBadge` does,
and is left out.

## `common/ledger-sheet` — `LedgerSheet`, `LedgerField`, `LedgerNumber`, `LedgerNote`, `LedgerRow`, `LedgerEntry`, `LedgerControl`

A paper with two sides that have to be equal, such as a voucher of the
accounts: its fields at the top, lines with a code and an amount, the sums, and
what belongs to the whole at the foot, all between the same vertical lines.
Somebody writes the lines with the keyboard alone. A part of a code or of its
name opens the list of codes below the line, Enter takes the marked one and
leads from cell to cell, an empty amount shows pale what the sides still lack
and Enter takes it, `=` writes it, the arrows lead to the line above and below,
and Ctrl+Delete deletes a line. A code that is there already goes on at its own
side, as in a payment to several firms. A code can ask for a record, such as the firm of
a debt: the cell beside it then finds one by its name or its number, proposes
the last ones before somebody types, and keeps words that nobody took from its
list. An empty line always waits at the end. With more
than sixteen lines a search stands among the names of the columns: it finds a
code and an amount by their beginning and everything else by its words, and what
it found stays while somebody changes it. Amounts in rows that exist already are
an `EntryTable`.

| Prop of `LedgerSheet` | Type / values                                                                         | Notes                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `caption`             | `string`                                                                              | required: what the lines are, for screen readers                                                                                                                                                           |
| `lines`               | `LedgerLine[]`                                                                        | `{ id, code, name, subject?, mark?, picksSubject?, subjectHint?, subjectId?, subjectOfCode?, text, debit, credit }` of `lib/ledger-lines`                                                                  |
| `onLinesChange`       | `(lines) => void`                                                                     | without it the sheet is only read                                                                                                                                                                          |
| `search`              | `LedgerSearch`: `(text, signal) => Promise<LedgerChoices>`                            | groups (`LedgerChoiceGroup`) of `LedgerChoice`s with what is on each; `hasMore` asks for a narrower search                                                                                                 |
| `searchSubject`       | `LedgerSubjectSearch`: `({ code, text, further }, signal) => Promise<LedgerSubjects>` | the records for a line whose code has `picksSubject`, in named groups of `LedgerSubject`s; an empty `text` asks for proposals, and `further` in the answer names a last row that asks again with `further` |
| `subjectIcon`         | `(line) => icon`                                                                      | the sign of a chosen record                                                                                                                                                                                |
| `formatSubject`       | `(line) => ReactNode`                                                                 | the chosen record in a sheet that is only read, such as a link to its page                                                                                                                                 |
| `added`               | `LedgerLine[]`                                                                        | lines that follow from the others, pale below them; more than eight, and on a phone all, stay one closed line with their sums                                                                              |
| `addedAction`         | `ReactNode`                                                                           | at the end of the heading of the added lines, such as a button that leaves them out                                                                                                                        |
| `errors`              | `LedgerErrors`: by `id` and cell                                                      | an empty cell says the message in its own place, a full one under the pointer                                                                                                                              |
| `head`, `aside`       | `LedgerField`s, a `LedgerNumber`                                                      | stay in sight while the lines scroll; where they take more than half of the sheet, they scroll away, and the names of the columns stay                                                                     |
| `checks`              | `ReactNode`                                                                           | beside "Borç ve alacak eşit", which the sheet says itself; what one row does not hold goes on in the next                                                                                                  |
| `foot`                | `LedgerRow`s                                                                          | below the sums                                                                                                                                                                                             |
| `formatCode`          | `(code, quiet) => ReactNode`                                                          | such as the account in bold                                                                                                                                                                                |
| `groupIcon`           | `(group) => icon`                                                                     | the sign of a group in the list of codes                                                                                                                                                                   |
| `labels`              | `LedgerLabels`                                                                        | the names of the columns, what the empty line and an empty record ask, the heading of the added lines (`added`) and the sums that count them (`addedSum`), and what is on the found codes (`amount`)       |
| `handle`              | `Ref<LedgerSheetHandle>`                                                              | `focusLine(index, cell)` leads to a cell, such as the one that a message is about                                                                                                                          |

`LedgerField` is a `Field` whose cell is the frame of its control: `from` and
`to` say over which columns it stands (`code`, `name`, `text`), and `wide`
gives it the whole row on a phone; on a tablet two stand beside each other. What
opens or empties a filled field shows under the pointer or with the focus, and
`LedgerControl` gives a control at the foot the same frame and quiet.
`LedgerNumber` says the number of the paper
at the other side, with a `note` below it and an `action` beside its name.
`LedgerRow` has a `title`, with an `action` beside it such as the button that
adds an entry, and three entries beside both, or five below them
(`layout="five"`), one over each column; an entry is a `LedgerEntry` with its
small `label`, and an empty `<span />` keeps a place empty. On a phone they
stand below each other, where `begins` draws a line above an entry that begins
something else, such as another person. `LedgerNote` is one sentence over the whole width, such as what
the lines do not say. Other types: `LedgerSheetProps`.

```tsx
<LedgerSheet
  caption="Fişin satırları"
  lines={lines}
  onLinesChange={setLines}
  search={(text, signal) => findAccounts(text, signal)}
  searchSubject={(asked, signal) => findFirms(asked, signal)}
  head={
    <LedgerField from="code" to="text" label="Açıklama" required wide>
      <Input value={text} onChange={(event) => setText(event.target.value)} />
    </LedgerField>
  }
  aside={<LedgerNumber label="Yevmiye no" value="1.204" note="kaydedince kesinleşir" />}
  className="md:max-h-[calc(100svh-12rem)]"
/>;
```

Rules: give it a height on a desktop, so a long one scrolls in itself; only the
lines in view are drawn. A `LedgerChoice` says with `picksSubject` whether its
line asks for a record, and brings one along with `subjectId`, `subject`, and
`mark` when it is nearly always the same, such as the office that gets a tax.
That one goes again with its code, and the line marks it with `subjectOfCode`;
one that somebody chose stays as long as the code asks for a record. Whoever
types behind one that came with the code means the line, so the record stays:
Backspace at the beginning of the cell, or Delete in an empty one, lets it go,
and the list opens. One that somebody chose is marked as soon as the keyboard
comes into the cell, so the first letter looks for another. Where the codes ask
for records of different kinds, such as a firm here and a budget there,
`subjectHint` says in the empty cell which one. Lines that come from a server
need `picksSubject`, `subjectHint`, and `subjectOfCode` too, because nobody
chooses their codes anew.
Where the sheet is narrower than a tablet, each line is a block, and
a tap opens it in a sheet of its own.

## `common/entry-table` — `EntryTable`, types `EntryTableProps`, `EntryColumn`, `EntryChange`, `EntrySum`

Many numbers typed one after the other, with the keys of a spreadsheet, such
as the amounts of a budget beside those of last year. There is no "Kaydet":
each number is saved as its cell is left. Records that open a page are a
`DataTable`, and a few rows that are saved with their form are `FormRows`.

| Prop                        | Type / values                            | Notes                                                                                                          |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `columns`                   | `EntryColumn<T>[]`                       | see below; exactly one without a `width`, the names, which takes the room that is left                         |
| `rows`, `getRowId`          | `T[]`, `(row) => string`                 | required                                                                                                       |
| `rowName`                   | `(row) => string`                        | required: what people call a row; its fields are named after it, "Su, 2028 teklifi"                            |
| `caption`                   | `string`                                 | required: what the table lists, for screen readers                                                             |
| `onSave`                    | `(changes: EntryChange<T>[]) => unknown` | required; `{ row, columnId, value }`, `null` for an emptied cell. Return a promise                             |
| `groupOf`                   | `(row) => string \| string[]`            | headings between the rows, each with the sums of its rows; several stand below each other, the outermost first |
| `totalLabel`                | `string`                                 | the word before the sums at the end ("Toplam")                                                                 |
| `onUnsavedChange`           | `(count: number) => void`                | how many typed numbers are not saved, for a question before the page is left; the browser asks by itself       |
| `loading`, `empty`, `error` | `boolean`, `ReactNode`, `ReactNode`      | skeleton rows; instead of the rows; instead of the table                                                       |
| `flush`                     | `boolean`                                | without its own card, edge to edge in one; set the inset with `[--cell-edge:…]`, as in a dialog                |
| `mobile`                    | `boolean`                                | forces the phone (true) or desktop (false) layout                                                              |

| `EntryColumn`     | Type / values                             | Notes                                                                                                                                                                                                                                                             |
| ----------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`, `header`    | `string`                                  | an empty header is that of the menu of a row, read out as "İşlemler"                                                                                                                                                                                              |
| `width`, `align`  | `"7.5rem"`, `start \| end`                | numbers stand at the end by themselves                                                                                                                                                                                                                            |
| `value`           | `(row) => number \| null`                 | the number of the cell                                                                                                                                                                                                                                            |
| `fallback`        | `(row) => number \| null`                 | the number in force while a cell is empty, such as an estimate from a rate: pale, part of the sums                                                                                                                                                                |
| `note`            | `(row, shown) => ReactNode`               | what the number amounts to, such as the money of a percentage: small and pale before it, in a column of its own above the sums; the number has room for "100" then, and for "100,00" with `decimals`                                                              |
| `cell`            | `(row, shown) => ReactNode`               | anything else; `shown("amount")` is a number of its row as it stands on the screen, saved or not                                                                                                                                                                  |
| `editable`        | `boolean`, `(row) => boolean`             | people type it: its cells are tinted, and its sums strong. `false` for a number of the same kind that nobody types: it follows from the others, or the list is finished. A phone keeps it in the place of a field                                                 |
| `decimals`        | `number`                                  | digits after the comma, 0 by default                                                                                                                                                                                                                              |
| `min`, `max`      | `number`, `(row) => number`               | 0 as the lowest by default; what is typed beyond a limit becomes it. With a `max` of 0 a number gets its minus by itself                                                                                                                                          |
| `total`           | `true`, `(sum, isFilled) => ReactNode`    | a sum in every heading and at the end, empty where no row has a number; a function works it out from other sums, `sum("before")`, or from what a function says of each row, `sum((row) => …)`, and `isFilled("amount")` says whether every row has a number there |
| `optional`        | `boolean`                                 | leaves when there is no room for it, the first one first                                                                                                                                                                                                          |
| `mobile`, `short` | `title \| subtitle \| trailing`, `string` | its place on a phone, where the others are left out; the shorter header for the line under a title                                                                                                                                                                |

```tsx
<EntryTable
  caption="Giderler"
  rows={lines}
  getRowId={(line) => line.id}
  rowName={(line) => line.name}
  groupOf={(line) => line.activity}
  columns={[
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    {
      id: "before",
      header: "2027 bütçe",
      short: "2027",
      width: "7rem",
      value: (line) => line.before,
      total: true,
      mobile: "subtitle",
    },
    {
      id: "amount",
      header: "2028 teklifi",
      width: "7.5rem",
      value: (line) => line.amount,
      editable: true,
      total: true,
    },
  ]}
  onSave={(changes) => save(changes).then(setLines)}
/>;
```

Keys: a cell that gets the focus has its whole number chosen, so typing
replaces it. Enter and ↓ go to the next row, Shift+Enter and ↑ to the one
before, ← and → from the end of the number to the cell beside it, Tab as
everywhere. A block that was copied from a spreadsheet fills the cells from
the one with the focus, down the rows and over the typed columns: an empty
cell and a word leave the number that is there, a row that cannot be typed
into keeps its line, and a warning says how many found no row.

Rows that count against the others, such as the refunds among the income of a
budget, hold numbers below zero, so every sum is a plain sum. Give their cells
`min={(line) => …}` and `max={(line) => (line.isRefund ? 0 : …)}`: people type or
paste "250.000", and the cell takes −250.000.

Percentages: a column whose numbers are shares says with `note` what each
amounts to, and its `total` adds that up instead of the shares:
`total: (sum) => formatNumber(sum((line) => partOf(line)))`.

Saving: one save runs at a time, and what is typed meanwhile goes with the
next one, so two numbers of one record never overtake each other. End the
promise of `onSave` when `rows` have the new numbers, and take the version of
a record from the `row` of its change, not from an earlier drawing. The sums
follow what is typed at once. "Kaydedildi" stands beside "Toplam" for a
moment, and only a slow save shows a spinner in its cell. When the promise
fails, the number stays in its cell, in red: Enter or "Yeniden dene" tries
again, Escape gives the saved one back, and the browser asks before the page
closes. Say the reason yourself, in a toast. A number that was typed last is
saved although the page is left.

The other props of a `div` go to its box, such as a `ref` with which a page
brings the table into sight or leads into its first empty cell. An `onKeyDown`
hears a key before the table does.

Two levels of headings, such as a department and its projects: `groupOf`
returns both, `groupOf={(line) => [line.department, line.project]}`. Only the
outermost has a strip of colour, and the sums of each count every row below it.
A list that nobody types into any more, whose headings people read, is an
`EntryTable` as well: give the column that they come for `editable: false`.

The head stays at the upper edge of the screen and the sums at the lower one
while the page scrolls, so no box of its own may scroll around the table
(`overflow-hidden` on a parent keeps them inside it; use `overflow-clip`).
Phones, and a place too narrow for the columns that are not `optional`, get a
list: one typed column stands beside the name, or below it where large letters
leave no room, and several stand below it, two in a row.

## `common/sheet-table` — `SheetTable`, types `SheetColumn`, `SheetRow`

An official table to read, such as the forms of a budget or a trial balance: many narrow columns with lines between
them, headings in two levels, and sums in bold. It fills its box and scrolls in it. The headings stay at the top, `total`
at the bottom, and the `pinned` columns at the left. Where these would take the room of the others, such as on a phone, only the one that `grows` stays, a little narrower: the codes slide away, and the name of a row stops at the edge. Where the codes alone would fill the view, it begins with the names, and the codes wait to the left. Beyond 200 rows it
only draws those in view.

```tsx
<SheetTable
  caption="Program sınıflandırması"
  columns={[
    { id: "code", group: "Kod", header: "Program", width: 72, align: "center", pinned: true },
    { id: "name", header: "Açıklama", width: 260, grows: true, pinned: true },
    { id: "budget", group: "2026", header: "Bütçe ödeneği", width: 116, align: "end" },
    { id: "spent", group: "2026", header: "Harcama", width: 116, align: "end" },
  ]}
  rows={[{ id: "2", tone: "sum", cells: ["2", "Şehircilik", "48.200.000", "31.450.000"] }]}
  total={{ id: "total", cells: ["", "Genel toplam", "48.200.000", "31.450.000"] }}
  className="h-[32rem]"
/>;
```

| Prop      | Type / values                                                                     | Notes                                                                                                                                                                                                                              |
| --------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `caption` | `string`                                                                          | the name of the table for a screen reader                                                                                                                                                                                          |
| `columns` | `SheetColumn[]`: `id`, `header`, `group?`, `width`, `grows?`, `align?`, `pinned?` | `width` in pixels for text of the usual size; larger text makes the columns wider. Neighbours with the same `group` stand under one heading. One column `grows` into the room that is left. Only the first columns can be `pinned` |
| `rows`    | `SheetRow[]`: `id`, `cells`, `tone?`                                              | a cell for each column, already formatted. In a row with fewer cells the last one spans the columns that are left, for a heading or a note. `tone`: `"sum"` adds up others, `"heading"` names what stands below                    |
| `total`   | `SheetRow`                                                                        | the sum of all rows                                                                                                                                                                                                                |
| `loading` | `boolean`                                                                         | grey bars in place of the rows                                                                                                                                                                                                     |
| `empty`   | `ReactNode`                                                                       | what stands there without rows                                                                                                                                                                                                     |

Every row has one line, 32 pixels high; a text that does not fit ends in an ellipsis, and a pointer on it shows the whole.
Where the names give way to the numbers, such as on a phone, each has two lines, and in a table of up to 200 rows as many as it needs. In a wide view the column that `grows` takes a
part of the room that is left, and the others share the rest, so the numbers stay near their names.
Give the box a height with a class. Records that people sort, filter, and open are a `DataTable`, and numbers that
somebody types an `EntryTable`.

## `lib/sheet-layout` — `sheetHeadings`, `pinnedOffsets`, `sheetPlaces`, `rowsInView`, types `SheetPlace`, `SheetPlaces`, `SheetHeading`

What `SheetTable` works out without a page: which heading stands over which columns, where the pinned columns begin, and
which rows are in view at a place of the scroll bar.

## `lib/ledger-lines` — `ledgerSums`, `ledgerGap`, `gapFor`, `sideFor`, `afterEnter`, `findLines`, `withCode`, `withSubject`, `isBlankLine`, `isWholeCode`, `ledgerCells`, types `LedgerLine`, `LedgerSide`, `LedgerCell`, `LedgerGap`

The arithmetic of a `LedgerSheet` without a page: `ledgerSums(lines)` adds up
both sides, exact to the kuruş, `ledgerGap(sums)` says which side lacks how
much (null when they are equal), `gapFor(lines, id)` what the amount of one
line would have to be, and `sideFor(lines, line)` on which side somebody most
likely writes it. `withCode(line, code)` and `withSubject(line, record)` are
what another code or another record changes in a line. `afterEnter` is where
Enter leads from a cell, and `findLines(lines, text, format)` what the search of
a long sheet finds.

## `lib/entry-grid` — `columnsThatFit`, `columnWidths`, `headedRows`, `pastedCells`, `entryMove`, types `FitColumn`, `EntryHeading`, `EntryBlock`, `EntryMove`

What `EntryTable` works out without a page: which columns have room beside the
names and how wide each one is, the rows under their headings (`headedRows`),
the cells in a text that a spreadsheet copied
(`pastedCells`, `null` for a single one), and where a key leads
(`entryMove`, `null` where the field keeps it).

## `lib/entry-queue` — `createEntryQueue`, `isUnsaved`, types `EntryQueue`, `EntryDraft`, `EntryDrafts`, `EntryState`

The saves of `EntryTable`, one after the other: `add` takes typed values,
`retry` tries those again that failed, `drop` gives one up, and `settle`
forgets those that the rows have by now. `onChange` hears what is `waiting`,
`saving`, `saved`, or `failed`. For another list whose values save themselves.

## `common/table-export` — `TableExport`, `TableExportProvider`, types `TableExportScope`, `TableExportLoad`, `TableExportInfo`, `TableExportHandler`

"Dışa aktar": a ghost button whose menu (a sheet on phones) saves the records
of a list as an Excel, OpenOffice, CSV or text file. `DataTable` has it in its
footer; use it directly only for a list of another kind.

```tsx
<TableExport
  title="Abonelikler"
  columns={["Abone", "Tüketim"]}
  scopes={[
    { id: "shown", label: "Bu sayfa", count: 20, rows: () => valuesOf(page.items) },
    {
      id: "all",
      label: "Tüm sonuçlar",
      count: page.total,
      limit: 10_000,
      rows: async ({ signal, onProgress }) => valuesOf(await loadEveryPage(signal, onProgress)),
    },
  ]}
/>;
```

| Prop                             | Notes                                                                                                                                                                                                                                                                                                             |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`, `fileName`              | what the file lists; the file's name without its day and ending (default the title): `abonelikler-2026-12-21.xlsx`                                                                                                                                                                                                |
| `columns`                        | the headers                                                                                                                                                                                                                                                                                                       |
| `scopes`                         | one or two `TableExportScope`: `id` (`shown`, `all`), `label`, `count`, `limit` (with more records the choice is off, and the menu says so; without a `count` the export stops after it has loaded them), `rows(load)` with the values of each row                                                                |
| `onExport`                       | a `TableExportHandler`, run once the file is ready and before it is saved, with a `TableExportInfo` (`title`, `fileName`, `format`, `scope`, `count`, `columns`); when it fails, no file is saved, and once it is done, the file is saved in any case; the stop button aborts the `signal` of its second argument |
| `disabled`, `iconOnly`, `mobile` | waits; the icon alone, beside a pager on a phone; forces the sheet or the dropdown                                                                                                                                                                                                                                |

`rows` gets a `TableExportLoad`: tell `onProgress(done, total)`, shown beside
the button as "300 / 1.245", and heed its `signal`, which the stop button
aborts. An error shows as a toast with "Yeniden dene": a plain `Error` with
its `message`, so throw a Turkish one, and any other, such as a `TypeError`,
as an unexpected error, which `reportError` hands to the page.

`<TableExportProvider onExport={…}>` around the application gives every table
the same handler, such as one that records each export on the server. A table
with an `onExport` of its own does not call it.

## `common/record-list` — `RecordList`, `RecordRow`, type `RecordLinkProps`

A few records that need no columns, sorting or paging: API keys, members, open
sessions, linked accounts. Every row has the same order, so lists on one page
line up.

```tsx
<RecordList aria-label="Üyeler">
  <RecordRow
    leading={<UserAvatar name="Ayşe Yılmaz" />}
    title="Ayşe Yılmaz"
    badge={<Badge variant="secondary">siz</Badge>}
    description="ayse@ornek.com, son etkinlik 3 dk önce"
    actions={
      <Button variant="ghost" size="sm">
        Çıkar
      </Button>
    }
  />
</RecordList>;
```

| `RecordRow`   | Notes                                                                              |
| ------------- | ---------------------------------------------------------------------------------- |
| `title`       | required; the record's name                                                        |
| `leading`     | an avatar or icon, level with the title                                            |
| `badge`       | beside the title: a status, a type                                                 |
| `trailing`    | a number at the end of the line of the title: how many, how far                    |
| `description` | muted text under the title                                                         |
| `actions`     | buttons, a switch, a select at the end; under the text where the row is too narrow |
| `children`    | more about the record under the row (an `Alert`)                                   |
| `renderLink`  | makes the whole row one link: `(props) => <Link to={…} {...props} />`              |
| `onSelect`    | makes the whole row one button that chooses the record                             |
| `selected`    | it is the chosen one: a tint, a bar at its start, and `aria-current`               |

`renderLink` is for a row that opens its record: a press anywhere on it follows
the link, also into a new tab, and an arrow at its end shows that. The link is
one stop of the Tab key and is named by the `title`, which holds no link of its
own then. Buttons, switches and other links on the row keep their own use.
`onSelect` is for a row that only chooses its record, such as the place that the
map beside the list then shows.

`RecordList flush` drops the list's own frame, for a list that fills a titled
card edge to edge; its rows line up with the card's title. `dense` makes the rows
hardly higher than a control, for a narrow place such as a `MapPanel`: a small
sign in a column of its own, a name, a number at the end. On a phone they stay as
high as a finger needs.

Rules: one line about a record, not a paragraph; past about ten records, or
when people compare values, use `DataTable`.

## `common/permission-matrix` — `PermissionMatrix`, type `PermissionMatrixLabels`

The role × permission table (yetki matrisi), built for hundreds of both:
rows and columns are windowed (only visible cells are drawn), permission
names stay on the left and role names on top, and permissions fold by
`group`. "İzin ara" matches every word against label, id, group and
keywords; "Rol ara" (past 8 roles, or `roleSearch`) narrows the columns.
A column header ticks the permissions shown for that role and counts them
(`12/216`); a group row ticks its group (a minus when some are held). On
phones one role is edited at a time, picked from a searchable list, in
taller rows.

| Prop                               | Notes                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `roles`                            | `PermissionRole[]`: `{ id, label, description?, locked? }`; locked ones are read-only |
| `permissions`                      | `Permission[]`: `{ id, label, group?, description?, keywords? }`                      |
| `value` / `onValueChange`          | `PermissionGrants`: permission ids by role id                                         |
| `baseline`                         | the saved grants: changed cells are tinted, counted, and can be undone                |
| `readOnly`, `roleSearch`, `labels` | view only; force role search on or off; texts                                         |

```tsx
<PermissionMatrix
  roles={roles}
  permissions={permissions}
  value={grants}
  onValueChange={setGrants}
  baseline={saved}
/>;
// save: permissionChanges(saved, grants)
```

Rules: the table is an ARIA `table` with row and column headers and a
labelled check box per cell ("Memur: Ruhsat · Sil"). The colour of a
changed cell is repeated in its label ("(değişti)") and in the count.

## `lib/permissions` — `hasPermission`, `setPermissions`, `grantState`, `permissionChanges`, `permissionRows`, `visibleColumns`, types `PermissionRole`, `Permission`, `PermissionGrants`, `PermissionChange`, `PermissionRow`

| Export                                               | Result                                                  |
| ---------------------------------------------------- | ------------------------------------------------------- |
| `hasPermission(grants, role, permission)`            | whether the role holds it                               |
| `setPermissions(grants, role, ids, on)`              | new grants with `ids` given or taken (others untouched) |
| `grantState(grants, role, ids)`                      | `"none"`, `"some"` or `"all"`                           |
| `permissionChanges(before, after, roles?)`           | `{ role, permission, granted }[]`, the cells to save    |
| `permissionRows(permissions, { query, closed })`     | group headings and permission rows as drawn             |
| `visibleColumns(scrollLeft, viewport, width, count)` | the column range to draw in a fixed-width strip         |

## `common/pagination` — `Pagination`, `pageWindow`, `pageSizeChoices`

`page` (1-based), `onPageChange`, `pageSize`, `pageSizes` +
`onPageSizeChange` (a "20 / sayfa" select, which adds a `pageSize` that is no
choice, as from an address), `itemLabel`, `summary`, `disabled`, and
either `total` (numbered: "21–40 / 245 hata", first/previous, page numbers
with gaps, next/last) or `hasNextPage` (cursor APIs: previous/next only). It
takes the width it is given and goes by that, not by the screen: under 52rem
"2 / 13" stands for the numbers and the arrows lose their words, under 28rem
first and last go too (`compact` asks for this shortest form in any room). With
a single page the navigation is left out (and in cursor mode the "Sayfa 1"
label too), and with no more records than the smallest of the `pageSizes` that
choice as well. `summary={false}` leaves out "21–40 / 245" while there are
pages to turn, for a narrow list that counts its records elsewhere, as
`DataTable` does on a phone. `pageWindow(page, pageCount)` returns the numbers
and gaps shown.

Type: `PaginationProps`.

## `common/table` — `theadClass`, `thClass`, `trClass`, `tdClass`

Class strings for native tables, matching `DataTable`: a header band of
sentence-case labels (light fill, muted `text-xs`, a firm rule under it),
16px cell inset, density-driven row height (`--row-h`, also with a badge or a
small picture in the row), quiet hover. Numbers: `text-right tabular
whitespace-nowrap`. Put the table in a box of its own
(`relative overflow-x-auto`, focusable with `useScrolls`), so that a narrow
screen scrolls it instead of cutting it off; for more than a few columns render
a list on phones (`md:hidden` list + `hidden md:block` table).

## `ui/avatar` — `Avatar`, `AvatarImage`, `AvatarFallback`, `AvatarStatusDot`, `AvatarBadge`, `AvatarGroup`, `AvatarGroupCount`

`Avatar` `size`: `xs | sm | default | lg | xl | 2xl` (20–64px); `shape`:
`circle` (people) or `square` (organizations, projects). `AvatarStatusDot`
`status`: `online | away | busy | offline`. `AvatarGroup` overlaps its
children with a ring in the surface colour; `AvatarGroupCount` closes it
with "+N".

Types: `AvatarSize` (`xs`…`2xl`), `AvatarShape` (`circle | square`), `AvatarStatus` (`online | away | busy | offline`); `avatarStatusLabels` maps a status to its Turkish label ("Çevrimiçi", …).

## `common/user-avatar` — `UserAvatar`, `UserAvatarGroup`, `avatarTone`, type `AvatarPerson`

```tsx
<UserAvatar name="Ayşe Yılmaz" src={user.avatarUrl} size="lg" status="online" tooltip />
<UserAvatar name="Nilüfer Belediyesi" shape="square" />
<UserAvatarGroup label="Atananlar" people={assignees} max={4} />
```

Without a picture the initials (one letter at `xs`) appear on a soft fill
in one of the eight categorical colours, chosen from the name
(`avatarTone`), so a person keeps their colour everywhere. `tooltip` shows
the name and status on hover, or on a tap on touch screens. `UserAvatarGroup` shows `max` avatars, folds
the rest into "+N" with their names in its tooltip, and leaves status dots
out (they would be covered).

## `common/copy-button`, `lib/clipboard` — `CopyButton`, `SecretValue`, `WholeWords`, `copyText`, `writeClipboard`

`CopyButton value label?` copies and toasts "Kopyalandı"; `SecretValue value
copyLabel? wrap?` shows a key/DSN in a code box with a copy button and cuts a
long value with an ellipsis, or with `wrap` breaks it over lines, for a key or a
command that is shown once and must be read whole; `copyText(text, done?)` for
custom triggers, and `writeClipboard(text)` copies without a message and answers
whether it did. All of them work on a page without https too, where a browser has
no `navigator.clipboard`. `WholeWords text` is the letters of a command for a view that
wraps it itself, in an element with `whitespace-pre-wrap wrap-anywhere`: a line
ends at a space, not behind a hyphen, and inside a word only where that word
alone is longer than a line.
