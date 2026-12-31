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
| Crowded, in a window                | `FormTabs`: its parts as tabs, one on screen at a time                         |
| A printed form on screen            | `variant="ruled"`                                                              |
| The same few fields again and again | `FormRows`                                                                     |
| Typed in all day                    | `density="compact" enterKey="next"`, `FormViewMenu`                            |
| One look for every form             | `FormViewProvider`, with `FormViewOptions` and `FormViewPreview` in settings   |
| Choosing that look from pictures    | `RadioCard` with a `FormViewPicture` for each choice                           |

## `common/form-layout` — `FormLayout`, `FormSection`, `FormGroup`, `FormActions`, `FormErrorSummary`, `FormViewProvider`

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
| `labels`, `labelWidth` | `top \| start \| end`, `"10rem"` | beside the control from 28rem of width; above it when narrower. Two columns then need 46rem    |
| `density`              | `standard \| compact \| roomy`   | gaps and control height, on top of the user's own density; touch sizes stay                    |
| `variant`              | `plain \| card \| ruled`         | headings on the page; a card per section; the hairline cells of a printed form                 |
| `nav`, `navLabel`      | `boolean`                        | section menu and field search: beside the form from 56rem, else in `FormActions`               |
| `flow`                 | `scroll \| paged`                | `paged` shows one section at a time; `section`, `onSectionChange` control it                   |
| `enterKey`             | `submit \| next`                 | `next`: Enter to the next field, Shift+Enter back, at the end to the submit button             |
| `focusErrors`          | `true`                           | after a submit, to the first field with an `error`, or else to a `FormError`, also a later one |

