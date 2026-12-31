# Basics

Small parts reused across lists, filter bars and wizards. Showcase page:
"Temel parçalar".

## `common/relative-time` — `RelativeTime`, `useNow`

`RelativeTime` renders `formatRelative` ("az önce", "5 dk önce", then a
date) in a `<time dateTime>` and keeps it current: every instance shares
one ticker (15 s, only while the tab is visible). Props: `date` (Date,
ISO string or ms), `live` (default true; false freezes it), `tooltip`
(default true: the exact date and time on hover, or on a tap on touch
screens; false puts it in `title`).
The first render shows the absolute date so server and client agree.
`useNow(live)` exposes the shared clock.

## `common/filter-chip` — `FilterChip`, `FilterChipGroup`, `FilterChipItem`

Rounded toggles above a list. `FilterChipGroup` is a Radix ToggleGroup
(`type="multiple" | "single"`, one tab stop, arrow keys); `FilterChipItem`
takes `value`, `icon`, `count`, and `countLabel`, what screen readers read
for the count in place of the bare number, such as "42 kayıt". A standalone
`FilterChip` is a toggle
button (`selected`, `aria-pressed`); with `menu` it shows a caret and is a
dropdown trigger (`selected` tints it); with `toggle={false}` it opens
something else, such as a panel, without `aria-pressed` (`selected` tints it,
as `AdvancedFilterButton` does). Selected chips use the accent and
swap the icon for a check. `joined` draws a chip as a square segment of a
joined `FilterBar`: no border or corners of its own, the bar draws the frame
and the lines between segments, the focus ring is drawn inside.
`iconOnlyOnMobile` shows only the icon and the count below `md`, and keeps
the icon, tinted, while selected; screen readers still read the label. It
suits a chip pinned beside scrolling facets, as `AdvancedFilterButton` is. A
joined `FilterBar` without facets marks its trailing chips `data-alone`, and
there the label shows on a phone too, because the row has room for it.

## `common/filter-bar` — `FilterBar`, `FilterFacetChip`, `isFilterActive`, `activeFilterCount`, `filterValueLabel`, types `FilterFacet`, `FilterValue`, `FilterValues`

The filter row above a list: a search field and one chip per facet. An idle
chip names its facet ("Uygulama"); an applied one names its value too
("Uygulama: e-Belediye", several: "Uygulama: 3 seçili") and carries an ×
that removes it, so the row is itself the summary of what is applied. A
facet chip opens its options as a dropdown on desktop and a bottom sheet on
phones (built on `ComboboxList`), with a search box above seven options;
picking the applied option again removes it. On phones the chips form one
row under the search field that scrolls sideways (`scrollbar-none`) and
fades at its end while more stands there. Once anything applies, "Filtreleri
temizle" resets every facet and the search. The bar sees only these: where an advanced filter or a control
of your own narrows the list too, `filtered` shows the button for it and
`onClear` clears everything at once.

A facet of the type `text` is a small field in the row itself, for a value that
people type faster than they pick, such as the city that tells two people of one
name apart. Its name always shows ("Şehir: ankara"), Escape and × empty it, Tab
goes on to the next one, and it waits for `searchDelay` like the search. Its width stays the same while
somebody types; in a narrow bar it gives room before the row scrolls. Until somebody types, that room belongs
to the name, so it is not cut off.

`joined` draws the search field and the chips as one control instead of
apart: one frame like a field's, square chips divided by hairlines, the
chips beside the field from `md` and in a sideways-scrolling row under it on
phones. From `md` the bar keeps one row: in a narrow row the field narrows to
10rem, then the facets scroll, before "Filtreleri temizle" and `children`
leave the row; only a frame below 20rem lets them wrap. Beside another control
the bar keeps these 10rem too: that one narrows, or the bar goes under it where
the row wraps. `trailing` holds chips after the facets, such as
`AdvancedFilterButton`: with `joined` they are segments at the end of the frame
that never scroll away with the facets.
"Filtreleri temizle", `children` and `summary` stay outside the frame; on
phones the button is the last segment of the chips instead, "Temizle", so it
takes no row of its own.

```tsx
<FilterBar
  search={query}
  onSearchChange={setQuery}
  searchDelay={300}
  searchPlaceholder="Ad veya e-posta ara"
  facets={[
    { id: "status", label: "Durum", icon: CircleDotIcon, options: statuses },
    { id: "app", label: "Uygulama", type: "multiple", options: apps },
    { id: "locked", label: "Kilitli", type: "toggle" },
    { id: "city", label: "Şehir", type: "text", maxLength: 40 },
  ]}
  values={filters}
  onValuesChange={setFilters}
  summary={`${formatNumber(total)} kullanıcı`}
/>;
```

