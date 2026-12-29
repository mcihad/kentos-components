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

<div className="@container">
  <div className="grid gap-2.5 @xl:grid-cols-3">
    <CheckboxCard icon={MailIcon} title="E-posta" description="Her yeni hata için" checked={mail} onCheckedChange={(v) => setMail(v === true)} />
  </div>
</div>

<SwitchCard title="Haftalık özet" description="Pazartesi sabahı" checked={weekly} onCheckedChange={setWeekly} />
```

`RadioCardGroup` `columns` (1–4) counts where the group itself is wide enough:
two from 24rem, three from 36rem, four from 48rem; below that the cards stack.
Where a word of the title has no room beside the `aside`, that goes under the
title; a word that is longer than the card breaks.
Use `SwitchCard` for settings that apply at once, `CheckboxCard` inside forms.

A choice that is quicker seen than read, such as a layout, gets a `picture`: the
`RadioCard` is then the picture with its short title centred under it, and small
enough for four beside each other on a phone. The picture is drawn in
`currentColor`, which is that of the brand on the chosen card. The chosen card has
a line of twice the width instead of a dot, which would cover the picture.

```tsx
<RadioCardGroup value={view.labels} onValueChange={setLabels} columns={3} aria-label="Etiketlerin yeri">
  <RadioCard value="top" title="Üstte" picture={<FormViewPicture value={{ ...view, labels: "top" }} />} />
  <RadioCard value="start" title="Solda" picture={<FormViewPicture value={{ ...view, labels: "start" }} />} />
  <RadioCard
    value="end"
    title="Sağa yaslı"
    picture={<FormViewPicture value={{ ...view, labels: "end" }} />}
  />
</RadioCardGroup>;
```

## `common/checkbox-group` — `CheckboxGroup`, type `CheckboxOption`

Several choices that are all in sight; above about ten use `MultiSelect`. The
whole row is the target, and Shift + click takes every row in between.

```tsx
<Field label="Verilen belgeler" group>
  <CheckboxGroup options={papers} value={given} onValueChange={setGiven} selectAll />
</Field>;
```

| Prop                     | Notes                                                                                                     |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `options`                | `CheckboxOption[]`: `{ value, label, description?, icon?, aside?, partial?, group?, disabled? }`          |
| `value`, `onValueChange` | the chosen values, always in the order of the options                                                     |
| `variant`                | `"plain"` (default), `"list"` (bordered rows, good under a thumb), `"chips"` (short labels side by side)  |
| `columns`                | 1–4, by the group's own width                                                                             |
| `selectAll`              | a first row that ticks everything (`selectAllLabel`); a dash when some are. `group`s get their own anyway |
| `max`                    | no more than this many: the rest wait until one is unticked                                               |

Name the group: `Field group`, or `aria-label`. Disabled options keep their
state through "select all". An option that stands for several things, such as the
stops of a district, is `partial` when only some of them are chosen: it has a dash,
and a press on it chooses all of them.

## `common/switch-list` — `SwitchList`, `SwitchRow`

A settings screen: rows that apply at once (nothing to submit; inside a form
use `CheckboxGroup`). The whole row is the target.

```tsx
<SwitchList title="Bildirimler">
  <SwitchRow
    icon={MessageCircleIcon}
    title="SMS"
    description="Borç ve randevu hatırlatmaları"
    checked={sms}
    onCheckedChange={(on) => api.save({ sms: on }).then(() => setSms(on))}
  />
  <SwitchRow title="Sessiz saatler" checked={quiet} onCheckedChange={setQuiet}>
    <Field label="Başlangıç">…</Field>
  </SwitchRow>
