# Form controls

## `ui/input` — `Input`

Native input with kit styling. Mark invalid fields with `aria-invalid`.
Inputs use 16px text below `md` so iOS does not zoom.

## `ui/textarea` — `Textarea`

Grows with its text (CSS `field-sizing: content`, with a scrollHeight
fallback). Extra props: `minRows` (default 3), `maxRows` (then it scrolls),
`showCount` (a "12/140" counter under the field, using `maxLength`; it turns
the warning colour at 90%).

```tsx
<Textarea minRows={2} maxRows={6} />
<Textarea value={v} onChange={(e) => setV(e.target.value)} maxLength={140} showCount />
```

## `common/input-group` — `InputGroup`, `InputGroupInput`, `InputGroupAddon`, `InputGroupButton`, `InputGroupAction`, `ButtonInput`, `InputAction`, `SearchInput`, `PasswordInput`, `NumberInput`

An input with icons, text or buttons attached. The group draws the border,
hover, focus ring, disabled and invalid state (`aria-invalid` on the inner
input); the inner input is bare. Use it instead of absolutely positioned
icons or a `Button` placed beside an `Input`.

```tsx
<InputGroup>
  <InputGroupAddon><GlobeIcon /></InputGroupAddon>
  <InputGroupInput id="host" placeholder="alt-alan" />
  <InputGroupAddon align="end">.kentos.dev</InputGroupAddon>
</InputGroup>

<InputGroup>
  <InputGroupInput readOnly value={url} />
  <InputGroupAddon align="end">
    <InputGroupButton aria-label="Kopyala" onClick={copy}><CopyIcon /></InputGroupButton>
  </InputGroupAddon>
</InputGroup>
```

### Buttons joined to the field: `ButtonInput`

Full-height buttons on either side, drawn as one control with the field.

```tsx
<ButtonInput
  aria-label="Adres"
  prefix={<MapPinIcon />}
  shortcut="/" // focuses the field
  value={address}
  onValueChange={setAddress}
  actions={[
    { label: "Konumumu kullan", icon: LocateFixedIcon, align: "start", iconOnly: true, onSelect: locate },
    {
      label: "Temizle",
      icon: XIcon,
      iconOnly: true,
      shortcut: "escape",
      disabled: !address,
      onSelect: clear,
    },
    { label: "Gönder", icon: SendIcon, variant: "default", shortcut: "mod+enter", onSelect: send },
  ]}
/>;
```

| Prop               | Type                      | Notes                                                                                              |
| ------------------ | ------------------------- | -------------------------------------------------------------------------------------------------- |
| `actions`          | `readonly InputAction[]`  | in reading order; required                                                                         |
| `shortcut`         | `string`                  | focuses the field from anywhere; keycap hint until focused                                         |
| `prefix`, `suffix` | `ReactNode`               | icon or text before / after the value                                                              |
| `onValueChange`    | `(value: string) => void` | beside the native `value`, `defaultValue`, `onChange`                                              |
| `disabled`         | `boolean`                 | disables the buttons too; use `readOnly` for a field only its buttons change                       |
| `className`        | `string`                  | the whole control; `inputClassName` the inner input; other props (`id`, `type`, …) go to the input |

