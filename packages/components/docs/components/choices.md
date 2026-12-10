# Choices

## `common/choice-card` — `CheckboxCard`, `SwitchCard`, `RadioCardGroup`, `RadioCard`

Options that need a sentence of explanation, as cards. The whole card is the
label; the real Radix control sits inside (keyboard, forms, screen readers
as usual) and the description is linked with `aria-describedby`. The checked
card takes the brand border and `--surface-brand-subtle`.

Shared props: `title` (required), `description`, `icon` (a tile before the
text), `aside` (price, badge at the end of the title line), plus the control's
own props (`checked`/`onCheckedChange`, `value`, `disabled`, `id`,
`aria-invalid`).

```tsx
<RadioCardGroup value={plan} onValueChange={setPlan} columns={3} aria-label="Plan">
  <RadioCard value="free" title="Ücretsiz" description="3 proje, 7 gün saklama" aside="₺0" />
  <RadioCard value="team" title="Ekip" description="Sınırsız proje" aside={<Badge>Önerilen</Badge>} />
</RadioCardGroup>

<div className="grid gap-2.5 sm:grid-cols-3">
  <CheckboxCard icon={MailIcon} title="E-posta" description="Her yeni hata için" checked={mail} onCheckedChange={(v) => setMail(v === true)} />
</div>

<SwitchCard title="Haftalık özet" description="Pazartesi sabahı" checked={weekly} onCheckedChange={setWeekly} />
```

`RadioCardGroup` `columns` (1–4) applies from `sm` up; phones stack. Use
`SwitchCard` for settings that apply at once, `CheckboxCard` inside forms.

## `common/combobox` — `Combobox`, `MultiSelect`, `ComboboxList`, types `ComboboxOption`, `ComboboxListProps`

Searchable pickers: a dropdown under the field on desktop, a bottom sheet
with a fixed search box on phones (`mobile` forces either). Matching is
Turkish-aware (`lib/search`): "cankaya" finds "Çankaya", and `keywords`
are searched too.

```ts
type ComboboxOption = {
  value: string;
  label: string;
  description?: ReactNode;
  icon?: ComponentType;
  media?: ReactNode; // drawn in place of icon: an avatar
  group?: string; // heading; groups keep first-appearance order
  keywords?: string[]; // extra search words (codes, old names)
  disabled?: boolean;
};
```

```tsx
<Combobox id="district" options={districts} value={district} onValueChange={setDistrict}
  placeholder="İlçe seçin" searchPlaceholder="İlçe ya da plaka ara" clearable />

<MultiSelect id="tags" options={tags} value={picked} onValueChange={setPicked}
  placeholder="Etiket ekleyin" maxBadges={3} />

// Server-side search: options are shown as given.
<Combobox options={data ?? []} onSearchChange={setQuery} loading={isFetching} value={v} onValueChange={setV} />
```

| Prop                                                        | Notes                                                           |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| `value` / `onValueChange`                                   | `string \| null` (Combobox), `string[]` (MultiSelect)           |
| `placeholder`, `searchPlaceholder`, `emptyText`, `title`    | field text, search box, no-match text, phone sheet title        |
| `clearable`, `clearLabel`                                   | Combobox: × that sets `null`                                    |
| `maxBadges`, `removeLabel`, `clearLabel`                    | MultiSelect: badges before "+n"; per-badge and clear-all labels |
| `onSearchChange`, `loading`                                 | server-side search                                              |
| `id`, `disabled`, `aria-label`, `aria-invalid`, `className` | on the field                                                    |