</SwitchList>;
```

`onCheckedChange` may return a promise: the switch turns at once, shows a
spinner and takes no more changes; when the promise fails it turns back and
says `errorLabel`. Set `checked` before the promise resolves. `children` show
while the row is on; `aside` stands before the switch.

## `common/color-picker` — `ColorPicker`, `ColorPalette`

A colour a person gives something of their own: a map layer, a tag, a
category. Ready colours, and behind "Başka renk…" any other from an area, a hue
bar, its code or (Chromium) the screen. The interface's own colours come from tokens, never
from here.

```tsx
<ColorPicker value={color} onValueChange={setColor} clearable />
<ColorPicker value={color} onValueChange={setColor} swatches={categoryColors} custom={false} />
```

| Prop                     | Notes                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `value`, `onValueChange` | `"#rrggbb"` in lower case, or `null`; called while dragging, so save on close      |
| `swatches`               | `{ value, name }[]`; the name is shown in the field and read out (`colorSwatches`) |
| `custom`                 | `false` limits the choice to the swatches                                          |
| `clearable`, `doneLabel` | an ×; the button that closes the sheet on phones ("Tamam")                         |

Text on a chosen colour: `textOn(color)` (`lib/color`), never a fixed white.

`ColorPalette` is what it opens, without the field: for a picker with a frame of
its own, as `InspectorColor` is.

## `lib/color` — `parseColor`, `hexToHsv`, `hsvToHex`, `contrastRatio`, `textOn`, `colorSwatches`, types `ColorSwatch`, `Hsv`

Colours as data. `parseColor("1A2B3C" | "#abc")` gives `"#rrggbb"` or `null`;
`textOn` gives black or white, whichever reads better; `contrastRatio` is
WCAG's (1–21); `colorSwatches` are eighteen named colours that tell layers
apart.

## `common/tag-color-picker` — `TagColorPicker`

The colour of a tag, in the form where people define one: the ten `TagColor`s
(`lib/tag-color`) with their names, drawn as the tag will be. Native radio
buttons: arrow keys choose, Tab leaves. For a colour that has no name, such as
a map layer's, use `ColorPicker`.

```tsx
<Field label="Renk" group>
  <TagColorPicker value={color} onValueChange={setColor} />
</Field>;
```

| Prop                           | Notes                                        |
| ------------------------------ | -------------------------------------------- |
| `value`, `onValueChange`       | a `TagColor`; `null` while nothing is chosen |
| `colors`                       | only some of them                            |
| `label`                        | what screen readers call the group ("Renk")  |
| `name`, `required`, `disabled` | of the radio buttons in a form               |

## `common/rating` — `Rating`

How good something was: stars, or five faces for a citizens' survey. Native
radio buttons. Without `onValueChange` it only shows a result, fractions
included.

```tsx
<Rating label="Randevu hizmeti" value={score} onValueChange={setScore} showLabel clearable />
<Rating label="Memnuniyet" value={4.3} count={1284} />
```

| Prop                  | Notes                                                                     |
| --------------------- | ------------------------------------------------------------------------- |
| `value`               | 1 to `max` (5 by default), `null` while nothing is given                  |
| `label`               | required: what is rated, for screen readers. Inside `Field` use `group`   |
| `shape`               | `"star"`, `"face"` (always five)                                          |
| `labels`, `showLabel` | a word per score ("Çok kötü" … "Çok iyi" for five); `showLabel` writes it |
| `clearable`           | the given score pressed again, or Delete, takes it back                   |
| `count`               | votes, shown with a result                                                |
| `size`                | `sm`, `default`, `lg` (a tablet at the counter)                           |

## `lib/selection` — `selectionState`, `selectMany`, `inOptionOrder`, `optionRun`, type `Selectable`

What `CheckboxGroup` counts with, for lists of your own: the state of "select
all" (`true` / `false` / `"indeterminate"`), ticking many at once around
disabled ones, values in the list's order, the run between two options.

## `common/combobox` — `Combobox`, `MultiSelect`, `MultiSelectButton`, `multiSelectText`, `comboboxText`, `ComboboxList`, types `ComboboxOption`, `ComboboxListProps`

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

| Prop                                                        | Notes                                                                                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `value` / `onValueChange`                                   | `string \| null` (Combobox), `string[]` (MultiSelect)                                                                       |
| `placeholder`, `searchPlaceholder`, `emptyText`, `title`    | field text, search box, no-match text, phone sheet title                                                                    |
| `clearable`, `clearLabel`                                   | Combobox: × that sets `null`                                                                                                |
| `maxBadges`, `removeLabel`, `clearLabel`                    | MultiSelect: badges before "+n"; per-badge and clear-all labels                                                             |
| `onSearchChange`, `loading`                                 | server-side search                                                                                                          |
| `onCreate(query)`, `createLabel(query)`                     | Combobox: a last row that takes the typed text, as in `ComboboxList` (the list closes)                                      |
| `valueText`                                                 | Combobox: the field's text while `value` is set but no option stands for it (a server search that moved on, a typed text)   |
| `open`, `onOpenChange`                                      | Combobox: open the list from outside, such as the next field after a choice; `onOpenChange` hears every opening and closing |
| `id`, `disabled`, `aria-label`, `aria-invalid`, `className` | on the field; a width in `className` (`md:w-60`) is its width in a row of filters too, and that of its list                 |

The field button is described by its value and by the message of its `Field`
(`aria-describedby`), so a screen reader hears "İlçe, Çankaya" when a `<label>`
names it. The highlighted row stays on a row that exists while options arrive or
change (a server search): the picked one when the list opens, which is in sight
then, else the first, so Enter always picks something visible. On touch screens that highlight is not drawn (a
finger never moves it on purpose); a pressed row lights up instead.

A `Combobox` whose options come from a server gives the picked one as `valueText`
too, because the list has changed by the time it is closed. A list that closes gives the focus
back to its field, unless another field took it meanwhile, so the next field can
open by itself right after the pick.

Pick with Enter or a click; Combobox closes, MultiSelect stays open (its
phone sheet's button reads "Bitti (n)"). Use `Select` for short fixed lists
(under ~7 options) and these for long or searchable ones.

`MultiSelectButton` is `MultiSelect` for a toolbar or a page's `filters`:
one line with the look and heights of `Select` (`size`, default `sm`), the
choice in words instead of badges. Nothing chosen means everything.

```tsx
<MultiSelectButton
  label="Proje"
  allLabel="Tüm projeler"
  countLabel={(n) => `${n} proje`}
  icon={FolderIcon}
  options={projects}
  value={slugs}
  onValueChange={setSlugs}
