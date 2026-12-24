# Money and calculator

## `common/currency-input` — `CurrencyInput`, `CurrencyInputLabels`

A field for an amount of money. Its value is `number | null`; the text is
grouped while typing (the caret stays put) and the currency stands beside it.

```tsx
<Field label="Toplam tutar" htmlFor="total">
  <CurrencyInput id="total" value={total} onValueChange={setTotal} calculator min={0} />
</Field>
<CurrencyInput value={fee} onValueChange={setFee} currency="USD" locale="en-US" />
<CurrencyInput value={lira} onValueChange={setLira} symbol="TL" symbolPosition="end" />
```

| Prop                                                   | Notes                                                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `value`, `onValueChange`                               | `number \| null`, controlled                                                                                       |
| `currency`, `locale`                                   | default `TRY`, `tr-TR`; give symbol, its side, separators and fraction digits                                      |
| `currencyDisplay`, `symbol`, `symbolPosition`          | `symbol \| code \| none`; `symbol` replaces it ("TL")                                                              |
| `decimalSeparator`, `groupSeparator`, `fractionDigits` | override the locale; `groupSeparator=""` writes no grouping; the two separators are never left equal               |
| `align`                                                | `"end"` (right, default) or `"start"`                                                                              |
| `liveFormat`                                           | default `true`; `false` groups only when the field is left                                                         |
| `padFraction`                                          | default `true`: "5" becomes "5,00" when left                                                                       |
| `allowNegative`, `min`, `max`                          | min/max apply when the field is left and block the calculator's confirm; phones get a ± button                     |
| `calculator`                                           | calculator button at the end; also Alt+↓ or `=` in the field                                                       |
| `history`, `onHistoryChange`                           | the calculator's history, to share or persist it; otherwise each field keeps its own while mounted                 |
| `mobile`                                               | force the bottom sheet (`true`) or the dropdown (`false`)                                                          |
| `name`                                                 | a form posts the plain number (`1250.5`) through a hidden input                                                    |
| `labels`                                               | `CurrencyInputLabels`: `negate`, `negativeAmount`, `belowMin(amount)`, `aboveMax(amount)` and calculator texts     |
| others                                                 | go to the input (`id`, `placeholder`, `aria-*`, `ref`); `className` styles the control, `inputClassName` the input |

Typing rules: a typed "." or "," is always the decimal separator (group
separators are only generated, and phone keypads differ); extra fraction
digits are dropped; Backspace on a group separator deletes the digit before
it; a digit that does not fit is refused (15 digits, so amounts stay exact as
numbers). Pasted, dropped or dictated amounts are read with their own
separators ("₺1.250,50", "1,250.50 USD"); sums are not taken. When the field
is left it agrees with `value`, also if the application refused an edit.

Rules: one currency per field (convert in the app); do not pass `onChange`
(use `onValueChange`); show read-only money with `formatMoney`.

## `common/calculator` — `Calculator`, `CalculatorLabels`

The panel behind `CurrencyInput calculator`, usable alone in a card, popover
or sheet. It has no text field, so a phone keyboard never covers its keys.

```tsx
<Calculator className="w-full max-w-xs" defaultValue={amount} onConfirm={setAmount} onCancel={close} />;
```

| Prop                                 | Notes                                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `onConfirm`                          | the result rounded to `fractionDigits` (default 2); required                                  |
| `defaultValue`                       | shown at the start; an operator continues from it, a digit replaces it. Remount to reload     |
| `onCancel`                           | adds "Vazgeç"; Escape calls it                                                                |
| `confirmShortcut`                    | default `"mod+enter"`: works out and confirms at once                                         |
| `validate`                           | `(value) => message \| undefined`; a message blocks confirm                                   |
| `formatValue`                        | how the amount to be confirmed reads                                                          |
| `decimalSeparator`, `groupSeparator` | default "," and "."                                                                           |
| `history`, `onHistoryChange`         | newest first, 20 entries; kept inside when left out; choosing one brings its result back      |
| `historyPlacement`                   | desktop: `"top"` (default) or `"side"`, a column beside the keys (give the panel about 30rem) |
| `mobile`, `labels`                   | force the presentation; Turkish texts (`CalculatorLabels`)                                    |

Keyboard: digits, "," or ".", `+ - * / x % ( )`, `=` works out, Enter works
out and on a result confirms, `n` or F9 changes the sign, Backspace deletes,
Delete or `c` clears; an amount can be pasted. The panel is a tab stop; keypad keys are not. Phones: 48px keys, and the history
opens over the keys from a button.

## `common/debt-list` — `DebtList`, type `DebtListLabels`

A citizen's debts and instalments to pick and pay together, grouped by
`category`: each row has a check box (the whole row is the hit area), the
due date, "N gün gecikti" / "Son gün bugün", and the late fee; paid rows
are muted and cannot be picked. "Tümünü seç", "Gecikenleri seç (n)" and
"Seçimi temizle" sit above. The summary shows the picked count, total,
principal and late fee with `actions(totals)`; on phones it sticks to the
bottom (`sticky`, above `--shell-bottom`).