Pick with Enter or a click; Combobox closes, MultiSelect stays open (its
phone sheet's button reads "Bitti (n)"). Use `Select` for short fixed lists
(under ~7 options) and these for long or searchable ones.

`ComboboxList` is the search box and option list on their own, for a picker
with its own trigger and frame (`FilterFacetChip` uses it): `options`,
`isSelected(value)`, `onPick(option)`, `multiple` (check boxes),
`searchable` (default true; without the box the list itself takes focus so
the arrow keys work), `sheet` (phone rows), `searchPlaceholder`,
`emptyText`, `onSearchChange`, `loading`, `onCreate(query)` and
`createLabel` (a last row "“Koli” ekle" while no option reads like the
query; `KeyValueSelect` adds values with it).

## `common/assignee-picker` — `AssigneePicker`, `assigneeOptions`, type `AssigneePickerProps`

People or units from the organisation tree, for havale and assignment. A
`MultiSelect` (or a `Combobox` with `multiple={false}`) whose list groups
everyone under their unit's path ("Fen İşleri › Yol Bakım Şefliği"), with
avatars and unvan; the search matches names, unvan and unit names. Phones:
the bottom sheet of `Combobox`.

| Prop                      | Notes                                                                         |
| ------------------------- | ----------------------------------------------------------------------------- |
| `units`                   | `OrgUnit[]` from `lib/org`: `{ id, name, people?, units?, disabled? }`        |
| `value` / `onValueChange` | `AssigneeRef[]` (`{ kind: "person" \| "unit", id }`); at most one when single |
| `multiple`                | several picks (default) or one (clearable)                                    |
| `select`                  | `"people"` (default), `"units"`, `"both"`; the placeholder follows it         |
| `unitMeta`                | text under a unit ("Birimin tamamı · 12 kişi" by default)                     |

```tsx
<AssigneePicker id="havale" units={org} value={forward} onValueChange={setForward} select="both" />;
```

`assigneeOptions(units, { select })` gives the `ComboboxOption[]` for a
picker with its own frame (`ComboboxList`). Rules: load the tree once and
keep it stable (`useMemo`); a disabled person (on leave) stays listed but
cannot be picked.

## `common/key-value-select` — `KeyValueSelect`, type `KeyValueSelectProps`

Picks a value from a key-value list ("lookup"): birim tipi, stok tipi, evrak
tipi. The list is chosen by `category` and read from a `KeyValueSource`
(`lib/key-value`); the record stores the item's `key` ("KG"), the field shows
its `label` ("Kilogram"). A missing value is added in place: the + joined to
the field opens a short form (Ad, Kod suggested from the name), and a search
that finds nothing offers "“Koli” ekle", which adds the value with the
suggested code at once and picks it. Fields reading the same source and
category share one load and see each other's additions. Retired items
(`active: false`) are not offered but still read on a record that has one.
Phones: the list and the form open as bottom sheets.

```tsx
const lists = memoryKeyValueSource(seed); // in an app: { list, create } calling the API

<KeyValueSelect id="unit" source={lists} category="birim-tipi" value={unit} onValueChange={setUnit} />

// The list ("anahtar") is chosen too: a category picker leads; changing it empties the value.
<KeyValueSelect source={lists} categories={categories} category={category}
  onCategoryChange={setCategory} value={value} onValueChange={setValue} />
```

| Prop                                           | Notes                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| `source`                                       | `KeyValueSource`: `list(category, signal)`, optional `create(category, draft)`       |
| `category`                                     | key of the list ("birim-tipi")                                                       |
| `value` / `onValueChange`                      | item key or `null`; the callback also gets the `KeyValueItem`                        |
| `categories`, `onCategoryChange`               | `KeyValueCategory[]` names the list; with `onCategoryChange` a category picker leads |
| `allowAdd`                                     | default: the source can `create` and the category is not `extensible: false`         |
| `onAdded`                                      | after an item was added and picked (a toast)                                         |
| `placeholder`, `categoryPlaceholder`, `title`  | field text, category field text, phone sheet title (the category's name by default)  |
| `clearable`, `clearLabel`, `addLabel`          | × that sets `null`; names of the × and the + ("Yeni değer ekle")                     |
| `id`, `disabled`, `aria-label`, `aria-invalid` | on the field; `mobile` forces the phone or desktop presentation                      |

Rules: keep one source object per page (module scope or `useMemo`), so the
shared load works; the server checks a new item again (`create` throws an
`Error` whose message the form shows). A load that fails shows "Liste
yüklenemedi" with "Yeniden dene" in the list.

## `common/entity-select` — `EntitySelect`, `EntityPicker`, types `EntitySelectProps`, `EntityPickerProps`

Picks a record from another table. The field shows the chosen record
(`getLabel`, a short `getDetail` after it on desktop); a tap opens the records
as a searchable `DataTable`: a large dialog on desktop, a tall bottom sheet
on phones, where the table is the kit's phone list. A click or Enter on a row
picks it and closes; the arrow keys move from the search into the rows, and
Enter in the search picks the first row. The chosen row is tinted and named
in the footer ("Seçili: …") with "Seçimi kaldır" when `clearable`. Search and
paging run in the browser (every column's value is searched, Turkish-aware,
all words), or on the server with `onSearchChange` (called 250 ms after
typing stops) and `pagination`.

```tsx
<EntitySelect
  value={payer}
  onValueChange={setPayer}
  rows={taxpayers}
  columns={taxpayerColumns}
  getRowId={(t) => t.id}
  getLabel={(t) => t.name}
  getDetail={(t) => t.taxId}
  title="Mükellef seçin"
  itemLabel="mükellef"
  searchPlaceholder="Ad, TCKN/VKN ya da mahalle"
  clearable
/>;
```

| Prop                                                    | Notes                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `value` / `onValueChange`                               | the chosen record (`T \| null`), not its id: the field shows it without a lookup      |
| `rows`, `columns`, `getRowId`                           | the records and their `DataColumn`s (`mobile` roles shape the phone list)             |
| `getLabel`, `getDetail`                                 | field text; a short detail after it (desktop)                                         |
| `searchText`, `searchPlaceholder`                       | text the browser search matches (all column values by default); search box text       |
| `onSearchChange`, `pagination`, `loading`, `error`      | server search and paging; `pageSize` (default 20) for browser paging                  |
| `title`, `description`, `placeholder`, `itemLabel`      | dialog heading (the placeholder by default), field text, noun for counts ("mükellef") |
| `clearable`, `clearLabel`, `empty`, `columnsStorageKey` | × and "Seçimi kaldır"; no-match content; remembered hidden columns                    |

`EntityPicker` is the dialog alone (`open`, `onOpenChange`, `selectedId`,
`onPick`, `onClear`, and the table props above), for a field of your own;
`ForeignSelect` opens it from "Tabloda ara". For a key-only value (an id
stored in a record) use `ForeignSelect`.

## `common/foreign-select` — `ForeignSelect`, type `ForeignSelectProps`

A foreign key field: the value is the key a record stores ("17"), the field
shows what it points to ("BIM – Bilgi İşlem Müdürlüğü", the key in a small
code chip after it). Rows come from an array (`rows`, searched in the browser)
or a server `search(query, signal)` (250 ms after typing; the last query
wins). A key the loaded rows do not hold, such as the value an edit form
opens with, is looked up once with `resolve(key, signal)`; until then the
field reads "Yükleniyor…", and a key with no row reads "Bulunamadı (17)" and
is marked invalid. Quick search drops down under the field (a sheet on
phones); with `columns`, a button joined to the field and a "Tabloda ara" row
open the whole table (`EntityPicker`).

Which field is shown is the table's business, so describe it as data and let
`foreignAccessors` (`lib/foreign-key`) build `getKey`, `getLabel`,
`getDescription` and `getSearchText`:

```tsx
const birim = foreignAccessors<Birim>({
  table: "birimler",
  keyField: "id",
  display: "{kod} – {ad}",
  description: "mudurluk",
});

<ForeignSelect
  value={form.birimId}
  onValueChange={(id) => set("birimId", id)}
  {...birim}
  search={(q, signal) => api.birimler(q, signal)}
  resolve={(id, signal) => api.birim(id, signal)}
  columns={birimColumns}
  placeholder="Birim seçin"
  itemLabel="birim"
  clearable
/>;
```

| Prop                                                           | Notes                                                                 |
| -------------------------------------------------------------- | --------------------------------------------------------------------- |
| `value` / `onValueChange`                                      | the key (`string \| null`); the callback also gets the row            |
| `getKey`, `getLabel`, `getDescription`, `getSearchText`        | accessors (`foreignAccessors(meta)` builds them)                      |
| `rows` or `search`                                             | every row (browser search) or a server search                         |
| `resolve`                                                      | the row of a key nothing loaded holds                                 |
| `columns`, `browseLabel`                                       | the full table behind "Tabloda ara"                                   |
| `showKey`, `limit`                                             | the key chip (default on); rows in the quick list (default 50)        |
| `placeholder`, `title`, `itemLabel`, `clearable`, `clearLabel` | field text, sheet and table title, noun ("birim"), × that sets `null` |
| `id`, `disabled`, `aria-label`, `aria-invalid`, `mobile`       | on the field                                                          |

Choosing: a fixed short list → `Select`; a value list users extend →
`KeyValueSelect`; a key into a table → `ForeignSelect`; a whole record the
form keeps (to show several of its fields) → `EntitySelect`.

## `lib/key-value` — `keyValueKey`, `uniqueKey`, `categoryItems`, `offeredItems`, `keyValueLabel`, `findByLabel`, `keyValueProblem`, `draftItem`, `memoryKeyValueSource`, `keyValueKeyLength`, types `KeyValueCategory`, `KeyValueItem`, `KeyValueDraft`, `KeyValueSource`

The data model of key-value lists, for screens and the API alike:

```ts
type KeyValueCategory = {
  key: string;
  label: string;
  description?: string;
  extensible?: boolean;
};
type KeyValueItem = {
  category: string; // "birim-tipi"
  key: string; // "KG": what records store
  label: string; // "Kilogram"
  description?: string;
  order?: number; // list position; without it, by label
  active?: boolean; // false: retired, still readable
};
type KeyValueSource = {
  list: (category: string, signal?: AbortSignal) => Promise<KeyValueItem[]>;
  create?: (
    category: string,
    draft: { label: string; key: string; description?: string },
  ) => Promise<KeyValueItem>;
};
```

- `keyValueKey("Koli (12'li)")` → `"KOLI_12_LI"` (Turkish letters folded, at
  most `keyValueKeyLength` = 32); `uniqueKey("KG", taken)` → `"KG_2"`.
- `categoryItems(items, category)` sorts by `order`, then label;
  `offeredItems(items, current)` drops retired items except the current one;
  `keyValueLabel(items, category, key)`; `findByLabel(items, category, label)`.
- `keyValueProblem(items, category, draft)` says in Turkish why a draft cannot
  be added (empty name, same name or code, bad code); `draftItem(items,
category, draft)` is the item it becomes (last in a list kept by `order`).
- `memoryKeyValueSource(seed, { delay, readOnly })` keeps lists in memory for
  demos, tests and screens built before their API; `items()` reads them back.

A table behind it needs `(category, key)` unique and a unique label per
category (case and Turkish letters ignored), as `keyValueProblem` checks.

## `lib/foreign-key` — `foreignAccessors`, `foreignLabel`, `displayFields`, `fieldValue`, `filterRows`, types `ForeignKeyMeta`, `ForeignAccessors`, `ForeignDisplay`

Foreign keys as data, so a metadata-driven form can configure one:

```ts
type ForeignKeyMeta = {
  table: string; // "birimler"
  keyField: string; // "id"
  display: string | string[]; // "{kod} – {ad}" or ["kod", "ad"] (joined with " – ")
  description?: string | string[]; // muted second line
  searchFields?: string[]; // default: the display fields
};
```

- `foreignAccessors(meta)` → `{ getKey, getLabel, getDescription, getSearchText }`
  for `ForeignSelect` (and `EntitySelect`'s `getLabel`).
- `foreignLabel(row, display)` fills a template and drops separators around
  empty fields (`"{kod} – {ad}"` without a kod reads `"Fen İşleri"`, and so
  does `"{ad} ({kod})"`); a field list joins non-empty values; a function is
  called. Paths reach nested fields (`"mudurluk.ad"`, `fieldValue`).
- `displayFields(display)` lists the fields a template reads.
- `filterRows(rows, query, searchText)` keeps rows holding every word of the
  query, Turkish-aware.

## `ui/slider` — `Slider`

Radix slider with kit styling. One thumb per value (`[v]` or `[from, to]`);
arrows step, Page Up/Down ×10, Home/End to the ends.

| Prop                                                                     | Notes                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `value`/`defaultValue`, `onValueChange`, `onValueCommit`                 | Radix                                                                 |
| `min`, `max`, `step`, `minStepsBetweenThumbs`, `orientation`, `disabled` | Radix                                                                 |
| `thumbLabels`                                                            | accessible name per thumb (required: a `Label` does not reach thumbs) |
| `formatValue`                                                            | value bubble above the thumb while dragged or focused                 |
| `marks`                                                                  | `{ value, label? }[]` labels under the track                          |

```tsx
<Slider
  value={range}
  onValueChange={setRange}
  min={0}
  max={500}
  step={10}
  formatValue={(v) => `₺${v}`}
  thumbLabels={["En düşük", "En yüksek"]}
  marks={[
    { value: 0, label: "₺0" },
    { value: 500, label: "₺500" },
  ]}
/>;
```