| Prop                                                                     | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `facets`                                                                 | `FilterFacet[]`: `id`, `label` (a noun), `icon`, `type` (`single` default, `multiple`, `toggle`, `text`), `options` (`ComboboxOption[]`), `searchable` (default: more than seven options), `maxLength` of a `text`, `hidden` (a filter this user may not use), `initial` (the option the list starts with, such as "Açık": the chip shows it, it does not count as a filter, and "Filtreleri temizle" comes back to it; give it in `values` until somebody chooses otherwise). |
| `values`, `onValuesChange`                                               | `FilterValues` by facet id: an option value, a list, `true` for a toggle, the words of a `text`; `null` removes. The whole object is reported.                                                                                                                                                                                                                                                                                                                                 |
| `search`, `onSearchChange`, `searchDelay`                                | The search field appears with `onSearchChange`; `searchDelay` (ms, default 0) waits for typing to pause, for server searches, also in a facet of the type `text`. The field follows `search` when the app changes it; an app that stores it trimmed keeps the space just typed.                                                                                                                                                                                                |
| `searchPlaceholder`, `searchLabel`, `searchMaxLength`, `searchAutoFocus` | Placeholder ("Ara"), accessible name (default: the placeholder), the most characters the field takes (e.g. the server's limit). `searchAutoFocus`: the page starts in the field, for a list whose first step is always a search; a phone waits for a tap.                                                                                                                                                                                                                      |
| `summary`                                                                | Result text at the row's end ("248 kullanıcı"), announced politely as it changes.                                                                                                                                                                                                                                                                                                                                                                                              |
| `filtered`, `onClear`                                                    | Something that the bar does not hold filters too (an `AdvancedFilterButton` in `trailing`, a control in `children`); clears all of it, called in place of `onValuesChange` and `onSearchChange`.                                                                                                                                                                                                                                                                               |
| `children`                                                               | Extra controls after the chips.                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `label`, `clearLabel`, `clearShortLabel`, `mobile`, `className`          | Group name ("Filtreler"), reset text ("Filtreleri temizle"), what the reset shows in a joined row on a phone ("Temizle", a part of `clearLabel`, so change both together), forced presentation, classes.                                                                                                                                                                                                                                                                       |
| `joined`                                                                 | Search field and chips as one control (see above); default `false`, apart.                                                                                                                                                                                                                                                                                                                                                                                                     |

`FilterFacetChip` is one facet on its own (`facet`, `value`, `onValueChange`,
`removeLabel`, `clearLabel` "Filtreyi kaldır", `delay` for a `text`, `mobile`,
`joined` for a segment of a joined bar). Helpers:
`isFilterActive(value)` (empty strings, lists and `false` do not filter),
`activeFilterCount(facets, values)`, `filterValueLabel(facet, value,
manyLabel?)`.

## `common/filter-builder` — `FilterBuilder`, `FilterValueEditor`, types `FilterValueEditorProps`, `FilterBuilderLabels`

The builder of an advanced filter: conditions of a field, a comparison and a
value, joined in groups by "Tümü" (and) or "Herhangi biri" (or), groups
inside groups up to `limits.maxDepth`. The data and its JSON are in
`lib/filter`; the fields come from the list (`FilterField[]`). Use it inside
`AdvancedFilterPanel`; alone only where a filter is edited in a form.

| Prop                     | Type / values                                               | Notes                                                                |
| ------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------- |
| `fields`                 | `readonly FilterField[]`                                    | name, label, type, operators; choices, value list, records           |
| `value`, `onValueChange` | `FilterGroup`, `(group) => void`                            | controlled; `emptyFilter()` to start                                 |
| `limits`                 | `Partial<FilterLimits>`                                     | adding stops at `maxConditions`; "Grup ekle" goes at `maxDepth`      |
| `errors`                 | `Record<conditionId, string>`                               | shown under the condition, which turns red                           |
| `renderValue`            | `(props: FilterValueEditorProps) => ReactNode \| undefined` | the form's own component for a value; undefined: `FilterValueEditor` |
| `labels`                 | `Partial<FilterBuilderLabels>`                              | Turkish by default ("Koşul ekle", "Tümü", "Herhangi biri", …)        |
| `mobile`                 | `boolean`                                                   | forces the phone or desktop pickers                                  |

```tsx
<FilterBuilder
  fields={fields}
  value={draft}
  onValueChange={setDraft}
  renderValue={(p) => (p.field.type === "records" ? <Records {...p} /> : undefined)}
/>;
```

`FilterValueEditor` draws a value by its type and operator: `Input` for a
text, `NumberInput` (two without −/+ for `between`), `DatePicker` or `DateRangePicker`
(days as "2026-12-21"), `Segmented` Evet/Hayır, a `Select` or `MultiSelect`
of the choices, and codes typed apart by commas for value lists and records,
which an app replaces with its own pickers through `renderValue`. The layout
follows the builder's width: on a phone the field and ×, then the
comparison, then the value; wider the field and the comparison side by side;
from 36rem one row, except `between`, whose two values keep the room under
the field and the comparison. A new condition waits for its field; picking one sets
the comparison its type needs most (`contains`, `in`, `equal`).

## `common/filter-form` — `FilterForm`, type `FilterFormLabels`

An advanced filter as a form to fill in: each condition is a field with its
name and its value, without a choice of the field or the comparison. For a
filter that a person made once with `FilterBuilder` and uses every day, such as
a saved template. `AdvancedFilterPanel` shows it with `view="form"`; alone it
stands on a page or in a dialog. Props as `FilterBuilder`: `fields`, `value`,
`onValueChange` (only the values change), `limits`, `errors`, `renderValue`,
`labels`, `mobile`.

```tsx
<FilterForm fields={fields} value={draft} onValueChange={setDraft} renderValue={renderValue} />;
```

A field left empty is no condition (`toWire` leaves it out); a yes or no
offers "Tümü" as well. A comparison that nobody expects, such as "büyük veya
eşittir", stands beside the name in a small muted text, and a condition without
a value, such as "boş", as a text. A group joined in another way than the one
around it has a title ("Bunlardan herhangi biri yeterli"). Its labels, columns
and density are those of the application's forms (`FormViewProvider`). The data
behind it is in `lib/filter`: `filterStructure` to save it, `fillFilter` to
show the values of the filter in force, `withoutValues` to empty it.

## `common/advanced-filter` — `AdvancedFilterButton`, `AdvancedFilterPanel`

The advanced filter of a list. `AdvancedFilterButton` is a chip for
`FilterBar`'s `children` (or `EntitySelect`'s `filters`): "Gelişmiş filtre"
with the number of conditions in force (`count`), which screen readers read
as "Gelişmiş filtre 2 koşul", and `aria-haspopup="dialog"`.
A phone shows only its icon and the count, so the facets keep the row, and
its label too where no facet stands beside it; screen readers read the label.
`AdvancedFilterPanel` holds a `FilterBuilder` with "Temizle" and "Uygula".
On a desktop it opens 640px wide, so each condition stands on one row, and
480px as a form, which leaves more of the list in sight, with
a header as high as the top bar beside it (`DrawerHeader bar`); its
description is for screen readers on every screen.

