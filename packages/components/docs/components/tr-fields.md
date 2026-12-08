# Turkish identity and contact fields

Phone number, TC kimlik no and IBAN: the three values a Turkish form asks for
most. Each is a field that writes the value with its separators while typing
and a `lib/` module with the same rules as plain functions. The value of a
field is always the plain, normalised string (`"5321234567"`, `"10000000146"`,
`"TR330006100519786457841326"`); only the text on screen has spaces. The vergi
kimlik no is not here: no checksum is verified for it.

Unlike `DatePicker` and `TimePicker`, these fields show no message of their
own: take the problem from `onValidityChange` and pass
`phoneMessages[problem]` (or `tcknMessages`, `ibanMessages`) to `Field`'s
`error`, so the message sits under the label like any other field's.

## `common/phone-input` — `PhoneInput`, `phoneMessages`

A Turkish phone number as its 10 national digits (no leading 0). The text is
written "0532 123 45 67" as it is typed, the caret stays where the user is
typing (also when a space appears or Backspace meets one), and a number pasted
or autofilled in any common form is read: "+90 532 123 45 67", "0532 123 45
67", "(0532) 123-45-67", "5321234567".

```tsx
const [phone, setPhone] = useState("");
const [problem, setProblem] = useState<PhoneProblem | null>(null);

<Field label="Cep telefonu" htmlFor="gsm" error={problem ? phoneMessages[problem] : undefined}>
  <PhoneInput id="gsm" value={phone} onValueChange={setPhone} onValidityChange={setProblem} />
</Field>;
```

| Prop                     | Notes                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `value`, `onValueChange` | the national digits, `""` when empty; `defaultValue` leaves the value to the field. Other writings of `value` are read       |
| `validateOn`             | `"blur"` (default): a problem shows after the field is left; `"mount"`: from the first render, for a stored wrong number     |
| `onValidityChange`       | `(problem: PhoneProblem \| null) => void`: the problem being shown; null as the user edits again or the number is fixed      |
| `name`                   | a form posts the digits (`5321234567`) through a hidden input, not the spaced text                                           |
| `aria-invalid`           | given explicitly (a server error) it wins over the validation                                                                |
| others                   | go to the `<input>` (`id`, `placeholder`, `ref`, `aria-*`); `className` styles the whole control, `inputClassName` the input |

`phoneMessages`: Turkish default texts per `PhoneProblem`, for `Field`'s
`error` ("Telefon numarası 10 haneli olmalı."); write your own to override.

Phones: `type="tel"` brings the phone keypad, `autoComplete="tel-national"`
lets the browser fill the user's number, text is 16px and the field is 40px
tall. Rules: an empty value is never invalid (make it required in the form);
do not pass `onChange` (use `onValueChange`); a number from another country
("+44 …") is not taken; show stored numbers with `formatPhone` or, when
personal data must be hidden, `maskPhone`.

## `common/tckn-input` — `TcknInput`, `tcknMessages`

A TC kimlik numarası as its 11 digits. Letters and separators are dropped as
they are typed; a pasted number in groups ("100 000 001 46") is read. Same
props as `PhoneInput` (`validateOn`, `onValidityChange` with `TcknProblem`,
`name`, …). After the field is left, a non-empty number that is
not 11 digits, starts with 0 or has wrong check digits sets `aria-invalid`.

```tsx
<Field label="TC kimlik no" htmlFor="tckn" error={problem ? tcknMessages[problem] : undefined}>
  <TcknInput id="tckn" value={tckn} onValueChange={setTckn} onValidityChange={setProblem} />
</Field>;
```

`tcknMessages`: "TC kimlik numarası 11 haneli olmalı.", "…0 ile başlayamaz.",
"TC kimlik numarası hatalı. Numarayı kontrol edin." (wrong check digits).

Phones: `inputMode="numeric"`, `autoComplete="off"`. Rules: the field shows the
number in full; display a stored number with `maskTckn` ("100******46"); a
valid checksum does not prove the person exists.

## `common/iban-input` — `IbanInput`, `ibanMessages`

A Turkish IBAN. "TR" stands fixed at the start of the field and the user types
the 24 digits, written in groups of four ("33 0006 1005 1978 6457 8413 26"). The
value is the whole IBAN without spaces, `"TR330006100519786457841326"`, and
`""` while no digit is typed. A pasted IBAN is read with or without "TR",
spaces and lower case; another country's IBAN is not taken. Same props as
`PhoneInput`. After the field is left, a non-empty IBAN that is incomplete or
whose check digits (mod 97) do not match sets `aria-invalid`.

```tsx
<Field label="IBAN" htmlFor="iban" error={problem ? ibanMessages[problem] : undefined}>
  <IbanInput id="iban" value={iban} onValueChange={setIban} onValidityChange={setProblem} />
</Field>;
```

`ibanMessages` per `IbanProblem`: "IBAN eksik: TR ile birlikte 26 karakter
olmalı.", "Yalnızca TR ile başlayan IBAN girilebilir.", "IBAN hatalı: TR'den
sonra yalnızca rakam olmalı.", "IBAN hatalı: kontrol hanesi tutmuyor.".

Phones: `inputMode="numeric"`; the 24 digits and "TR" fit 360px at the
default text size (a larger text size scrolls inside the field, never the
page). Rules: for the bank behind an IBAN use `ibanBankCode` (the code only; no
names are looked up); show stored IBANs with `formatIban` or `maskIban`.