/>;
```

Props: `label` (names the button, titles the sheet), `allLabel`,
`countLabel(n)`, `clearLabel` (the first row, which empties the choice;
`allLabel` by default), `icon`, `size`, `searchable` (on above seven
options), `searchPlaceholder`, `emptyText`, `loading`, `disabled`, `className`,
`mobile`.
`multiSelectText` is the text it shows, for a summary elsewhere. `comboboxText` is the text that the field of a `Combobox` shows.

`ComboboxList` is the search box and option list on their own, for a picker
with its own trigger and frame (`FilterFacetChip` uses it): `options`,
`isSelected(value)`, `onPick(option)`, `multiple` (check boxes),
`searchable` (default true; without the box the list itself takes focus so
the arrow keys work), `sheet` (phone rows), `searchPlaceholder`,
`emptyText`, `onSearchChange`, `loading`, `onCreate(query)` and
`createLabel` (a last row "“Koli” ekle" while no option reads like the
query; `KeyValueSelect` adds values with it).

## `common/tree-select` — `TreeSelect`, `treeChoices`, type `TreeSelectProps`

A field for one item of a tree: an account of the chart of accounts, a unit,
a code of the filing plan. A dropdown with a search and a `TreeView` on
desktop, a bottom sheet on phones. It opens on its choice, whose branches
are open and whose row stands in the middle.

```tsx
<Field label="Hesap">
  <TreeSelect
    nodes={accounts} // { id, label, code, children, disabled, aside, icon }
    value={account}
    onValueChange={setAccount}
    leavesOnly
    placeholder="Hesap seçin"
    searchPlaceholder="Hesap adı ya da kodu"
    clearable
  />
</Field>;
```

| Prop                                                                                                    | Notes                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nodes`                                                                                                 | `TreeNode[]` as for `TreeView`; the `code` shows beside the name, in the field too, and is searched                                                        |
| `value`, `onValueChange`                                                                                | the id or `null`; the second argument is the item                                                                                                          |
| `leavesOnly`                                                                                            | only items with nothing below them can be chosen, a press on the others opens them; without it a press on the name chooses a branch and its arrow opens it |
| `defaultExpanded`, `onExpandedChange`                                                                   | open branches; load what is below one (`hasChildren`) when its id comes                                                                                    |
| `valueText`                                                                                             | the field's text while the chosen item is not in `nodes` (not loaded, closed since)                                                                        |
| `searchable`, `searchPlaceholder`, `emptyText`, `loading`, `title`, `clearable`, `clearLabel`, `mobile` | as in `Combobox`                                                                                                                                           |

Keys: Down goes from the search into the tree, Up from its first row back.
Enter in the search chooses the only match, and with several moves to the
first (`treeChoices(nodes, query, leavesOnly)` says which). The place of the
choice in the tree is the field's tooltip, for items of the same name.

