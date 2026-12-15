# Form layout

Forms from five fields to five hundred: columns, label places, spacing,
sections, a section menu, repeating records. The fields themselves:
[`common/field`](form-controls.md). A step-by-step application form:
[`common/wizard`](basics.md).

| The form                            | Use                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| Up to about ten fields              | one column: `<FormLayout columns={1} className="max-w-2xl">`                   |
| Ten to forty, in a page or drawer   | `FormLayout columns={2…3}` + `FormSection`s + `FormActions`                    |
| Forty to hundreds                   | + `nav`, `density="compact"`, `columns={4}`, `collapsible`, `FormErrorSummary` |
| Settings                            | `FormSection heading="start"`                                                  |
| A printed form on screen            | `variant="ruled"`                                                              |
| The same few fields again and again | `FormRows`                                                                     |
| Typed in all day                    | `density="compact" enterKey="next"`, `FormViewMenu`                            |

## `common/form-layout` — `FormLayout`, `FormSection`, `FormGroup`, `FormActions`, `FormErrorSummary`

`FormLayout` is the `<form>`; it chooses the look once. Every direct child of
a `FormSection` or `FormGroup` is a cell of its grid: a `Field` or
`CheckField` takes `span` columns, anything else the whole row.

```tsx
<FormLayout columns={3} variant="card" nav onSubmit={save}>
  <FormErrorSummary />
  <FormSection id="tasinmaz" title="Taşınmaz" description="Tapudaki bilgiler" collapsible>
    <Field label="Ada" required short filled={isFilled(v.ada)} error={errors.ada}>
      <Input value={v.ada} onChange={…} />
    </Field>
    <CheckField label="İpotek var"><Checkbox … /></CheckField>
    <Field label="Adres" span="full"><Textarea … /></Field>
    <FormGroup title="Mimari proje" columns={2}>…</FormGroup>
  </FormSection>
  <FormActions>
    <Button type="button" variant="outline">Vazgeç</Button>
    <Button type="submit">Kaydet</Button>
  </FormActions>
</FormLayout>
```