| `InputAction`      | Notes                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `label`            | button text, or the name and tooltip of an icon-only button; required                                  |
| `icon`, `iconOnly` | `iconOnly` needs `icon` and a `TooltipProvider`                                                        |
| `align`            | `"start"` (left) or `"end"` (right, default)                                                           |
| `variant`          | `ghost` (default), `secondary`, `default` (the view's primary action), `destructive`                   |
| `shortcut`         | presses the button: `"enter"`, `"escape"`, `"mod+k"` ([lib/shortcut](helpers.md))                      |
| `shortcutScope`    | `"field"` (default): while the input is focused; `"page"`: anywhere, e.g. `"mod+s"`                    |
| `onSelect`, `type` | `type="submit"` sends the surrounding form; the default never does                                     |
| `disabled`         | its shortcut is off too, so the key keeps its native effect (Escape on an empty field closes a dialog) |
| `loading`, `id`    | spinner and wait (the shortcut presses nothing); `id` keeps identity when labels change                |

An enabled `"escape"` action runs before a surrounding dialog or sheet would
close.

Rules: at most three or four buttons (more belong in a menu); a field-scoped
shortcut cannot be a typed character (`"k"`, `"/"`); avoid combinations the
browser keeps (`mod+t`, `mod+n`, `mod+w`) and, in fields people type in,
`alt+letter` (⌥C is "ç" on macOS). Phones: buttons are touch size,
those with an `icon` show only the icon, keycap hints are hidden — give every
text button an icon when there are several.

For other compositions (a menu button in the field) use the part,
`InputGroupAction` (`Button` props without `size`; `align`, default `"end"`).
Write start actions before the input and end actions after it.

```tsx
<InputGroup>
  <ActionMenu entries={protocols} title="Protokol">
    <InputGroupAction align="start">
      https://
      <ChevronDownIcon />
    </InputGroupAction>
  </ActionMenu>
  <InputGroupInput aria-label="Alan adı" />
  <InputGroupAction onClick={verify}>Doğrula</InputGroupAction>
</InputGroup>;
```

### Ready-made fields

Ready-made fields (other input props pass through to the inner input, so
`id`, `placeholder`, `aria-label`, `autoComplete` work as usual):

| Component       | Props                                                                                                | Behaviour                                                                                                                                                                                                                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SearchInput`   | `value`, `onValueChange`, `shortcut?`, `focusOnShortcut?`, `clearLabel?`                             | glass icon; clear button while there is text, for the pointer; Escape clears, so Tab goes on to the next field; Enter sends no form around it, except one that is the search itself (`role="search"`); `shortcut` hint while empty; with `focusOnShortcut` the key (outside a field, no modifier) focuses it (`lib/shortcut`) |
| `PasswordInput` | `showLabel?`, `hideLabel?`                                                                           | eye button toggles visibility (`aria-pressed`)                                                                                                                                                                                                                                                                                |
| `NumberInput`   | `value: number \| null`, `onValueChange`, `min?`, `max?`, `step?`, `prefix?`, `suffix?`, `steppers?` | −/+ buttons (`steppers={false}` leaves them out, for two numbers side by side), ↑/↓ (Shift ×10), reads "1.250,5" as people write it (`readNumber`), clamps on blur, `role="spinbutton"`                                                                                                                                       |

Browser autofill (saved user names and passwords) keeps the field's own
surface and text colour in every input, so the group shows no tinted box
around the bare inner input (base rule in `styles/tokens.css`).

## `common/otp-input` — `OtpInput`

One-time code boxes (two-factor, e-mail verification). Underneath it is one
real input with `autocomplete="one-time-code"`, so typing, pasting the whole
code, SMS autofill, backspace and screen readers behave normally. The boxes
shrink to fit narrow screens.

```tsx
<OtpInput
  id="code"
  value={code}
  onValueChange={setCode}
  onComplete={verify}
  groupSize={3}
  aria-invalid={bad}
/>;
```

| Prop                     | Type                          | Notes                            |
| ------------------------ | ----------------------------- | -------------------------------- |
| `length`                 | `number`                      | default 6                        |
| `value`, `onValueChange` | `string`                      | controlled                       |
| `onComplete`             | `(value) => void`             | when the last character arrives  |
| `mode`                   | `"numeric" \| "alphanumeric"` | alphanumeric upper-cases letters |
| `groupSize`              | `number`                      | a dash after every n boxes       |

## `common/signature-pad` — `SignaturePad`, `isSignatureEmpty`, `normalizeSignature`, `signatureFrame`, `toSignaturePoint`, `fromSignaturePoint`, `signatureToPath`, `signatureToSvg`, types `SignatureData`, `SignatureStroke`, `SignaturePoint`, `SignatureFrame`

A signature surface for field work (delivery receipts, notification
records): draw with a finger, pen or mouse. Drawing has no keyboard path, so
offer another way (a typed name, a photo of a signed paper) where the law
allows it. Strokes are plain point data
(`SignatureData`: x and y as 0–1 fractions of the pad, plus the pad's
`ratio`), so the value saves as JSON, redraws crisply at any size and pixel
density (a `ResizeObserver` repaints it), and keeps its shape when a phone
signature is shown on a wide pad. Strokes are smoothed with quadratic curves
through the midpoints. The pen colour is read from a token on every draw, so
dark mode and accents follow.

```tsx
<SignaturePad value={signature} onValueChange={setSignature} aria-label="Teslim alan imzası" />;

// Saving or showing it: a cropped SVG that takes the text colour.
<div dangerouslySetInnerHTML={{ __html: signatureToSvg(signature) }} />;
```

| Prop                      | Type                            | Notes                                                                                   |
| ------------------------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| `value`, `onValueChange`  | `SignatureData \| null`         | controlled; `null` is empty; after every stroke, undo and clear                         |
| `defaultValue`            | `SignatureData \| null`         | uncontrolled start                                                                      |
| `height`                  | `number` (rem)                  | default 12                                                                              |
| `penWidth`, `penToken`    | `number`, CSS property          | 2.5px; default `--text-strong`                                                          |
| `disabled`, `readOnly`    | `boolean`                       | disabled keeps dimmed buttons; readOnly shows only the signature                        |
| `aria-label`              | `string`                        | default "İmza"; `aria-labelledby`, `aria-describedby`, `aria-invalid` go to the surface |
| `placeholder`             | `string`                        | "Buraya imzalayın" while empty, on the baseline                                         |
| `undoLabel`, `clearLabel` | `string`                        | "Geri al", "Temizle"                                                                    |
| `signedText`, `emptyText` | `(strokes) => string`, `string` | the surface is `role="img"`; this is its description for screen readers                 |

Helpers (pure, tested):

| Function                                                   | Does                                                                                                                                                 |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isSignatureEmpty(value)`                                  | no value, or no stroke with a point                                                                                                                  |
| `normalizeSignature(input)`                                | cleans data from outside (drops bad points, rounds to 4 decimals); `null` if nothing is left                                                         |
| `signatureToPath(value, height = 100)`                     | SVG path `d` of the smoothed strokes; `""` when empty                                                                                                |
| `signatureToSvg(value, options)`                           | standalone SVG cropped to the strokes; options `height` 160, `strokeWidth` 2.5, `padding` 8, `color` `currentColor`, `label` "İmza"; `""` when empty |
| `signatureFrame`, `toSignaturePoint`, `fromSignaturePoint` | pad pixels ↔ signature points (type `SignatureFrame`); for custom drawing or hit testing                                                             |

Phones: the surface is the only part with `touch-action: none`, so the page
still scrolls over everything else; "Geri al" and "Temizle" are 40px tall and
share the row. Rules: a `Field` label cannot point at the surface (it is not
a labelable element), so give `aria-label` or `aria-labelledby`; the pad
needs a pointer, so keep a way to continue without a signature where the
process allows it; inline `signatureToSvg` output takes the text colour
(`currentColor`), but as a file or `<img>` pass a real `color` (for example
`black`), because there is no text colour to inherit. The output holds only
numbers and escaped `color`/`label`.

## `ui/label` — `Label`

Radix label; pair with `htmlFor`, or use `Field`, which does it. An icon may
stand inside. Fades with a disabled control: a `peer` before it, or a
`group` with `data-disabled="true"` around both.

## `common/field` — `Field`, `CheckField`, `RequiredMark`, `FormError`

A labelled control. An only-child control gets the label's id, the error
(`aria-invalid`) and the description (`aria-describedby`) by itself: every
control of the kit takes them, and one of your own passes them to its input.

```tsx
<Field label="Proje adı" required hint="Kısa kimlikler bu adla başlar." error={error}>
  <Input value={name} onChange={…} />
</Field>
<CheckField label="Asansör var"><Checkbox checked={lift} onCheckedChange={…} /></CheckField>
<FormError message={submitError} />
```

| Prop                      | Type                  | Notes                                                                                                                                                                |
| ------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`                   | `ReactNode`           | required                                                                                                                                                             |
| `htmlFor`                 | `string`              | id of the control; needed when it is not the only child, or is a `Select` (id on its `SelectTrigger`)                                                                |
| `error`, `hint`           | `string`, `ReactNode` | the error replaces the hint, `role="alert"`                                                                                                                          |
| `required`                | `boolean`             | asterisk, "zorunlu" for screen readers: on every field that a save needs                                                                                             |
| `action`                  | `ReactNode`           | at the end of the label's row, or after the label of a `CheckField`: a help button, a link                                                                           |
| `group`                   | `boolean`             | several controls under one label (radio buttons, en × boy) (`Field`)                                                                                                 |
| `span`, `short`, `labels` | `1…6 \| "full"`, …    | its place in a form's grid: columns taken; two short fields share a phone row; `labels="top"`                                                                        |
| `labelHidden`             | `boolean`             | only screen readers hear the label: for a control that fills a tab of `FormTabs` (`Field`)                                                                           |
| `grows`                   | `boolean`             | takes the height that is left in a flex column (`WindowDialogBody className="flex flex-col gap-4"`) and its control with it; give the control `max-h-none` (`Field`) |
| `filled`                  | `boolean`             | `isFilled(value)`, for the form's progress                                                                                                                           |

Inside a `FormSection` or `FormGroup` ([form-layout.md](form-layout.md)) the
form decides where labels sit and how many columns there are.

`FormError` says what is wrong with the whole form and stands above its fields.
In a `FormLayout` or a `WindowDialogForm` it comes into view after a submit,
also when it comes later, from the server, unless a field has an `error`.

`RequiredMark` is the same asterisk for a name that is no label of a `Field`,
right after its text in one element: `<span>Tutar<RequiredMark /></span>`.

## `ui/select` — `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `SelectSeparator`, `SelectScrollUpButton`, `SelectScrollDownButton`

```tsx
<Select value={env} onValueChange={setEnv}>
  <SelectTrigger className="w-full">
    <SelectValue placeholder="Ortam seçin" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="production">production</SelectItem>
  </SelectContent>
</Select>;
```

`SelectTrigger` takes `size="sm" | "default"`. Item values must be non-empty strings.
Options that belong together stand in a `SelectGroup` under its `SelectLabel`.
Below `md` `SelectContent` opens as a bottom sheet (40px rows over a dimmed
backdrop); `sheet` forces it (`true`) or the floating list (`false`). A list that
does not fit scrolls: under the pointer or the wheel at the buttons of its ends on
a computer, under the finger in the sheet. For long or searchable lists use
`Combobox`.

## `ui/checkbox` — `Checkbox`; `ui/switch` — `Switch`

`checked` / `onCheckedChange`, `size` `"sm" | "default" | "lg"`. Checkbox values
can be `"indeterminate"` (a dash, for "some of these"): use
`onCheckedChange={(v) => set(v === true)}`. Both are larger on phones and
coarse pointers, with a hit area beyond what is drawn.

`Switch` only: `pending` (the change is being saved: a spinner, no more
changes, the focus stays), `onIcon` / `offIcon` in the thumb.

Use `Switch` for settings that apply at once, `Checkbox` inside forms that are
submitted. Lists of them: `CheckboxGroup`, `SwitchList` ([choices](choices.md)).

## `ui/radio-group` — `RadioGroup`, `RadioGroupItem`

```tsx
<RadioGroup value={v} onValueChange={setV}>
  <div className="flex items-center gap-2.5">
    <RadioGroupItem value="full" id="ip-full" />
    <Label htmlFor="ip-full">Tam adres</Label>
  </div>
</RadioGroup>;
```

## `common/segmented` — `Segmented`, `SegmentedOption`

One of two to five choices, all in sight; 4px taller than an input of its
size, at every density and on touch screens. Native radio
buttons (arrow keys); the chosen one can also be dragged along the track.
Labels are never cut: what does not fit side by side breaks into even rows.
The track and the chosen segment have the same corners, `--radius-md`,
like an input, at every radius scope.

```tsx
<Segmented
  label="Tema" // accessible name of the group
  value={mode}
  onValueChange={setMode} // typed by the options' values
  options={[
    { value: "light", label: "Açık", icon: SunIcon },
    { value: "dark", label: "Koyu", icon: MoonIcon },
  ]}
/>;
```

| Prop        | Notes                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `options`   | `SegmentedOption[]`: `{ value, label, icon?, count?, tone?, disabled? }`; `tone` `"success" \| "danger"` for a verdict (Onayla, Reddet) |
| `value`     | null while nothing is chosen; then set `required` in a form                                                                             |
| `size`      | `"sm" \| "default" \| "lg"`: the heights of buttons and inputs                                                                          |
| `variant`   | `"solid"` (default), or `"quiet"`: a raised thumb for a toolbar                                                                         |
| `iconsOnly` | draws the icons alone, the labels as tooltips                                                                                           |

It fills its container: `className="w-fit"` makes it as wide as its labels. In a
form: `<Field label="Karar" group>`. `onChange` is the old name of
`onValueChange` and still works. More than five choices: `Select` or
`RadioGroup`.

## `lib/segment-layout` — `segmentLayout`, type `SegmentLayout`

`segmentLayout(widths, available)` picks the layout of a `Segmented`: equal
widths, by the labels, tight, or rows as even as they can be.

## `ui/toggle` — `Toggle`, `toggleVariants`; `ui/toggle-group` — `ToggleGroup`, `ToggleGroupItem`

`variant`: `default | outline`; `size`: `sm | default | lg` (density
heights `--control-h-*` like `Button`, at least 36/40/44px below `md` and on touch screens). `ToggleGroup`
takes `type="single" | "multiple"` and passes `variant`/`size` to items.