Rules: a flat list is a `Combobox`, people and units for a referral an
`AssigneePicker`, several items at once a `TreeView` with `checkable`.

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
the field opens a dialog with a short form (Ad, Kod suggested from the name),
and a search that finds nothing offers "“Koli” ekle", which opens the same
dialog with the name filled in; "Ekle" adds the value and picks it. Fields reading the same source and
category share one load and see each other's additions; a field that
mounts later starts with the list already loaded, and an opening more than
30 seconds after the load asks again (showing the old list meanwhile), so
values other users added appear without a reload. Retired items
(`active: false`) are not offered but still read on a record that has one.
Phones: the list opens as a bottom sheet, and the dialog is centred as on
every screen.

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

### Connecting it to an API

Two tables behind the source (PostgreSQL shown; any SQL works):

```sql
create table kv_kategori (
  key        text primary key,            -- 'birim-tipi'
  label      text not null,               -- 'Birim tipi'
  aciklama   text,
  extensible boolean not null default true -- false: a system list, no adding from fields
);

create table kv_deger (
  id           bigint generated always as identity primary key,
  kategori_key text not null references kv_kategori (key),
  key          text not null check (key ~ '^[A-Z0-9][A-Z0-9_]{0,31}$'), -- 'KG': what records store
  label        text not null,             -- 'Kilogram'
  aciklama     text,
  sira         integer,                   -- list order; null: by label
  aktif        boolean not null default true,
  unique (kategori_key, key)
);
-- One label per list, case and Turkish letters ignored (keyValueProblem checks the same).
create unique index kv_deger_label on kv_deger (kategori_key, lower(label collate "tr-TR-x-icu"));
```

Records store the item's `key` in a text column (`stok.birim_tipi = 'KG'`),
not its `id`: the value reads by itself in queries, exports and logs, and
moves between databases unchanged. Retire an item with `aktif = false`
instead of deleting it; old records keep their value.

Endpoints and the source that calls them:

```ts
// GET  /api/listeler/{kategori}  → KeyValueItem[] (active and retired; the field hides retired ones)
// POST /api/listeler/{kategori}  { label, key, description? } → KeyValueItem; 409 { message } when taken
export const listeler: KeyValueSource = {
  list: (kategori, signal) => api.get(`/api/listeler/${kategori}`, { signal }),
  create: async (kategori, draft) => {
    const res = await api.post(`/api/listeler/${kategori}`, draft);
    if (!res.ok) throw new Error((await res.json()).message ?? "Değer eklenemedi.");
    return res.json();
  },
};
```

The server checks a new item again with the same rules (a unique `key` and
label per list, the key pattern) and answers 409 with a Turkish sentence; the
form shows the `Error`'s message. Leave `create` out of the source for users
who may not add values.

Rules: keep one source object per page (module scope or `useMemo`), so the
shared load works; the server checks a new item again (`create` throws an
`Error` whose message the form shows). A load that fails shows "Liste
yüklenemedi" with "Yeniden dene" in the list.

## `common/entity-select` — `EntitySelect`, `EntityMultiSelect`, `EntityPicker`, types `EntitySelectProps`, `EntityMultiSelectProps`, `EntityPickerProps`

Picks a record from another table. The field shows the chosen record
(`getLabel`, a short `getDetail` after it on desktop); a tap opens the records
as a searchable `DataTable`: a `WindowDialog` on desktop, which moves, resizes
and fills the screen, and a tall bottom sheet on phones, where the table is the
kit's phone list. The first column names the record: its long names keep more
room than the other columns, which scroll sideways, and a phone leaves the empty
fields of a row out. An `AdvancedFilterPanel` among `filters` opens in the window,
at the right of the table. A click or Enter on a row
picks it and closes; the arrow keys move from the search into the rows, and
Enter in the search picks the first row as the table shows it (sorted,
paged); on phones Return only puts the keyboard away. The chosen row is
tinted (on phones a check ends it) and named
in the footer ("Seçili: …") with "Seçimi temizle" when `clearable` (also
when the chosen row is not among the loaded rows). Search and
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
| `clearable`, `clearLabel`, `empty`, `columnsStorageKey` | × and "Seçimi temizle"; no-match content; remembered hidden columns                   |
| `size`                                                  | the width the window opens with (default `lg`); `xl` for a table of many columns      |
| `sizeStorageKey`                                        | remembers the size of the window and the share of the advanced filter in it           |
| `filters`                                               | beside the search, top left: the list's basic filters and its advanced filter         |
| `expandable`, `defaultFullScreen`                       | desktop button that fills the screen with the dialog (on by default); open full       |
| `onOpenChange`                                          | told as the dialog opens and closes: load the rows only while it is open              |

