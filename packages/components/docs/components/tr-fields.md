# Turkish identity and contact fields

Phone number, TC kimlik no and IBAN: the three values a Turkish form asks for
most. Each is a field that writes the value with its separators while typing
and a `lib/` module with the same rules as plain functions. The value of a
field is always the plain, normalised string (`"5321234567"`, `"10000000146"`,
`"TR330006100519786457841326"`); only the text on screen has spaces. The
address (`AddressPicker`, il → ilçe → mahalle and street) follows them. The vergi
kimlik no is not here: no checksum is verified for it.

Unlike `DatePicker` and `TimePicker`, these fields show no message of their
own: take the problem from `onValidityChange` and pass
`phoneMessages[problem]` (or `tcknMessages`, `ibanMessages`) to `Field`'s
`error`, so the message sits under the label like any other field's.

## `common/phone-input` — `PhoneInput`, `phoneMessages`, `anyPhoneMessages`

A Turkish phone number as its 10 national digits (no leading 0). The text is
written "0532 123 45 67" as it is typed, the caret stays where the user is
typing (also when a space appears or Backspace meets one), and a number pasted
or autofilled in any common form is read: "+90 532 123 45 67", "0532 123 45
67", "(0532) 123-45-67", "5321234567". The country code can also be typed key
by key: "+", "+9" and "+90" stay on screen (the value stays empty), and the
first digit after them turns the text into "05…". Another country's code
("+4…") is not accepted, and the field is emptied when it is left with only a
code in it.

```tsx
const [phone, setPhone] = useState("");
const [problem, setProblem] = useState<PhoneProblem | null>(null);

<Field label="Cep telefonu" htmlFor="gsm" error={problem ? phoneMessages[problem] : undefined}>
  <PhoneInput id="gsm" value={phone} onValueChange={setPhone} onValidityChange={setProblem} />
</Field>;
```

| Prop                     | Notes                                                                                                                        |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `scope`                  | `"personal"` (default): the mobiles and landlines of Turkey; `"any"`: every number that somebody can call, see below         |
| `value`, `onValueChange` | the national digits, `""` when empty; `defaultValue` leaves the value to the field. Other writings of `value` are read       |
| `validateOn`             | `"blur"` (default): a problem shows after the field is left; `"mount"`: from the first render, for a stored wrong number     |
| `onValidityChange`       | `(problem: PhoneProblem \| null) => void`: the problem being shown; null as the user edits again or the number is fixed      |
| `name`                   | a form posts the digits (`5321234567`) through a hidden input, not the spaced text                                           |
| `aria-invalid`           | given explicitly (a server error) it wins over the validation                                                                |
| others                   | go to the `<input>` (`id`, `placeholder`, `ref`, `aria-*`); `className` styles the whole control, `inputClassName` the input |

`phoneMessages`: Turkish default texts per `PhoneProblem`, for `Field`'s
`error` ("Telefon numarası 10 haneli olmalı."); write your own to override.
`anyPhoneMessages`: the same for a field with `scope="any"`.

**`scope="any"`** is for the number of somebody else: a company, an official, or
a person who lives abroad. It also takes "0850 123 45 67", "444 1 234", and a
number that starts with the code of another country, "+49 151 …" or "0049 151 …".
Its value keeps that code (`"+4915112345678"`), and `phoneE164(value, "any")`
gives one form for all of them.

```tsx
<PhoneInput id="phone" scope="any" autoComplete="off" value={phone} onValueChange={setPhone} />;
```

Phones: `type="tel"` brings the phone keypad, `autoComplete="tel-national"`
lets the browser fill the user's number, text is 16px and the field is 40px
tall. Rules: an empty value is never invalid (make it required in the form);
do not pass `onChange` (use `onValueChange`); a number from another country
("+44 …") needs `scope="any"`; show stored numbers with `formatPhone` or, when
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

## `common/address-picker` — `AddressPicker`, `AddressPickerProps`, `AddressOption`, `AddressLoader`, `AddressMessages`

