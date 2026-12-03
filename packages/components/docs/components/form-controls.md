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

| Component       | Props                                                                                   | Behaviour                                                                                                                                                                           |
| --------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SearchInput`   | `value`, `onValueChange`, `shortcut?`, `focusOnShortcut?`, `clearLabel?`                | glass icon; clear button while there is text; Escape clears; `shortcut` hint while empty; with `focusOnShortcut` the key (outside a field, no modifier) focuses it (`lib/shortcut`) |
| `PasswordInput` | `showLabel?`, `hideLabel?`                                                              | eye button toggles visibility (`aria-pressed`)                                                                                                                                      |
| `NumberInput`   | `value: number \| null`, `onValueChange`, `min?`, `max?`, `step?`, `prefix?`, `suffix?` | −/+ buttons, ↑/↓ (Shift ×10), Turkish decimal comma, clamps on blur, `role="spinbutton"`                                                                                            |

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

## `ui/label` — `Label`

Radix label; pair with `htmlFor`.

## `common/field` — `Field`, `FormError`

```tsx
<Field label="Proje adı" htmlFor="name" hint="Kısa kimlikler bu adla başlar." error={error}>
  <Input id="name" aria-invalid={!!error} />
</Field>
<FormError message={submitError} />
```

| Prop      | Type        | Notes                             |
| --------- | ----------- | --------------------------------- |
| `label`   | `ReactNode` | required                          |
| `htmlFor` | `string`    | id of the control                 |
| `hint`    | `ReactNode` | shown when there is no error      |
| `error`   | `string`    | replaces the hint, `role="alert"` |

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
Below `md` `SelectContent` opens as a bottom sheet (40px rows over a dimmed
backdrop); `sheet` forces it (`true`) or the floating list (`false`). For
long or searchable lists use `Combobox`.

## `ui/checkbox` — `Checkbox`; `ui/switch` — `Switch`

`checked` / `onCheckedChange`. Checkbox values can be `"indeterminate"`:
use `onCheckedChange={(v) => set(v === true)}`. Use `Switch` for settings that
apply at once, `Checkbox` inside forms that are submitted.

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

A row of native radio buttons for 2–4 exclusive options (keyboard: arrows).

```tsx
<Segmented
  label="Tema" // accessible group name (legend)
  value={mode}
  onChange={setMode} // typed by the options' values
  options={[
    { value: "light", label: "Açık", icon: SunIcon },
    { value: "dark", label: "Koyu" },
  ]}
/>;
```

## `ui/toggle` — `Toggle`, `toggleVariants`; `ui/toggle-group` — `ToggleGroup`, `ToggleGroupItem`

`variant`: `default | outline`; `size`: `sm | default | lg` (density
heights `--control-h-*` like `Button`, at least 36/40/44px below `md`). `ToggleGroup`
takes `type="single" | "multiple"` and passes `variant`/`size` to items.