`EntityMultiSelect` picks several records: `value` and `onValueChange` are
`T[]`, and the field lists the first `maxLabels` (default 2) names, then "+n";
`summarize(rows)` replaces that text when it returns one, such as "3 kullanıcı seçili" while the names are unknown; `null` keeps the names.
In the table a check box column leads, a click on a row (or Enter on it)
checks it too, and the picker stays open; the checks survive searching and
paging. "Seç (n)" confirms, "Temizle" unchecks all, Vazgeç keeps the old
selection. On phones the check box leads the row, as in the platform's own
lists, and "Seç (n)" sits at the bottom of the sheet; a single pick marks its
row with a check at the end instead of the chevron.

```tsx
<EntityMultiSelect
  value={picked}
  onValueChange={setPicked}
  rows={taxpayers}
  columns={taxpayerColumns}
  getRowId={(t) => t.id}
  getLabel={(t) => t.name}
  title="Tebligat yapılacak mükellefler"
  itemLabel="mükellef"
  clearable
/>;
```

`filters` takes chips: a `FilterFacetChip` per basic filter of the list and
an `AdvancedFilterButton` whose `AdvancedFilterPanel` opens over the picker,
which stays open; a picker inside that filter opens over both, and confirming
the top one closes only it. The chips stand beside the search, and together
under it where there is no room for both, such as several of them on a phone. The
full-screen button (`fullScreenLabel` "Tam ekran", `exitFullScreenLabel`
"Tam ekrandan çık") sits beside ×, with `aria-pressed`.

`EntityPicker` is the dialog alone (`open`, `onOpenChange`, `selectedId`,
`onPick`, `onClear`, and the table props above; `multiple` with
`selectedRows`, `onConfirm(rows)` and `confirmLabel(n)` for several), for a
field of your own;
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
| `resolve`                                                      | the row of a key nothing loaded holds; `batchResolve` for many fields |
| `onCreate`, `createLabel`                                      | “Hukuk” ile yeni birim ekle: open your form, return the new row       |
| `columns`, `browseLabel`, `sizeStorageKey`                     | the full table behind "Tabloda ara"; remembers the size of its window |
| `showKey`, `limit`                                             | key chip (on; hidden under 20rem wide); quick-list rows (default 50)  |
| `placeholder`, `title`, `itemLabel`, `clearable`, `clearLabel` | field text, sheet and table title, noun ("birim"), × that sets `null` |
| `id`, `disabled`, `aria-label`, `aria-invalid`, `mobile`       | on the field                                                          |

In a list or table of forms, each with a ForeignSelect, give them one
`batchResolve` (made once with `useMemo`): their lookups go out as one
request instead of one per row.

```tsx
const resolveBirim = useMemo(
  () =>
    batchResolve(
      (ids, signal) => api.birimler({ ids }, signal),
      (b) => String(b.id),
    ),
  [],
);
```

With `onCreate`, a search that finds no row reading the same ends with a row
that creates one: the field closes, your callback opens the app's own form
(a dialog, or `dialogs.prompt` for a name only) with the typed text, and the
row it returns is picked; return null when the user gave up.

Choosing: a fixed short list → `Select`; a value list users extend →
`KeyValueSelect`; a key into a table → `ForeignSelect`; a whole record the
form keeps (to show several of its fields) → `EntitySelect`; several records
→ `EntityMultiSelect`.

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

## `lib/foreign-key` — `foreignAccessors`, `foreignLabel`, `displayFields`, `fieldValue`, `filterRows`, `batchResolve`, types `ForeignKeyMeta`, `ForeignAccessors`, `ForeignDisplay`, `BatchResolver`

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
- `batchResolve(loadMany, getKey, { delay = 10, max = 100 })` is a
  `BatchResolver`: a `resolve` for `ForeignSelect` that gathers the keys asked
  for within `delay` ms into one `loadMany(keys, signal)` (at most `max` keys
  a request), answers a key asked for again from memory, resolves a key the
  loader leaves out to null, and forgets a failed load so the next ask tries
  again. One caller aborting does not cancel the others. `clear()` forgets
  everything (after an edit); `prime(rows)` remembers rows already at hand.