A Turkish address as a cascade: il → ilçe → mahalle (each a searchable
`Combobox`, a bottom sheet on phones), then free text for sokak, bina no,
daire and an optional posta kodu. The kit ships no address data: pass the
options. The value is a plain `AddressValue` (`lib/address`: ids of the chosen
il, ilçe and mahalle, `null` while not chosen, and the typed texts).

```tsx
const [address, setAddress] = useState(emptyAddress);

<AddressPicker
  value={address}
  onValueChange={(next, names) => {
    setAddress(next);
    setLine(formatAddress(next, names)); // "Atatürk Mah. 12. Sok. No: 4 D: 3, Nilüfer/Bursa"
  }}
  ilOptions={iller}
  ilceOptions={(ilId) => api.ilceler(ilId)} // or an array: the ilçeler of value.il
  mahalleOptions={(ilceId) => api.mahalleler(ilceId)}
  required
  errors={{ mahalle: "Mahalle seçin." }}
/>;
```

| Prop                                     | Type / values                            | Notes                                                                                                                                                                                                                     |
| ---------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`, `onValueChange`, `defaultValue` | `AddressValue`; `(value, names) => void` | `names` is `{ il, ilce, mahalle }`: the names behind the ids, ready for `formatAddress`; a name is `null` when nothing is chosen, or when the chosen id was never in a list that loaded; `defaultValue` is `emptyAddress` |
| `ilOptions`                              | `AddressOption[]`                        | `{ id, name, keywords? }`; the id is what the value keeps                                                                                                                                                                 |
| `ilceOptions`, `mahalleOptions`          | `AddressOption[] \| AddressLoader`       | an array is the list for the chosen parent (the app filters); a loader `(parentId) => Promise<AddressOption[]>` is called when the parent changes                                                                         |
| `required`                               | `boolean \| AddressPart[]`               | marks with "*" and a screen-reader "(zorunlu)"; `true` is il, ilçe, mahalle, sokak, bina no (`requiredLabel` changes the word)                                                                                            |
| `errors`                                 | `Partial<Record<AddressPart, string>>`   | a message per part, as `Field`'s `error`; the part is also `aria-invalid`                                                                                                                                                 |
| `labels`, `placeholders`                 | `Partial<Record<AddressPart, string>>`   | Turkish defaults ("İl", "İl seçin", "Sokak / cadde", "Bina no", "Daire no", "Posta kodu")                                                                                                                                 |
| `messages`, `AddressMessages`            | `Partial<AddressMessages>`               | the texts around the pickers as functions of the part's label: `loading` ("İlçe listesi yükleniyor…"), `failed`, `chooseParentFirst` ("Önce il seçin"), `search`, `empty`                                                 |
| `retryLabel`                             | `string`                                 | "Yeniden dene"                                                                                                                                                                                                            |
| `disabled`, `mobile`                     |                                          | `mobile` forces the sheet (true) or dropdown (false) of the pickers                                                                                                                                                       |

`AddressPickerProps` is the prop type, `AddressOption` one il, ilçe or
mahalle, `AddressLoader` the function type. Changing a parent empties its
children (il → ilçe and mahalle, ilçe → mahalle); typed parts stay. An ilçe
or mahalle picker is disabled ("Önce il seçin") until its parent is chosen.

Loaders: one runs when the parent is chosen (also for a `value` that starts
with an il) and once per parent, a loaded list is kept. While it runs the field
says "İlçe listesi yükleniyor…" and the list shows a spinner; when it rejects
the picker is disabled and a danger row says "İlçe listesi yüklenemedi." with
"Yeniden dene", which calls the loader again. A parent changed meanwhile drops
the late answer. Pass a loader that returns the list or throws; the kit
displays no error text from it. In an edit form the `value` already holds ids:
until their list arrives the trigger says "… listesi yükleniyor…" (or the
failure) instead of the placeholder, and a name seen in an earlier load of that
parent keeps showing. After "Yeniden dene" the focus moves to the picker.

Phones: one column; il, ilçe and mahalle open as bottom sheets with search,
inputs are 16px and 40px tall, the retry button is 36px. The layout follows the
width of the picker (a container query), not of the screen, so a dialog on a
wide screen stays narrow: one column below 36rem, from there il, ilçe and
mahalle share a row with sokak below them and bina no, daire and posta kodu as
three columns, from 42rem sokak and the three small fields form one row.
Rules: keep the ids stable (the value stores them, not
names); the posta kodu keeps digits only, five at most; do not validate inside
the kit, compute `errors` from the value; sokak, bina no and daire switch
browser autofill off on purpose (it would put a whole address line in one).

## `common/plate-input` — `PlateInput`, `plateMessages`

A Turkish vehicle plate. The value is compact upper case (`"34ABC123"`), the
text grouped (`"34 ABC 123"`); lower case and i/ı become plate letters, and
characters that do not fit the shape (letters before the il kodu, Ç Ğ Ö Ş Ü Q
W X, too many digits) are dropped. A "TR" band stands before the text and the
il of a valid kodu after it (`showProvince={false}` hides it). Same props as
`TcknInput` otherwise (`validateOn`, `onValidityChange` with `PlateProblem`,
`name`).

```tsx
<Field label="Plaka" htmlFor="plaka" error={problem ? plateMessages[problem] : undefined}>
  <PlateInput id="plaka" value={plate} onValueChange={setPlate} onValidityChange={setProblem} />