| `FormLayout`           | Values (default first)           | Notes                                                                                          |
| ---------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------- |
| `columns`              | `2`, `1 \| 3 \| 4 \| 6`          | the most; fewer where the form is narrow (its own width, not the screen's), one on phones      |
| `labels`, `labelWidth` | `top \| start \| end`, `"10rem"` | beside the control from 28rem of width; above it when narrower                                 |
| `density`              | `standard \| compact \| roomy`   | gaps and control height, on top of the user's own density; touch sizes stay                    |
| `variant`              | `plain \| card \| ruled`         | headings on the page; a card per section; the hairline cells of a printed form                 |
| `nav`, `navLabel`      | `boolean`                        | section menu and field search: beside the form from 56rem, else in `FormActions`               |
| `flow`                 | `scroll \| paged`                | `paged` shows one section at a time; `section`, `onSectionChange` control it                   |
| `enterKey`             | `submit \| next`                 | `next`: Enter to the next field, Shift+Enter back, at the end to the submit button             |
| `focusErrors`          | `true`                           | after a submit, to the first field with an `error` (also when it comes later, from the server) |

It is `noValidate`: the application validates and gives each `Field` its `error`.

| `FormSection`                                        | Notes                                                                                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `title`, `description`, `actions`                    | `title` required; `id` is the anchor (give stable ones)                                                           |
| `heading`                                            | `"start"`: heading beside the fields, a rule between sections, `actions` under the description (not with `ruled`) |
| `collapsible`, `open`, `defaultOpen`, `onOpenChange` | folded fields stay mounted and counted; the browser's find, the field search and errors open them                 |
| `columns`, `labels`                                  | override the form's                                                                                               |
| `showState`                                          | error count, or filled required fields, at the end of the heading (on)                                            |

`FormGroup`: a small heading with its own `columns`, `labels`, `density`,
`variant`; without a `title`, a bare grid. `FormSection` and `FormGroup` also
work without a `FormLayout` (in a dialog).

`FormActions`: the bar at the bottom (`sticky`, above `--shell-bottom`;
`--form-bottom` overrides). Its start shows "3 hatalı alan" (goes to the next
error), else `status`, else the progress. `FormErrorSummary`: the errors as
links, `max` 5 before "… alan daha göster"; nothing while there is none. On a card set `--form-surface` (the
bar's colour, `var(--card)`) and `--form-bleed` (the card's padding) so the
bar covers the card from edge to edge on phones.

Progress counts `required` fields that say whether they are `filled`.

Rules: keep the values in state or a form library and memoise the fields of a
very long form (`apps/showcase/src/pages/form-sample.tsx`); do not wrap fields
in plain `<div>`s inside a section (they leave the grid); one `FormLayout` per
form, `FormActions` inside it; a frame that scrolls by itself sets
`--shell-top` and `--shell-bottom` to `0px`.

## `common/form-rows` — `FormRows`, type `FormRowsColumn`

Repeating records inside a form (hissedarlar, bağımsız bölümler, kalemler): a
table whose cells are the fields from 44rem of width, a card per record below.
For records that are only shown use `DataTable`.

| Prop                                                      | Type / values                    | Notes                                                                                                                |
| --------------------------------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `label`, `rows`, `rowKey`                                 | `string`, `T[]`, `(row, i) => …` | required; `rowKey` must be stable, not the index                                                                     |
| `columns`                                                 | `FormRowsColumn<T>[]`            | `id`, `header`, `cell(row, i)`, `width` (`"2fr"`, `"7rem"`), `error(row, i)`, `required`, `short`, `check`, `footer` |
| `rowTitle`                                                | `(row, i) => string`             | names a record ("3. satır")                                                                                          |
| `onAdd`, `onRemove`, `onDuplicate`                        | `() => void`, `(i) => void`      | each shows its button; a new record takes the focus                                                                  |
| `minRows`, `maxRows`, `disabled`                          |                                  |                                                                                                                      |
| `addLabel`, `removeLabel`, `duplicateLabel`, `emptyLabel` | `string`                         |                                                                                                                      |

## `common/form-view-menu` — `FormViewMenu`, `FormViewOptions`, type `FormViewTexts`

Leaves the look to the person filling in the form: a button with a popover
(sheet on phones); `FormViewOptions` is the choices alone. Phones offer only
spacing and surface.

```tsx
const [view, setView] = useState(() => parseFormView(saved));
<FormViewMenu value={view} onValueChange={(v) => { setView(v); save(v); }} />
<FormLayout {...view}>…</FormLayout>
```

`columns` limits the counts offered (default 1–4); `texts` replaces the texts.

## `common/form-nav` — `FormNav`, `FormSectionState`

The section menu `FormLayout nav` shows; place it yourself (inside the
`FormLayout`) only for a frame of your own. `onNavigate(go)` is called with
the choice: call `go()` (after closing a sheet). `FormSectionState` is the
mark at the end of a row (errors, ✓, "3/7").

## `lib/form-layout` — `useFormLayout`, `isFilled`, `parseFormView`, `defaultFormView`

Types `FormView`, `FormColumns`, `FormLabels`, `FormDensity`, `FormVariant`,
`FormSpan`, and:

- `useFormLayout()` inside a `FormLayout`: `sections`, `fields`, `errors`,
  `required`, `filled`, `active`, `flow`, `goToField(id)`, `goToSection(id)`,
  `goToNextError()`; null outside. For a bar or summary of your own.
- `isFilled(value)`: whether a value counts as filled in (0 does, blanks and
  `false` do not). `parseFormView(saved, fallback?)`: a saved view, checked;
  `defaultFormView`.
- The index behind it: `createFormIndex`, `summarizeForm`, `nextError`,
  `sectionNeighbours`, `fieldPlace`; types `FormIndex`, `FormIndexField`,
  `FormIndexSection`, `FormSectionSummary`, `FormSummary`, `FormLayoutState`.
- Contexts and the grid's sums: `FormLayoutContext`, `FormSectionContext`,
  `FormViewContext`, `trackSpan`, `spanVariables`. The grid itself is CSS:
  `styles/form.css`.