| Prop                                                                            | Notes                                                                                                                                                            |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`, `onOpenChange`                                                          | the chip toggles it                                                                                                                                              |
| `fields`, `value`, `onValueChange`, `limits`, `errors`, `renderValue`, `labels` | passed to `FilterBuilder`                                                                                                                                        |
| `view`, `formLabels`                                                            | `"form"`: the conditions as a form to fill in (`FilterForm`); `"builder"` (default) also chooses the fields and comparisons                                      |
| `onApply`, `onClear`                                                            | "Uygula", or Enter in a field, gives the conditions to the list (returning false keeps the panel open, such as while a value is missing); "Temizle" removes them |
| `applied`                                                                       | false notes "Uygulanmamış değişiklikler var." beside the buttons                                                                                                 |
| `found`                                                                         | what the list shows now, such as "20 başvuru", in the place of that note once nothing waits; a phone leaves it out                                               |
| `error`                                                                         | a message about the whole filter, such as one that is too long, above the buttons                                                                                |
| `templates`                                                                     | above the builder: the saved structures of the list and saving one                                                                                               |
| `closeOnApply`                                                                  | default: on phones only                                                                                                                                          |
| `sizeStorageKey`                                                                | remembers the width the user dragged it to (default `kentos-advanced-filter-size`), and that of a form under `<key>-form`                                        |
| `title`, `description`, `applyLabel`, `clearLabel`, `pendingLabel`, `mobile`    | Turkish defaults; forced presentation                                                                                                                            |

```tsx
<FilterBar joined search={search} onSearchChange={setSearch} facets={facets} values={values} onValuesChange={setValues}
  trailing={<AdvancedFilterButton joined count={countConditions(parseFilter(applied))} aria-expanded={open} onClick={() => setOpen(!open)} />} />