</Field>;
```

Phones: `autoCapitalize="characters"`, no autocorrect. Rules: diplomatic,
foreign and temporary plates do not pass; take those in a plain `Input`.

## `common/vkn-input` — `VknInput`, `vknMessages`, `taxIdLengthMessage`

A vergi kimlik numarası as its 10 digits, the check digit verified when the
field is left. `allowTckn` makes it a "VKN / TCKN" field that also takes a
sole trader's 11-digit TC kimlik no and shows "VKN" or "TCKN" after a whole
number (`vknLabel`, `tcknLabel`). Problems are `VknProblem`.

```tsx
<Field
  label="VKN / TCKN"
  htmlFor="vergi"
  error={problem === "length" ? taxIdLengthMessage : problem ? vknMessages[problem] : undefined}
>
  <VknInput id="vergi" allowTckn value={taxId} onValueChange={setTaxId} onValidityChange={setProblem} />
</Field>;
```

Rules: with `allowTckn`, show `taxIdLengthMessage` for `"length"` (it names
both lengths); a valid check digit does not prove the taxpayer exists.

## `common/parcel-input` — `ParcelInput`, `parcelMessages`

Ada and parsel in one bordered control, each with its own label. Digits only;
"/", space or "-" in ada moves to parsel, Backspace in an empty parsel goes
back; a pasted "1234/5" or "1234 ada 5 parsel" fills both. When focus leaves,
leading zeros go and the number at fault gets `aria-invalid`
(`onValidityChange` with `ParcelProblem`); an empty control is not flagged.

| Prop                       | Notes                                                                      |
| -------------------------- | -------------------------------------------------------------------------- |
| `value` / `defaultValue`   | `ParcelValue` (`{ ada, parsel }` digit strings)                            |
| `id`                       | goes to the ada input (a `Field`'s `htmlFor`); parsel gets `<id>-parsel`   |
| `name`                     | posts `<name>.ada` and `<name>.parsel`                                     |
| `adaLabel` / `parselLabel` | "Ada" / "Parsel"                                                           |
| `invalid`                  | marks both inputs invalid (a server error); a `Field` with `error` does so |

```tsx
<Field label="Ada / parsel" htmlFor="parsel" error={problem ? parcelMessages[problem] : undefined}>
  <ParcelInput id="parsel" value={parcel} onValueChange={setParcel} onValidityChange={setProblem} />