| Prop                      | Notes                                                                                              |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `items`                   | `DebtItem[]` from `lib/debt`: `{ id, title, category?, reference?, amount, penalty?, due, paid? }` |
| `value` / `onValueChange` | picked ids (kept in the items' order)                                                              |
| `sequential`              | each category oldest first: picking selects earlier ones, unpicking later ones                     |
| `now`                     | today for lateness; the current time by default                                                    |
| `currency`                | ISO code for `formatMoney`, `"TRY"` by default                                                     |
| `actions`                 | `(totals: DebtTotals) => ReactNode`, the pay button                                                |

```tsx
<DebtList
  items={debts}
  value={picked}
  onValueChange={setPicked}
  sequential
  actions={(t) => <Button disabled={!t.count}>Öde</Button>}
/>;
```

Rules: the late fee is the application's (or `lateFee` with the rate in
force); the kit does not know the rate. Phones: the late fee moves under
the title.

## `lib/debt` — `DebtItem`, `DebtTotals`, `debtTotals`, `debtGroups`, `toggleDebt`, `overdueDebts`, `lateFee`

| Export                                            | Result                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| `debtTotals(items, selected)`                     | `{ count, amount, penalty, total }`, summed in kuruş; paid items skipped      |
| `debtGroups(items)`                               | `[category, items][]` in order of first appearance                            |
| `toggleDebt(items, selected, id, { sequential })` | the next selection                                                            |
| `overdueDebts(items, now?)`                       | unpaid items past their due date                                              |
| `lateFee(amount, due, monthlyRate, now?)`         | 6183 md. 51 style: the rate per whole month, a thirtieth per extra day; kuruş |

## `lib/calculator` — `evaluate`, `pressKey`, `calculatorState`, `completeExpression`, `hasOperation`, `formatExpression`, `CalculatorState`, `CalculatorKey`, `Evaluation`, `CalculationEntry`, `resultDecimals`

The arithmetic without the panel, in exact fixed point (12 decimals), × and ÷
before + and −. `1000+20%` is 1200, `1000-10%` is 900, `1000*20%` is 200.

| Export                                  | Use                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| `evaluate(expression)`                  | `Evaluation \| null`: `{ value, text }` or `{ error: "division" \| "range" }` |
| `pressKey(state, key)`                  | next `CalculatorState` (`expression`, `settled`) for a `CalculatorKey`        |
| `calculatorState(value)`                | the display holding a value                                                   |
| `completeExpression`, `hasOperation`    | drop a dangling operator and close parentheses; is there anything to work out |
| `formatExpression(expression, format?)` | "1.250,5 × 1,2"                                                               |
| `CalculationEntry`                      | `{ expression, result }`, one line of history                                 |

## `lib/number-words` — `numberInWords`, `amountInWords`, type `AmountWords`

Numbers in Turkish words, as official papers ask for them beside the digits.

| Export                                    | Use                                                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `amountInWords(value, options?)`          | `650.35` → "altıyüzelliTL,otuzbeşkr.": one word, the rule of the Turkish Language Association for money on commercial papers |
| `amountInWords(value, { joined: false })` | running text: "altı yüz elli lira otuz beş kuruş"; `unit` and `subunit` name another currency ("avro", "sent")               |
| `numberInWords(value, options?)`          | `15` → "on beş"; `number` or `bigint`, `joined: true` for one word                                                           |

```tsx
<p>Yalnız {amountInWords(receipt.total)}</p>; // capitals: .toLocaleUpperCase("tr")
```

Rounded to hundredths like the amount beside it; a part that is zero is left
out. What is no amount (`NaN`) or has no exact hundredths (from 10 trillion)
throws a `RangeError`: a wrong sum in words is worse than none.

## `lib/money` — `formatMoney`, `formatAmount`, `parseAmount`, `maskAmount`, `roundAmount`, `groupDigits`, `currencyInfo`, `amountFormat`, `AmountFormat`, `AmountEdit`, `CurrencyInfo`

| Export                                    | Use                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `formatMoney(value, currency?, locale?)`  | display: "₺1.250,50"                                                                  |
| `currencyInfo(currency?, locale?)`        | `CurrencyInfo`: symbol, side, separators, fraction digits                             |
| `amountFormat(base, overrides?)`          | an `AmountFormat` with overrides, separators kept different                           |
| `formatAmount(value, format, options?)`   | without the symbol: "1.250,50"; `padFraction: false` drops trailing zeros             |
| `parseAmount(text, format)`               | loose reading of pasted text                                                          |
| `maskAmount(text, caret, options, edit?)` | the as-you-type mask (`AmountEdit` describes the keystroke): `{ text, caret, value }` |
| `roundAmount(value, digits)`              | half away from zero without binary noise                                              |
| `groupDigits(integer, separator)`         | thousands grouping                                                                    |
