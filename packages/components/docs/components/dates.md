# Dates

## `common/calendar` — `Calendar`, type `CalendarProps`

A Turkish month calendar, weeks from Monday. `mode="single"` (default,
`value: Date | null`, `onValueChange(day)`) or `mode="range"`
(`value: DateRange`, `onValueChange(range)`; the first pick sets `from`
with `to: null`, the second sets `to`, ordered; a preview follows the
pointer; `maxDays` limits the length).

| Prop                       | Notes                                                                  |
| -------------------------- | ---------------------------------------------------------------------- |
| `month`, `onMonthChange`   | first shown month (controlled); defaults to the selection or today     |
| `numberOfMonths`           | 1 or 2 (side by side from `sm`)                                        |
| `min`, `max`, `isDisabled` | unpickable days (struck through); `min`/`max` also bound the year list |
| `autoFocus`                | focus the selected or current day on mount                             |

The caption is two buttons: the month opens a month grid (arrows change
the year), the year a scrolling year list centred on the shown year. A year
leads to the month grid, a month to the days: a birth date is three taps.
The year list spans `min`–`max`, or 100 years back and 30 ahead (always
including the shown year). On touch screens a sideways swipe over the days
changes the month (the arrow buttons do too); the new month slides in.

Keyboard: arrows (day/week), Home/End (week ends), Page Up/Down (month,
Shift: year), Enter/Space to pick; one tab stop for the days. In the month
and year grids arrows move, Home/End jump to the ends, Page Up/Down by three
rows. Day buttons are named "26 Kasım 2026 Perşembe, bugün" and use
`aria-pressed`.

## `common/date-picker` — `DatePicker`, `DateRangePicker`

Field buttons that open a `Calendar` (dropdown on desktop, bottom sheet on
phones; `mobile` forces either).

```tsx
<DatePicker id="due" value={due} onValueChange={setDue} clearable min={today()} />
<DatePicker id="birth" value={birth} onValueChange={setBirth} editable max={today()} />
<DateRangePicker id="period" value={period} onValueChange={setPeriod} maxDays={31} max={today()} />
```

- Shared: `placeholder`, `min`, `max`, `isDisabled`, `clearable`,
  `clearLabel`, `disabled`, `id`, `aria-label`, `aria-invalid`, `className`.
- `DatePicker`: `value: Date | null`; `showToday` ("Bugün" button, default
  on); `format` (default `formatDay`: "26 Kas 2026"). Picking closes it.
- `DatePicker` `editable`: the field is a text input (`id` and
  `aria-label` go on it; placeholder "GG.AA.YYYY"; numeric keyboard on
  phones). Typing adds the dots (`maskDayInput`); a complete, allowed day
  applies at once, otherwise on Enter or blur ("5.3.87" → 05.03.1987). An
  impossible or unpickable day marks the field invalid with a message under
  it (`invalidLabel`, `unavailableLabel`) and keeps the value; edits in the
  middle of the text are read on Enter or blur; a pasted "2026-11-26" is
  read as it is; Escape restores the text; an empty field sets `null`.
  Closing the calendar puts the focus back in the input (desktop). The calendar opens
  from the icon button (`calendarLabel`, "Takvimden seç") or Alt+↓. Use it
  where people know the date (birth, document dates); keep the button field
  where they browse for one.
- `DateRangePicker`: `value: DateRange` (`{ from, to }`, nulls when empty);
  `presets` (default `defaultRangePresets`: Bugün, Dün, Son 7/30/90 gün, Bu
  ay, Geçen ay, Bu yıl; `[]` hides them; a column on desktop, chips on
  phones); `maxDays`. Two months on desktop, one on phones. The range is
  applied when its end is picked or a preset is chosen; closing earlier
  discards the half-picked range. The field writes "3 – 9 Kas 2026".

## `lib/date`

Day helpers (a day is a local-midnight `Date`; weeks start Monday):
`startOfDay`, `today`, `addDays`, `addMonths` (clamps the day),
`startOfMonth`, `endOfMonth`, `startOfWeek`, `isSameDay`, `isSameMonth`,
`compareDays`, `isBetween`, `clampDay`, `daysInRange`, `monthGrid` (6×7).
Formatting (tr-TR): `formatDay` ("26 Kas 2026"), `formatDayLong`,
`formatMonthYear`, `formatMonth`, `weekdayNames`, `formatRange` ("28 Eki –
3 Kas 2026"), `formatDayNumeric` ("05.03.1987"). `parseDay` reads
"26.11.2026", "26/11/26", "2026-11-26" (null for impossible dates; a
two-digit year up to 20 years ahead is this century, else the previous:
"87" → 1987). `maskDayInput` shapes typed text as "GG.AA.YYYY"
("15031987" → "15.03.1987", "5.3." → "05.03."). Types `DateRange`, `DateRangePreset`;
`defaultRangePresets`.
