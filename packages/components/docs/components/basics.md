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
takes `value`, `icon`, `count`. A standalone `FilterChip` is a toggle
button (`selected`, `aria-pressed`); with `menu` it shows a caret and is a
dropdown trigger (`selected` tints it). Selected chips use the accent and
swap the icon for a check. `joined` draws a chip as a square segment of a
joined `FilterBar`: no border or corners of its own, the bar draws the frame
and the lines between segments, the focus ring is drawn inside.

## `common/filter-bar` — `FilterBar`, `FilterFacetChip`, `isFilterActive`, `activeFilterCount`, `filterValueLabel`, types `FilterFacet`, `FilterValue`, `FilterValues`

The filter row above a list: a search field and one chip per facet. An idle
chip names its facet ("Uygulama"); an applied one names its value too
("Uygulama: e-Belediye", several: "Uygulama: 3 seçili") and carries an ×
that removes it, so the row is itself the summary of what is applied. A
facet chip opens its options as a dropdown on desktop and a bottom sheet on
phones (built on `ComboboxList`), with a search box above seven options;
picking the applied option again removes it. On phones the chips form one
row under the search field that scrolls sideways (`scrollbar-none
fade-end`). Once anything applies, "Filtreleri temizle" resets every facet
and the search.

`joined` draws the search field and the chips as one control instead of
apart: one frame like a field's, square chips divided by hairlines, the
chips beside the field from `md` and in a sideways-scrolling row under it on
phones. In a narrow row the field narrows to 10rem before the chips scroll.
"Filtreleri temizle", `children` and `summary` stay outside the frame.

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
  ]}
  values={filters}
  onValuesChange={setFilters}
  summary={`${formatNumber(total)} kullanıcı`}
/>;
```

| Prop                                                  | Meaning                                                                                                                                                                                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `facets`                                              | `FilterFacet[]`: `id`, `label` (a noun), `icon`, `type` (`single` default, `multiple`, `toggle`), `options` (`ComboboxOption[]`), `searchable` (default: more than seven options), `hidden` (a filter this user may not use).               |
| `values`, `onValuesChange`                            | `FilterValues` by facet id: an option value, a list, `true` for a toggle; `null` removes. The whole object is reported.                                                                                                                     |
| `search`, `onSearchChange`, `searchDelay`             | The search field appears with `onSearchChange`; `searchDelay` (ms, default 0) waits for typing to pause, for server searches. The field follows `search` when the app changes it; an app that stores it trimmed keeps the space just typed. |
| `searchPlaceholder`, `searchLabel`, `searchMaxLength` | Placeholder ("Ara"), accessible name (default: the placeholder), the most characters the field takes (e.g. the server's limit).                                                                                                             |
| `summary`                                             | Result text at the row's end ("248 kullanıcı"), announced politely as it changes.                                                                                                                                                           |
| `children`                                            | Extra controls after the chips.                                                                                                                                                                                                             |
| `label`, `clearLabel`, `mobile`, `className`          | Group name ("Filtreler"), reset text ("Filtreleri temizle"), forced presentation, classes.                                                                                                                                                  |
| `joined`                                              | Search field and chips as one control (see above); default `false`, apart.                                                                                                                                                                  |

`FilterFacetChip` is one facet on its own (`facet`, `value`, `onValueChange`,
`removeLabel`, `clearLabel` "Filtreyi kaldır", `mobile`, `joined` for a
segment of a joined bar). Helpers:
`isFilterActive(value)` (empty strings, lists and `false` do not filter),
`activeFilterCount(facets, values)`, `filterValueLabel(facet, value,
manyLabel?)`.

## `common/tag-input` — `TagInput`

Free-text tags in one field (`value`, `onValueChange`). Enter or a comma
adds (also when the comma arrives as text from a phone keyboard); a pasted
list split on commas, semicolons or new lines adds each item; Backspace in
an empty field selects the last tag, a second one removes it. Duplicates
(Turkish case-insensitive) are skipped. `validate` returns an error sentence
to reject a tag (shown under the field, the text stays to be fixed);
`normalize` cleans tags (default trim); `max` hides the field when reached.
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
state. On phones a horizontal stepper keeps only the numbered circles and
writes "Adım 2/4: …" underneath.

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
nest it in another form). Editing a field clears the message. Moving to a
step moves focus to its heading. Only
the current step is mounted: keep field values in state, not in the DOM.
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

## `common/tree-view` — `TreeView`, `TreeNode`, `TreeCheckState`, `filterTree`

WAI-ARIA tree from `nodes` (`id`, `label`, `text` for type-ahead and search
when `label` is not a string, `code` an identifier shown in mono beside the
label, `keywords`, `icon`, `aside`, `children`, `hasChildren` for branches
loaded on demand, `disabled`). Expanded and selected are controlled
(`expanded` + `onExpandedChange`, `selected` + `onSelect`) or not
(`defaultExpanded`, `defaultSelected`). One tab stop; Up/Down, Right (open,
then enter), Left (close, then parent), Home/End, `*` (open all siblings),
type-ahead, Enter/Space to select. Clicking a branch row selects it and
toggles it.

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
state); an empty query returns `nodes`.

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
disabled branch locks the boxes below it. While a query is active a branch
counts and toggles only the leaves shown. With `checkable`, `selected` and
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