It is `noValidate`: the application validates and gives each `Field` its `error`.
One thing holds a form back by itself: a typed day or time that says no value,
because the application does not hear of such a text
([dates.md](dates.md#typed-days-and-times-in-a-form)).

`<FormViewProvider value={view}>` around the application gives every
`FormLayout`, `FormSection` and `FormGroup` the layout that it does not choose
itself, so an institution or a person chooses once. A form states a layout
only where its fields need another one. Its window opens as wide as the
columns need:

```tsx
const size = formWindowSize(useFormView()); // or formWindowSize(view, "lg")
<WindowDialog open={open} onOpenChange={setOpen} size={size}>
  …
</WindowDialog>;
```

| `FormSection`                                        | Notes                                                                                                             |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `title`, `description`, `actions`                    | `title` required; `id` is the anchor (give stable ones); under 28rem the description goes below title and actions |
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

`ruled` makes one frame of all fields: each control fills its cell, without a
frame of its own. That holds for every control of the kit in every state,
with the parts of an address as cells too; the page "Formda alanlar" of the
showcase shows them all and `e2e/form-fields.spec.ts` measures them, so a new
control gets a row there.

Rules: say what to type in the `placeholder` of the empty control, not in a
`hint` under it; a hint is for what must stay in sight while the field is
filled in. Keep the values in state or a form library and memoise the fields of a
very long form (`apps/showcase/src/pages/form-sample.tsx`); do not wrap fields
in plain `<div>`s inside a section (they leave the grid); one `FormLayout` per
form, `FormActions` inside it; a frame that scrolls by itself sets
`--shell-top` and `--shell-bottom` to `0px`.

## `common/form-tabs` — `FormTabs`, type `FormTab`

The parts of a crowded form as tabs, one on screen at a time: the form stays
low without packing its fields. It stands inside a `WindowDialogForm` or a
`FormLayout`; the tabs stay in sight while a long part scrolls.

```tsx
<FormTabs
  label="Anahtarın bölümleri"
  tabs={[
    { id: "genel", title: "Genel", icon: KeyIcon, content: <FormGroup>…</FormGroup> },
    { id: "islemler", title: "İşlemler", icon: ListChecksIcon, count: chosen.length, content: <Field …>…</Field> },
  ]}
/>
```

| Prop                     | Type / values   | Notes                                                                                                                                    |
| ------------------------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `label`                  | `string`        | required; what the tabs are the parts of, for screen readers                                                                             |
| `tabs`                   | `FormTab[]`     | `id`, `title`, `icon`, `content`; `count` is how much the part holds, such as "12" chosen operations                                     |
| `value`, `onValueChange` | `string`        | the open part, where the application chooses it                                                                                          |
| `errorLabel`             | `(n) => string` | what a screen reader hears after a title with errors ("3 hatalı alan")                                                                   |
| `grows`                  | `boolean`       | takes the height left in a flex column (`WindowDialogBody className="flex flex-col"`), for a part whose control fills it (`Field grows`) |

Every part stays mounted, so nothing typed is lost. A tab counts the errors
of its fields in red, and a refused submit opens the tab of the first one and
focuses its field. The form is as high as its highest part, so nothing jumps
from tab to tab. As a direct child of a `WindowDialogBody` it gives the window
one height, whichever part is open, up to 44rem unless somebody pulls it higher;
each part scrolls by itself, and its scroll bar stands in the space beside the
fields. What stands above or below the tabs in the body, such as a short
message, stays in sight. On a page a closed part counts up to 28rem, 24rem on a
phone, so a long list in it leaves no empty page. Rules: two to five tabs of
related fields; the tab is the only title of its part, so no heading that
repeats it, and a control that fills a part stands in a `Field` with
`labelHidden`, whose asterisk (`required`) then stands at the tab; the first
tab holds what is always filled in; a form that fits
its window without scrolling needs none.

## `common/form-rows` — `FormRows`, type `FormRowsColumn`

Repeating records inside a form (hissedarlar, bağımsız bölümler, kalemler): a
table whose cells are the fields from 44rem of width, a card per record below.
For records that are only shown use `DataTable`.

| Prop                                                      | Type / values                    | Notes                                                                                                                                                               |
| --------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`, `rows`, `rowKey`                                 | `string`, `T[]`, `(row, i) => …` | required; `rowKey` must be stable, not the index                                                                                                                    |
| `columns`                                                 | `FormRowsColumn<T>[]`            | `id`, `header`, `cell(row, i)`, `width` (`"2fr"`, `"7rem"`), `error(row, i)`, `required`, `short`, `check`, `align` of the heading (`"end"` over amounts), `footer` |
| `rowTitle`                                                | `(row, i) => string`             | names a record ("3. satır")                                                                                                                                         |
| `firstNumber`                                             | `1`, `number`                    | the number of the first record, for rows that go on with a list                                                                                                     |
| `onAdd`, `onRemove`, `onDuplicate`                        | `() => void`, `(i) => void`      | each shows its button; a new record takes the focus                                                                                                                 |
| `minRows`, `maxRows`, `disabled`                          |                                  |                                                                                                                                                                     |
| `addLabel`, `removeLabel`, `duplicateLabel`, `emptyLabel` | `string`                         |                                                                                                                                                                     |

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

## `common/form-view-preview` — `FormViewPreview`, `FormViewPicture`

A picture of a form in the `value` just chosen, for the settings page that
offers `FormViewOptions`: a sample form in the window that opens for it. Where
there is less room, that window gets as narrow as its columns allow, and only
then the picture shrinks, so it keeps its columns also on a phone, whose forms
have one: a `label` such as "Ön izleme (bilgisayarda)" says so. Nothing in it
can be clicked or focused; a screen reader hears "Örnek form: 2 kolon,
etiketler solda" (`describe`).

```tsx
<FormViewOptions value={view} onValueChange={setView} />
<FormViewPreview value={view} />
```

`label` ("Ön izleme") stands above it, `title` ("Yeni kayıt") in its window;
`children` are `Field`s to show instead of the sample.

`FormViewPicture` is a small sketch of a form in a `value`, without a word in it:
the `picture` of a `RadioCard` ([choices.md](choices.md)) for each choice, above
the preview of all of them together. It is drawn in `currentColor` and hidden
from screen readers, which hear the title of its card. For the places of the
labels give it `columns: 1`, where a label beside its input has room.

## `common/form-nav` — `FormNav`, `FormSectionState`

The section menu `FormLayout nav` shows; place it yourself (inside the
`FormLayout`) only for a frame of your own. `onNavigate(go)` is called with
the choice: call `go()` (after closing a sheet). `FormSectionState` is the
mark at the end of a row (errors, ✓, "3/7").

## `lib/form-layout` — `useFormLayout`, `isFilled`, `parseFormView`, `defaultFormView`, `useFormView`, `formWindowSize`

Types `FormView`, `FormColumns`, `FormLabels`, `FormDensity`, `FormVariant`,
`FormSpan`, and:

- `useFormLayout()` inside a `FormLayout`: `sections`, `fields`, `errors`,
  `required`, `filled`, `active`, `flow`, `goToField(id)`, `goToSection(id)`,
  `goToNextError()`; null outside. For a bar or summary of your own.
- `isFilled(value)`: whether a value counts as filled in (0 does, blanks and
  `false` do not). `parseFormView(saved, fallback?)`: a saved view, checked;
  `defaultFormView`.
- `useFormView()`: the layout a form gets here when it chooses none.
  `formWindowSize(view, size?)`: the `WindowDialogSize` in which it has room
  for the labels and every column, at least `size` (`md`); `sm` is for a few
  short fields one under another and grows only for labels beside them.
  `formWindowRoom(view)`: the narrowest window, in rem, that shows them all.
- The index behind it: `createFormIndex`, `summarizeForm`, `nextError`,
  `sectionNeighbours`, `fieldPlace`; types `FormIndex`, `FormIndexField`,
  `FormIndexSection`, `FormIndexMessage`, `FormSectionSummary`, `FormSummary`,
  `FormLayoutState`.
- Contexts and the grid's sums: `FormLayoutContext`, `FormSectionContext`,
  `FormViewContext`, `FormDefaultsContext`, `trackSpan`, `spanVariables`. The grid itself is CSS:
  `styles/form.css`.

## `lib/form-state` — `useFormState`, `focusFormOnOpen`, `controlsOf`, `scrollerOf`

What makes a `<form>` a form of the kit; for a form frame of your own beside
`FormLayout`, `WindowDialogForm` and `Wizard`. `useFormState(root, { flow,
focusErrors, onSectionChange })` gives the `state` for a `FormLayoutContext`,
the `id` for the form's `data-form`, and `submitted` and `typed` to call on
submit and on input: it keeps the index of the fields and goes to the first
error after a submit, or to the message about the whole form.
`controlsOf(field)` lists the controls of a field that are filled in,
`scrollerOf(element)` finds what scrolls it.

`focusFormOnOpen(event, panel)` is for the `onOpenAutoFocus` of a panel that
can hold a form, as a [`Drawer`](dialogs.md) has it: the focus goes to the
first field or, where that one is filled in already, to the first required one
that is still empty and shows without scrolling. A form that comes a moment later
gets it too, unless somebody has moved the focus, or pressed a key or the mouse in
the panel. A panel without a form keeps its default.