</Field>;
```

Rules: put an `AddressPicker` (il, ilçe, mahalle) beside it for the place;
ada 0 is valid, parsel 0 is not.

## `lib/phone` — `parsePhone`, `formatPhone`, `phoneProblem`, `isValidPhone`, `isMobilePhone`, `phoneE164`, `maskPhone`, `phoneMask`, `anyPhoneMask`, `PhoneProblem`, `PhoneScope`

The rules of a Turkish phone number, without a field. Each function but
`isMobilePhone` takes a `PhoneScope` at its end, `"personal"` by default; with
`"any"` it knows the numbers of companies and of other countries too.

| Export                   | Result                                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parsePhone(text)`       | the national digits, at most 10 ("+90 (532) 123-45-67" → `"5321234567"`); `""` for nothing or another country                                                    |
| `formatPhone(text)`      | `"0532 123 45 67"`; a partial number gets as many groups as it has digits ("5321" → `"0532 1"`)                                                                  |
| `phoneProblem(text)`     | `PhoneProblem \| null`: `"length"` (not 10 digits) or `"prefix"` (first digit not 2–5)                                                                           |
| `isValidPhone(text)`     | `phoneProblem(text) === null`                                                                                                                                    |
| `isMobilePhone(text)`    | valid and starting with 5                                                                                                                                        |
| `phoneE164(text)`        | `"+905321234567"`, or null when not valid                                                                                                                        |
| `maskPhone(text, mask?)` | KVKK display: `"0532 *** ** 67"` (a partial number keeps only its first three digits)                                                                            |
| `phoneMask`              | the `InputMask` of a phone field (value: national digits); its `blank` keeps a lone "0" or "+", "+9", "+90" shown; `anyPhoneMask`: the same with the scope `any` |

