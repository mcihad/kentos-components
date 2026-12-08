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

## `common/time-picker` — `TimePicker`

A time of day ("09:30", 24-hour) as a field that opens a list of times by
`step`. The value is a plain `"HH:mm"` string or `null`; use it for hours of
an appointment or shift, `DateTimePicker` when a day goes with it.

```tsx
<TimePicker id="start" value={start} onValueChange={setStart} />
<TimePicker value={start} onValueChange={setStart} min="08:00" max="17:30" step={30} />
<TimePicker value={start} onValueChange={setStart} editable clearable />
```

| Prop                          | Notes                                                                               |
| ----------------------------- | ----------------------------------------------------------------------------------- |
| `value`, `onValueChange`      | `string \| null` ("HH:mm"); controlled, or leave `value` out and use `defaultValue` |
| `min`, `max`                  | earliest and latest time, "HH:mm"                                                   |
| `step`                        | minutes between the listed times, default 15 (see `timeOptions`)                    |
| `editable`                    | text input "SS:DD" instead of the field button; the list opens from the clock icon  |
| `clearable`, `clearLabel`     | × that sets `null`; "Saati temizle"                                                 |
| `placeholder`                 | "Saat seçin" ("SS:DD" when `editable`)                                              |
| `sheetTitle`                  | title of the phone sheet and name of the list; "Saat seçin"                         |
| `clockLabel`                  | name of the clock button of an editable field; "Saat listesini aç"                  |
| `invalidLabel`                | message under an editable field holding no time; "Geçerli bir saat yazın (SS:DD)."  |
| `unavailableLabel`            | message for a time outside min/max; derived from them ("08:00 – 17:30 arasında …")  |
| `emptyLabel`                  | shown when min/max leave no time to list; "Seçilebilir saat yok."                   |
| `hoursLabel`, `minutesLabel`  | names of the phone columns; "Saat", "Dakika"                                        |
| `confirmLabel`, `cancelLabel` | phone sheet buttons; "Tamam", "Vazgeç"                                              |
| `disabled`, `id`, `mobile`    | `id` and `aria-label` go on the field button (on the input when `editable`)         |

- Desktop: a dropdown the width of the field with a scrolling list; it opens
  on the chosen time (or the one nearest now) with the focus on it. Arrows,
  Page Up/Down, Home/End move; Enter or a click picks and closes; Escape
  closes. The times follow the clock (multiples of `step`); a time that was
  typed or set off the step is listed too.
- `editable`: the colon is added while typing (`maskTimeInput`: "930" →
  "09:30", "93" → "09:3"); a complete, allowed time applies at once,
  otherwise on Enter or blur ("9" → 09:00, "9.5" → 09:05). Any minute may be
  typed, not only listed ones. An unreadable or unpickable time marks the
  field invalid with a message under it and keeps the value; Escape restores
  the text; an empty field sets `null`; Alt+↓ opens the list.
- Phones (below `md`; `mobile` forces either): a bottom sheet kept above the
  keyboard, with an hour column and a minute column of 48px rows and
  "Vazgeç" / "Tamam" at the bottom. The columns edit a draft that starts on
  the chosen time (or the one nearest now); only "Tamam" applies it, closing
  any other way discards it. Choosing an hour keeps the minute when that hour
  has it, else the nearest one. Arrow keys move inside a column.
- Rules: the value is text, not a `Date` (use `DateTimePicker`); no seconds;
  keep `min`/`max` on one day (no overnight ranges).

## `common/date-time-picker` — `DateTimePicker`

A moment (`Date | null`) edited as a `DatePicker` and a `TimePicker` on one
row that fits 360px (the date takes the remaining width, the time a fixed
7–8rem). Use it for appointments, deadlines and logs; a bare day is
`DatePicker`.

```tsx
<DateTimePicker id="when" value={appointment} onValueChange={setAppointment} />
<DateTimePicker value={due} onValueChange={setDue} min={new Date()} step={30} editable clearable />
```

| Prop                                 | Notes                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `value`, `onValueChange`             | `Date \| null`; controlled, or leave `value` out and use `defaultValue`                        |
| `min`, `max`                         | `Date`s; the days outside them are not pickable, their clock time limits that day's times only |
| `isDisabled`                         | days that cannot be picked besides those outside min/max                                       |
| `step`                               | minutes between the listed times, default 15                                                   |
| `defaultTime`                        | time a day gets when picked while empty; "09:00"                                               |
| `editable`                           | both fields become text inputs ("GG.AA.YYYY", "SS:DD")                                         |
| `clearable`                          | × on the date field; empties the whole value                                                   |
| `datePlaceholder`, `timePlaceholder` | field texts; "Tarih seçin", "Saat seçin"                                                       |
| `dateLabel`, `timeLabel`             | accessible names; "Tarih", "Saat"                                                              |
| `disabled`, `id`, `mobile`           | `id` goes on the date field, `${id}-time` on the time field; `aria-label` names the group      |

- Changing the day keeps the clock time, and changing the time keeps the
  day; a time the new day does not allow (before `min`, after `max`) moves to
  the nearest allowed one (`applyDay`, `applyTime`).
- Picking a time first uses today (or the nearest allowed day); picking a day
  first uses `defaultTime`. Emptying the date (or the ×) sets `null`; a
  cleared editable time keeps the day and goes back to `defaultTime`.
- The result has zero seconds. Each field opens its own dropdown or sheet.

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

## `lib/time`

Time of day as whole minutes since midnight (0–1439), framework-free.

- `minutesPerDay`: 1440.
- `parseTime(text)`: reads "9" (09:00), "930", "0930", "09:30", "9.30",
  "9,30", "9 30" and "09:30:15" (seconds dropped); null for anything else
  ("24:00", "12:60").
- `formatTime(minutes)`: "09:30", clamped to the day.
- `maskTimeInput(text)`: shapes typed text as "SS:DD" ("930" → "09:30", "9."
  → "09:", "93" → "09:3").
- `timeOptions({ min, max, step, include })`: the multiples of `step`
  (default 15) from `min` to `max`, both inclusive, following the clock (min
  08:10, step 30 starts at 08:30); `include` adds one off-step time that lies
  in range.
- `clampTime(minutes, min, max)`, `roundTime(minutes, step, mode)` (mode
  "nearest", "floor" or "ceil"), `nearestTime(options, minutes)`.
- With dates: `timeOfDay(date)`, `withTime(day, minutes)` (seconds zero),
  `timeBounds(day, min, max)` (a Date bound limits the times only on its own
  day), `applyDay(current, day, { min, max, fallback })` and
  `applyTime(current, minutes, { min, max })`: the moment after picking a day
  or a time, as `DateTimePicker` does.
