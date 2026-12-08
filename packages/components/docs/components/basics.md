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
swap the icon for a check.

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

| Prop                                         | Meaning                                                                                                                                                                                                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `facets`                                     | `FilterFacet[]`: `id`, `label` (a noun), `icon`, `type` (`single` default, `multiple`, `toggle`), `options` (`ComboboxOption[]`), `searchable` (default: more than seven options), `hidden` (a filter this user may not use). |
| `values`, `onValuesChange`                   | `FilterValues` by facet id: an option value, a list, `true` for a toggle; `null` removes. The whole object is reported.                                                                                                       |
| `search`, `onSearchChange`, `searchDelay`    | The search field appears with `onSearchChange`; `searchDelay` (ms, default 0) waits for typing to pause, for server searches. The field follows `search` when the app changes it.                                             |
| `searchPlaceholder`, `searchLabel`           | Placeholder ("Ara") and accessible name (default: the placeholder).                                                                                                                                                           |
| `summary`                                    | Result text at the row's end ("248 kullanıcı"), announced politely as it changes.                                                                                                                                             |
| `children`                                   | Extra controls after the chips.                                                                                                                                                                                               |
| `label`, `clearLabel`, `mobile`, `className` | Group name ("Filtreler"), reset text ("Filtreleri temizle"), forced presentation, classes.                                                                                                                                    |

`FilterFacetChip` is one facet on its own (`facet`, `value`, `onValueChange`,
`removeLabel`, `clearLabel` "Filtreyi kaldır", `mobile`). Helpers:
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

## `common/tree-view` — `TreeView`, `TreeNode`

WAI-ARIA tree from `nodes` (`id`, `label`, `text` for type-ahead, `icon`,
`aside`, `children`, `hasChildren` for branches loaded on demand,
`disabled`). Expanded and selected are controlled (`expanded` +
`onExpandedChange`, `selected` + `onSelect`) or not (`defaultExpanded`,
`defaultSelected`). One tab stop; Up/Down, Right (open, then enter), Left
(close, then parent), Home/End, `*` (open all siblings), type-ahead,
Enter/Space to select. Clicking a branch row selects it and toggles it.