<AdvancedFilterPanel open={open} onOpenChange={setOpen} fields={fields} value={draft} onValueChange={setDraft}
  applied={serializeFilter(draft) === applied} onApply={() => setApplied(serializeFilter(draft))} onClear={clear} />;
```

Desktop: a resizable drawer from the right without a
backdrop; the page stays usable and a click on it keeps the panel open,
"Uygula" changes the list and the panel stays open; the chip, × or Escape
closes it. Phones: a sheet from the bottom with a backdrop, which "Uygula"
closes. Inside a dialog, such as the window of `EntitySelect`, a desktop opens
it in the dialog itself, at the right of the table, which narrows; a splitter
stands between them, and it works the same (`SidePanelArea`). Rules: keep the
applied filter in the address, send only
`serializeFilter(draft)` (incomplete conditions are left out), and give the
form's own components for value lists and records through `renderValue`.

## `lib/filter` — `toWire`, `fromWire`, `parseFilter`, `serializeFilter`, `filterStructure`, `fillFilter`, `withoutValues`, `withKnownFields`, `countConditions`, `totalConditions`, `isConditionComplete`, `emptyFilter`, `newCondition`, `newGroup`, `defaultOperator`, `changeField`, `changeOperator`, `reshapeValue`, `valueShape`, `operatorLabel`, `isFilterOperator`, `isFilterGroup`, `updateNode`, `appendNode`, `toIsoDay`, `fromIsoDay`, `defaultFilterLimits`, types `FilterOperator`, `FilterFieldType`, `FilterField`, `FilterChoice`, `FilterLimits`, `FilterMatch`, `FilterCondition`, `FilterGroup`, `FilterNode`, `WireCondition`, `WireGroup`, `FilterValueShape`

The advanced filter as data. A `FilterGroup` is being edited (each part has
an `id` for the screen); the list receives a `WireGroup`:
`{ match: "and" | "or", conditions: [{ field, operator, value }, { match, conditions }] }`.

- `toWire(group)` leaves out conditions without a field or a value and the
  groups they empty (null when nothing is complete); `serializeFilter` is its
  JSON text, undefined when empty. `parseFilter(text)` and `fromWire(json)`
  read it back, leaving out what is not a filter.
- `filterStructure(group)` keeps every condition with a field, without its
  value: the structure a template saves. `withKnownFields(group, fields)`
  drops conditions whose field or operator a list no longer has.
  `fillFilter(structure, values)` puts the values of a filter in force back
  into it, or is null when the structure cannot make that filter;
  `withoutValues(group)` empties it.
- `countConditions` counts the complete conditions (of a `FilterGroup` or a
  `WireGroup`: the chip's number); `totalConditions` every one (the limit).
- `valueShape(op)`: `none` (`isEmpty`, `isNotEmpty`), `range` (`between`,
  `[from, to]`), `list` (`in`, `notIn`) or `one`. `changeOperator` reshapes
  the value; `changeField` keeps operator and value on a field of the same
  type; `newCondition(field?)` starts with `defaultOperator(field)`.
- `operatorLabel(op, type)` names it in Turkish ("içerir", "şu günden önce").
- `updateNode(group, id, change)` replaces or (null) removes a part anywhere;
  `appendNode(group, groupId, node)` adds one.
- Days travel as "2026-12-21": `toIsoDay(date)`, `fromIsoDay(text)`.
- `defaultFilterLimits`: 3 levels of groups, 20 conditions, 50 values, 200
  characters of text, 8000 characters of JSON.

## `common/tag-input` — `TagInput`

Free-text tags in one field (`value`, `onValueChange`). Enter or a comma
adds (also when the comma arrives as text from a phone keyboard); a pasted
list split on commas, semicolons or new lines adds each item; Backspace in
an empty field selects the last tag, a second one removes it. Duplicates
(Turkish case-insensitive) are skipped. `validate` returns an error sentence
to reject a tag (shown under the field, the text stays to be fixed);
`normalize` cleans tags (default trim); `max` hides the field when reached;
`className` is for the whole of it, such as a width in a row.
Tags are `Badge`s with a remove button (`removeLabel`). For a known list of
options use `MultiSelect`; a single removable label is
`<Badge onRemove>`.

## `common/stepper` — `Stepper`, `Step`

`Stepper` takes `current` (earlier steps are complete), `orientation`
(`horizontal | vertical`) and `label`. `Step` takes `title`,
`description`, `state` (`complete | current | upcoming | error`, overriding
the derived one), `href` or `onClick` (a link or button, e.g. back to a
finished step) and, in vertical steppers, children shown under the current
step. The current step has `aria-current="step"`; each step announces its
state. On phones, and with less than 8.5rem for each step, a horizontal stepper
keeps only the numbered circles and writes "Adım 2/4: …" underneath, with the
description of this step.

Type: `StepState` (`complete | current | upcoming | error`).

## `common/wizard` — `Wizard`, `WizardStep`, `wizardNav`, `canJumpTo`, `clampStep`, `settleCheck`, `runCheck`, types `WizardCheck`, `WizardCheckFn`, `WizardOutcome`, `WizardNav`

A multi-step form: the `Stepper`, one `WizardStep` at a time, "Geri" and
"İleri" below. Use it when a form is too long for one screen or its steps
depend on each other; a short form is a page with a `Field` per control.
When `onComplete` succeeds, replace the wizard (with `SuccessState` or a new
page): "Gönder" stays active otherwise and the form could be sent twice.

| Prop                                     | Type / values              | Notes                                                                          |
| ---------------------------------------- | -------------------------- | ------------------------------------------------------------------------------ |
| `value`, `onValueChange`                 | `number`, `(step) => void` | controlled step index; `defaultValue` (0) when uncontrolled                    |
| `onComplete`                             | `WizardCheckFn`            | runs when the last step passes; same results as `validate`                     |
| `completeLabel`                          | `string`                   | the last step's button, "Gönder"; also `nextLabel` "İleri", `backLabel` "Geri" |
| `progressLabel`                          | `(step, total) => string`  | phone header, "Adım 2 / 4" (`step` counts from 1); `label` names the stepper   |
| `failedMessage`, `completeFailedMessage` | `string`                   | shown when a `validate` / `onComplete` throws or rejects                       |
| `focusErrors`                            | `true`                     | a step that does not pass goes to its first `Field` with an `error`            |

`WizardStep` takes `title` (stepper and heading), `description`, `validate`
and the step's fields as children. `validate` (`WizardCheckFn`, sync or
async) runs before "İleri": return a message to block and show it in the form
error above the buttons, `false` to block while the fields show their own
errors, anything else (`undefined`, `true`) to pass. Async validation shows
the button's `loading` state and disables "Geri". A throw or rejection blocks
with `failedMessage`. While a message shows, the stepper marks the step as
failed.

```tsx
<Wizard value={step} onValueChange={setStep} onComplete={submit} className="max-w-2xl">
  <WizardStep title="Başvuran" validate={() => (name ? undefined : "Adınızı ve soyadınızı yazın.")}>
    <Field label="Ad soyad" htmlFor="name">
      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
    </Field>
  </WizardStep>
  <WizardStep title="Onay">…</WizardStep>