```ts
phoneE164("0532 123 45 67"); // "+905321234567"
maskPhone("5321234567"); // "0532 *** ** 67"
formatPhone("+904441234", "any"); // "444 1 234"
formatPhone("+4915112345678", "any"); // "+49 151 123 456 78"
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

## `lib/address` — `AddressValue`, `AddressPart`, `AddressNames`, `emptyAddress`, `changeAddress`, `formatAddress`, `normalizePostaKodu`, `createOptionLoader`, `OptionLoader`, `OptionLoaderState`

The address behind `AddressPicker`, without a field.

- `AddressValue`: `{ il, ilce, mahalle, sokak, binaNo, daire, postaKodu }`; the
  first three are ids (`string | null`), the rest typed text (`""` when empty).
  `AddressPart` is one of those keys; `AddressNames` is `{ il?, ilce?, mahalle? }`
  with the names of the chosen ids. `emptyAddress` is an address with nothing in it.
- `formatAddress(value, names)`: one line of Turkish.
  `formatAddress({ il: "16", ilce: "1612", mahalle: "161201", sokak: "12", binaNo: "4", daire: "3", postaKodu: "" }, { il: "Bursa", ilce: "Nilüfer", mahalle: "Atatürk" })`
  is "Atatürk Mah. 12. Sok. No: 4 D: 3, Nilüfer/Bursa"; a posta kodu goes before the
  ilçe ("…, 16110 Nilüfer/Bursa"). "Mah." is added unless the name already ends
  with Mah., Mahallesi or Mh.; a street's ending is shortened ("Sokak", "Sk.",
  "Sokağı" → "Sok."; "Caddesi", "Cd" → "Cad."; "Bulvarı" → "Bul."); a street that is
  only a number is a numbered sokak ("12" → "12. Sok."); "No:" and "D:" typed
  by the user are not written twice. Empty or unnamed parts are left out (the
  ids themselves are never written); an empty address gives `""`.
- `changeAddress(value, part, input)`: the value after one part changed, as the
  picker does it: a new il empties ilçe and mahalle, a new ilçe empties mahalle,
  the same choice again changes nothing, the posta kodu is normalised.
- `normalizePostaKodu(text)`: digits only, at most five ("16 110" → "16110").
- `createOptionLoader(load, onChange)`: the loading behind the ilçe and mahalle
  pickers, for lists of your own. `OptionLoader`: `show(parent)` publishes an
  `OptionLoaderState` (`{ parent, status: idle | loading | ready | error,
  options }`) through `onChange`, first "loading" then the outcome; a list that
  was loaded is kept per parent and published at once the next time; only the
  last `show` is answered; `retry()` loads the failed parent again; `peek(parent)`
  reads a kept list; `dispose()` drops what is pending.

## `lib/plate` — `parsePlate`, `formatPlate`, `plateParts`, `plateProblem`, `isValidPlate`, `plateProvince`, `plateProvinces`, `plateMask`, `PlateProblem`

| Export                | Result                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------- |
| `parsePlate(text)`    | compact upper case value, only what fits the shape, at most 8 characters                  |
| `formatPlate(value)`  | `"34 ABC 123"`; an unfinished value never ends in a space                                 |
| `plateParts(value)`   | `{ province, letters, digits }`                                                           |
| `plateProblem(text)`  | `PlateProblem \| null`: `"province"` (kodu not 01–81), `"incomplete"` (wrong digit count) |
| `plateProvince(text)` | the il of the kodu (`"İstanbul"`), or `undefined`; `plateProvinces[34]` is the table      |
| `plateMask`           | the `InputMask` of a plate field                                                          |

Shapes: one letter + 4–5 digits, two + 3–4, three + 2–3.

## `lib/vkn` — `parseVkn`, `vknProblem`, `isValidVkn`, `taxIdKind`, `vknMask`, `VknProblem`, `TaxIdKind`

| Export                             | Result                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------- |
| `parseVkn(text, max?)`             | the digits, at most 10 (11 to take a TCKN)                                              |
| `vknProblem(text, { allowTckn? })` | `VknProblem \| null`: `"length"`, `"checksum"`, `"leadingZero"` (an 11-digit TCKN only) |
| `isValidVkn(text, options?)`       | `vknProblem(...) === null`                                                              |
| `taxIdKind(text)`                  | `"vkn"` (10 digits), `"tckn"` (11), else `null`; validity is not checked                |
| `vknMask(max?)`                    | the `InputMask` of a VKN field                                                          |

The check digit is the Gelir İdaresi algorithm; `"1234567890"` is valid.

## `lib/parcel` — `ParcelValue`, `ParcelProblem`, `emptyParcel`, `parcelDigits`, `parseParcelNumber`, `normalizeParcelNumber`, `parseParcel`, `parcelProblem`, `formatParcel`

| Export                                        | Result                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `parseParcel(text)`                           | `ParcelValue` from "1234/5", "1234 ada 5 parsel", "Ada: 1234 Parsel: 5"; `null` otherwise |
| `parcelProblem(value)`                        | `ParcelProblem \| null`: `"ada"`, `"parsel"` (missing), `"parselZero"`                    |
| `formatParcel(value, { short? })`             | `"1234 ada 5 parsel"`, short `"1234/5"`                                                   |
| `parseParcelNumber` / `normalizeParcelNumber` | digits (at most `parcelDigits`, 6) / without leading zeros                                |
| `emptyParcel`                                 | `{ ada: "", parsel: "" }`                                                                 |

## `lib/org` — `OrgUnit`, `OrgPerson`, `AssigneeRef`, `OrgEntry`, `flattenOrg`, `findOrgEntry`, `orgPeople`, `assigneeKey`, `parseAssigneeKey`

The organisation tree behind `AssigneePicker`: units with `people` and
sub-`units`. `flattenOrg(units, { select })` lists entries in reading order
(a unit, its people, its sub-units) with their unit `path`;
`findOrgEntry(units, ref)` looks a pick up; `orgPeople(unit)` is everyone
under a unit; `assigneeKey` / `parseAssigneeKey` turn a reference into
`"person:42"` and back.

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