## `lib/phone` — `parsePhone`, `formatPhone`, `phoneProblem`, `isValidPhone`, `isMobilePhone`, `phoneE164`, `maskPhone`, `phoneMask`, `PhoneProblem`

The rules of a Turkish phone number, without a field.

| Export                   | Result                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `parsePhone(text)`       | the national digits, at most 10 ("+90 (532) 123-45-67" → `"5321234567"`); `""` for nothing or another country |
| `formatPhone(text)`      | `"0532 123 45 67"`; a partial number gets as many groups as it has digits ("5321" → `"0532 1"`)               |
| `phoneProblem(text)`     | `PhoneProblem \| null`: `"length"` (not 10 digits) or `"prefix"` (first digit not 2–5)                        |
| `isValidPhone(text)`     | `phoneProblem(text) === null`                                                                                 |
| `isMobilePhone(text)`    | valid and starting with 5                                                                                     |
| `phoneE164(text)`        | `"+905321234567"`, or null when not valid                                                                     |
| `maskPhone(text, mask?)` | KVKK display: `"0532 *** ** 67"` (a partial number keeps only its first three digits)                         |
| `phoneMask`              | the `InputMask` of a phone field (value: national digits)                                                     |

```ts
phoneE164("0532 123 45 67"); // "+905321234567"
maskPhone("5321234567"); // "0532 *** ** 67"
```

## `lib/tckn` — `parseTckn`, `tcknProblem`, `isValidTckn`, `maskTckn`, `tcknMask`, `TcknProblem`

| Export                  | Result                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------- |
| `parseTckn(text)`       | the digits, at most 11                                                                   |
| `tcknProblem(text)`     | `TcknProblem \| null`: `"length"` (not exactly 11 digits), `"leadingZero"`, `"checksum"` |
| `isValidTckn(text)`     | `tcknProblem(text) === null`; spaces are ignored                                         |
| `maskTckn(text, mask?)` | KVKK display: `"100******46"` (a partial number keeps only its first three digits)       |
| `tcknMask`              | the `InputMask` of a TC kimlik no field                                                  |

The check digits: the 10th is `((d1+d3+d5+d7+d9)·7 − (d2+d4+d6+d8)) mod 10` with
a non-negative modulo, the 11th is `(d1+…+d10) mod 10`. `"10000000146"` is
valid.

## `lib/iban` — `normalizeIban`, `formatIban`, `hasValidIbanChecksum`, `ibanProblem`, `isValidIban`, `ibanBankCode`, `ibanDigits`, `maskIban`, `ibanMask`, `IbanProblem`

| Export                       | Result                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `normalizeIban(text)`        | letters and digits only, capitalised ("tr33 0006" → `"TR330006"`)                                                                 |
| `formatIban(text)`           | groups of four, no trailing space: `"TR33 0006 1005 1978 6457 8413 26"`                                                           |
| `hasValidIbanChecksum(text)` | ISO 13616 mod 97-10 check digits, for an IBAN of any country; says nothing about length                                           |
| `ibanProblem(text)`          | `IbanProblem \| null` for a Turkish IBAN: `"country"` (not TR), `"length"` (not 26), `"format"` (a letter after TR), `"checksum"` |
| `isValidIban(text)`          | `ibanProblem(text) === null`                                                                                                      |
| `ibanBankCode(text)`         | the 5-digit bank code (`"00061"`), null until typed or for another country                                                        |
| `ibanDigits(text)`           | the (at most 24) digits after "TR"; `""` for another country's IBAN                                                               |
| `maskIban(text, mask?)`      | KVKK display: `"TR33 **** **** **** **** **13 26"`                                                                                |
| `ibanMask`                   | the `InputMask` of an IBAN field (value: the digits after "TR", shown in the groups of the whole IBAN)                            |

## `lib/input-mask` — `useMaskedInput`, `maskInput`, `maskPaste`, `InputMask`, `MaskEdit`, `MaskedText`

What the three fields are built on, for other fields whose text has separators
(a card number, a plate). An `InputMask` has `parse(text)` (the value a text
says, capped to `max`, and the same for its own output), `format(value)` (the
text for a value, also a partial one, never ending in a separator) and an
optional `blank(text)`.

| Export                                      | Use                                                                                                                                                          |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `maskInput(raw, caret, mask, edit?)`        | after an edit: `MaskedText` (`text`, `caret`, `value`); the caret stays after the same characters; deleting only a separator deletes the character beside it |
| `maskPaste(text, start, end, pasted, mask)` | pasted text over a selection: `MaskedText`, or null when nothing of it belongs to the value; a whole value replaces everything                               |
| `useMaskedInput({ mask, value, … })`        | the state of a field: `inputProps` (`value`, `onChange`, `onPaste`, `onBlur`, `aria-invalid`) for the `<input>`, plus `value`, `text`, `problem`, `invalid`  |

```tsx
const field = useMaskedInput({ mask: phoneMask, value, onValueChange, problem: phoneProblem });
<input type="tel" {...field.inputProps} />;
```

Rules: `parse` must give the same result for its own output; `format` of a
shorter value must be the start of `format` of a longer one (the caret is
placed by it). A problem is shown after blur and goes at the next edit.
