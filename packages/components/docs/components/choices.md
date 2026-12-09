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
`emptyText`, `onSearchChange`, `loading`.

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