</Wizard>;
```

Behaviour: the root is a `<form>` (Enter in a field presses "İleri"; do not
nest it in another form). A step that does not pass goes to its first `Field`
with an `error`, also one that the server sends later, or else to the message.
Editing a field clears the message, and so does the last `error` that goes: a
picker, or a value that your code sets, sends no input event. Moving to a step
moves focus to its heading. Only the current step is mounted: keep field
values in state, not in the DOM.
"İleri" always validates; the stepper only goes back to passed steps (no
forward jumps past an unvalidated step). After `onComplete` passes, swap the
wizard for a `SuccessState` (`common/states`) with `autoFocus`: the wizard's
focus goes with it, and the state's title takes it.

Phones: no stepper; a header with "Adım 2 / 4", the step title and a thin
progress bar. The buttons stick to the bottom of the scrolling area (above
`--shell-bottom` and the safe area), split 50/50 (a lone "İleri" is full
width); from `md` they sit at the end, primary rightmost. The buttons stick
at `--wizard-bottom` (default `--shell-bottom`, else 0): inside a scroll
container of its own set `className="[--wizard-bottom:0px]"`, above a fixed
page footer set it to the footer's height. Sticky positioning does nothing
inside an ancestor with `overflow: hidden`.

Pure helpers (tested): `wizardNav(current, count)` returns `WizardNav`
(`first`, `last`, `back`, `next`, `progress`); `canJumpTo(target, current,
count)` (back only); `clampStep`; `settleCheck(result)` turns a
`WizardCheck` into a `WizardOutcome`; `runCheck(check, failedMessage)` runs a
`WizardCheckFn` (sync results stay sync).

## `common/tree-view` — `TreeView`, `TreeNode`, `TreeCheckState`, `TreeSelectKeys`, `filterTree`, `findInTree`, `treePath`

WAI-ARIA tree from `nodes` (`id`, `label`, `text` for type-ahead and search
when `label` is not a string, `code` an identifier shown in mono beside the
label, `keywords`, `icon`, `badge` before the label for the kind of the item,
`aside` at the end of the row, `children`, `hasChildren` for branches loaded on
demand, `disabled`). Expanded and selected are controlled
(`expanded` + `onExpandedChange`, `selected` + `onSelect`) or not
(`defaultExpanded`, `defaultSelected`). One tab stop; Up/Down, Right (open,
then enter), Left (close, then parent), Home/End, `*` (open all siblings),
type-ahead, Enter/Space to select. Clicking a branch row selects it and
toggles it.

For a tree beside a drawing or a map, which shows what is selected there:
`selected` takes several ids (the first is scrolled into sight), `onSelect`
gets the keys that were held (`TreeSelectKeys`), `toggleOnSelect={false}`
leaves a branch as it is when it is chosen, `onActivate` hears a double press,
`onItemContextMenu` comes before the menu of an `ActionContextMenu` around the
tree, and `dense` sets the rows as low as a small control.

For a tree beside which the chosen item is described, `selectOnFocus` chooses
the item that the arrow keys, Home/End and the letters come to, so the
description follows them. Without it the keys only move the focus, and
Enter/Space choose.

For a long tree of a few large groups, such as the permissions of each module,
`sections` sets the top items apart: their names and icons stand out, a line
runs between them, and a thin line leads along what is below an item.

| Prop                                             | Notes                                                                                                                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `checkable`                                      | A check box on every item instead of selection (`aria-multiselectable`, `aria-checked`). Space toggles; Enter opens a branch or toggles a leaf; a leaf row click toggles.      |
| `checked` / `defaultChecked` / `onCheckedChange` | Ids of the checked **leaves** (`string[]`). A branch is `true` when all its enabled leaves are checked, `"mixed"` (`TreeCheckState`) when some are; toggling it sets them all. |
| `query`                                          | Filters with `filterTree`, opens the branches leading to matches (search-only; clearing restores `expanded`) and marks the words in string labels and `code`.                  |
| `empty`                                          | Rendered instead of the tree when `query` matches nothing or `nodes` is empty.                                                                                                 |

`filterTree(nodes, query)` returns the nodes a search shows: every word
(Turkish-insensitive, `lib/search`) must occur in the item's text, `code` or
`keywords` or in an ancestor's; ancestors of matches stay, a matching branch
keeps its whole subtree. `[]` means no match (count or draw your own empty
state); an empty query returns `nodes`. `findInTree(nodes, query)` lists only
the matches, without the way to them; `treePath(nodes, id)` the items from the
top down to one, for a breadcrumb or a summary. In a form field: `TreeSelect`.

```tsx
<SearchInput value={query} onValueChange={setQuery} aria-label="İzin ara" />
<TreeView
  label="Rolün izinleri"
  nodes={tree} // module → record type → { id, label, code, aside, disabled }
  checkable
  checked={checked}
  onCheckedChange={setChecked}
  query={query}
  empty={<EmptyState title="Eşleşen izin yok" />}
/>
```

Rules: `checked` holds leaf ids only, branches are derived. A disabled item
keeps its state and its aside stays readable: say there why it is locked; a
disabled branch locks the boxes below it. While a query is active the box of
a branch still says how much of the whole branch is checked, and a press
changes only the leaves shown. With `checkable`, `selected` and
`onSelect` are unused. Lazy branches (`hasChildren` without `children`)
cannot be checked until loaded. Rows with `code` take two lines on phones;
an aside too wide to sit beside the label drops under it (wrap long badge
text in `<span className="truncate">`). Put the tree in a column that can
shrink (`min-w-0`, `grid-cols-1`) so long labels truncate.

## `common/marked-text` — `MarkedText`

A text with the words of a search marked, Turkish-insensitive like the
kit's search (`matchRanges` of `lib/search`): `text` and `query`, the rest
of a `span`'s props. Use it in a table cell or a list row that a search
narrowed, such as the names in a tree table; `TreeView` marks its own.

```tsx
cell: (unit) => <MarkedText text={unit.name} query={query} />;
```
