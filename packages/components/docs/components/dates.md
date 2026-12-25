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
  The placeholder titles the phone sheet too; where it says what an empty
  field means ("Süresiz"), `sheetTitle` names the sheet ("Son günü seçin").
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
- A form around it has nothing to do for a text that is no day: it is not sent
  while one stands there. A screen without a `<form>` reads `onValidityChange`.
  See [typed days and times in a form](#typed-days-and-times-in-a-form).
- `DateRangePicker`: `value: DateRange` (`{ from, to }`, nulls when empty);
  `presets` (default `defaultRangePresets`: Bugün, Dün, Son 7/30/90 gün, Bu
  ay, Geçen ay, Bu yıl; `[]` hides them; a column on desktop, chips on
  phones); `maxDays`. Two months on desktop, one on phones. The range is
  applied when its end is picked or a preset is chosen; closing earlier
  discards the half-picked range. The field writes "3 – 9 Kas 2026".

## `common/month-picker` — `MonthPicker`, `YearPicker`

A month or a year: the period of an accrual, a budget, a report. Fields like
`DatePicker` (dropdown on desktop, bottom sheet on phones), no day asked.

```tsx
<MonthPicker value={month} onValueChange={setMonth} max={today()} clearable />
<YearPicker value={2026} onValueChange={setYear} min={2010} />
```

| Prop                                 | Notes                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `value`, `onValueChange`             | `MonthPicker`: a `Date` (called with the first day of the month); `YearPicker`: a number |
| `min`, `max`                         | any day of the first and last month; numbers for a year                                  |
| `isDisabled`                         | `MonthPicker`: closed months besides those                                               |
| `thisMonthLabel`, `thisYearLabel`    | the shortcut under the grid ("Bu ay", "Bu yıl")                                          |
| `clearable`, `placeholder`, `mobile` | as in `DatePicker`; the placeholder also titles the sheet                                |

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
| `onValidityChange`            | why the text of an editable field is no time, for a screen without a `<form>`       |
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
  closes, and so do Tab, which goes on after the field, and Shift+Tab, which
  goes back to it. The times follow the clock (multiples of `step`); a time that
  was typed or set off the step is listed too.
- `editable`: the colon is added while typing (`maskTimeInput`: "930" →
  "09:30", "93" → "09:3"); a complete, allowed time applies at once,
  otherwise on Enter or blur ("9" → 09:00, while "09:3" is not finished). Any
  minute may be typed, not only listed ones. An unreadable or unpickable time
  marks the field invalid with a message under it and keeps the value; Escape
  restores the text; an empty field sets `null`; Alt+↓ opens the list.
- A form around it has nothing to do for a text that is no time: it is not sent
  while one stands there. See
  [typed days and times in a form](#typed-days-and-times-in-a-form).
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
| `onValidityChange`                   | why the text of one of the two is no value, for a screen without a `<form>`                    |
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
- A form around it has nothing to do for a text that is no day or no time: it is
  not sent while one stands there, and the focus goes to the half that is wrong.
  See [typed days and times in a form](#typed-days-and-times-in-a-form). A wrong
  day stays there when the time beside it changes.

## `common/schedule` — `ScheduleView`, types `ScheduleViewMode`, `ScheduleTone`, `ScheduleEvent`, `ScheduleUnavailable`, `ScheduleLabels`

Day and week views of appointments on an hour grid, for registry desks,
room and hall bookings. Overlapping events sit side by side, a red line marks
the time now on today, empty slots can be booked, and unavailable times (lunch,
a closed room) are hatched. The month view is `Calendar`. It has no data
fetching: pass the events of the shown range and react to the callbacks.

```tsx
const [view, setView] = useState<ScheduleViewMode>("week");
const [date, setDate] = useState(new Date());

<ScheduleView
  events={appointments}
  view={view}
  onViewChange={setView}
  date={date}
  onDateChange={setDate}
  startHour={8}
  endHour={18}
  slotMinutes={30}
  unavailable={[{ start: lunchStart, end: lunchEnd }]}
  onEventClick={(event) => openAppointment(event.id)}
  onSlotClick={(start, end) => book(start, end)}
  className="h-[70dvh]"
/>;
```

| Prop                                  | Notes                                                                                                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `events`                              | `ScheduleEvent[]`: `id`, `start`, `end` (`Date`s), `title`, optional `subtitle` and `tone`                                                                                      |
| `view`, `onViewChange`, `defaultView` | `"day"` or `"week"`; controlled, or uncontrolled from `defaultView` (default `"week"`)                                                                                          |
| `date`, `onDateChange`, `defaultDate` | any moment of the shown day or week; today by default; the callback gets a local-midnight day                                                                                   |
| `startHour`, `endHour`                | the hours the grid shows, default 8 and 18 (whole hours, 0–24); events outside are clipped, not dropped                                                                         |
| `slotMinutes`                         | length of a bookable slot, default 30; also the row height unit, and the shortest drawn event height                                                                            |
| `onEventClick`                        | makes events act on press; they are buttons either way                                                                                                                          |
| `onSlotClick`                         | `(start, end)`; makes the empty slots buttons. Without it the grid is read-only and has no slot buttons                                                                         |
| `unavailable`                         | `{ start, end }[]`: hatched; their slots are `aria-disabled` ("müsait değil") and never call `onSlotClick`                                                                      |
| `now`                                 | the time the now line shows; the clock by default. For previews and tests                                                                                                       |
| `eventLabel`                          | accessible name of an event, default "09:30–10:00, Nikah işlemi, Salon 2" (time, title, subtitle)                                                                               |
| `labels`                              | `Partial<ScheduleLabels>`: `today`, `previousDay`, `nextDay`, `previousWeek`, `nextWeek`, `view`, `day`, `week`, `days`, `slot(slot)`, `unavailableSlot(slot)`, `eventCount(n)` |
| `mobile`, `className`                 | `mobile` forces the phone (true) or desktop layout; native `div` props go to the root                                                                                           |

`ScheduleTone` is `"default"` (brand), `"neutral"`, `"info"`, `"success"`,
`"warning"` or `"danger"`: the colour of an event's bar and tint (status
tokens, so it works in dark mode). Do not use colour as the only signal: say
the state in the `subtitle` too.

Behaviour:

- The header shows the title ("7 – 13 Ara 2026" for a week, "8 Aralık 2026
  Salı" for a day), Bugün, previous and next (they move a week in the week
  view, a day in the day view) and a Gün / Hafta switch.
- **Phones (below `md`)**: the week view becomes the day view with a strip of
  the week's seven days above the grid (a dot marks the days that have events,
  and the day's name carries the count); pressing a day picks it. A swipe
  sideways on the grid moves one day, and pressing a day of the strip does the
  same without a gesture (M9); the previous and next buttons step a week (a day
  in the day view). The grid scrolls inside the component with the hour labels
  pinned, and opens on the time now (else the first event).
- Slots are at least 40px tall on phones and touch screens.
- Overlaps: events that touch in time (directly or through a third) form a
  group, and each takes the first free column of it; all events of a group are
  as wide as the group has columns (`layoutDay`).
- An event shorter than one and a half slots shows only its title; longer ones
  show the time span, the title and the subtitle, each on one line (the title
  takes two lines in a block of three slots or more that has no neighbour). The accessible name always
  carries all of it (`eventLabel`), and a strip day's name starts with its
  visible "Pzt 7".
- Keyboard: events are buttons in time order. The empty slots are one tab
  stop; ↑ ↓ move a slot, ← → a day, Home / End the first and last slot of the
  day, Page Up / Down a quarter of the day; Enter or Space books the slot.
- Slots that overlap an `unavailable` range are drawn hatched and are
  `aria-disabled`; the now line shows only on today and only inside the grid.

Rules: keep `events` and `unavailable` stable between renders (`useMemo` or
state), give it a height when the page needs one (`className="h-[70dvh]"`; the
default is `min(44rem, 80dvh)`) and fetch the events of `date`'s week when `onDateChange`
fires. An event that crosses midnight is drawn on both days. Everything is
local time.

The layout and the date maths are in `lib/schedule` and are tested without a
browser: see below.

## `common/deadline-chip` — `DeadlineChip`, `deadlineChipContent`, type `DeadlineLabels`

How long is left on a legal deadline, as a `Badge`: "9 iş günü kaldı"
(neutral), at most `soonWithin` (3) working days left and "Bugün son gün"
(warning), "3 gün gecikti" (danger). With `completedAt`: "Süresinde
tamamlandı" (success) or "2 gün geç tamamlandı" (danger). The full last day
is read by screen readers and shown on hover.

| Prop       | Notes                                                       |
| ---------- | ----------------------------------------------------------- |
| `due`      | the last day; work it out with `legalDeadline`              |
| `now`      | today; the current time by default (the chip does not tick) |
| `count`    | `"businessDays"` (default) or `"days"` for what is left     |
| `calendar` | a `WorkCalendar`; Turkish public holidays by default        |
| `showDate` | adds "· 10 Ara" after the text                              |
| `labels`   | `Partial<DeadlineLabels>`; counts are passed to functions   |

```tsx
const due = legalDeadline(received, 15, "businessDays"); // bilgi edinme
<DeadlineChip due={due} completedAt={answeredAt} />;
```

`deadlineChipContent(status, options)` gives the tone, icon and text for a
`DeadlineStatus` (a table cell or a custom chip). Rules: pass a fixed `now`
on the server or in tests, so the text does not depend on the clock.

## `common/picker-field` — `PickerField`, `pickerInputClass`, types `PickerFieldProps`, `PickerFieldAction`

The field shell `DatePicker`, `DateRangePicker` and `TimePicker` are built on:
a button showing the chosen value (or an input with an icon button), an
optional × that empties it, and what opens: a dropdown on desktop, a bottom
sheet on phones. Build a picker of your own (a period, a colour, a list of
units) on it so it looks and behaves like them. It keeps no value: the picker
owns `open` and the value and passes the `text`. The field button is
described by its value, so a `<label>` naming it does not hide the value from
screen readers; hand the `aria-describedby` and `aria-invalid` that a `Field`
gives on as `ariaDescribedby` and `ariaInvalid`. `KeyValueSelect`,
`ForeignSelect` and `EntitySelect` (choices.md) are built on it too.

```tsx
<PickerField
  slot="quarter-field"
  icon={CalendarRangeIcon}
  open={open}
  onOpenChange={setOpen}
  text={quarter}
  placeholder="Çeyrek seçin"
  sheetTitle="Çeyrek seçin"
  onClear={quarter ? () => setQuarter(null) : undefined}
  clearLabel="Çeyreği temizle"
  sheet={sheet}
  popoverProps={{ className: "w-(--radix-popover-trigger-width)" }}
>
  {/* autoFocus the chosen row on desktop: the dropdown does not take the focus */}
  <QuarterList
    autoFocus={!sheet}
    onPick={(q) => {
      setQuarter(q);
      setOpen(false);
    }}
  />
</PickerField>;
```

| Prop                           | Notes                                                                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slot`                         | `data-slot` of the root; the picker can find its own field with it (`closest("[data-slot=date-field]")`)                                                                     |
| `open`, `onOpenChange`         | controlled; the field button, the icon button and Radix's outside click all use them                                                                                         |
| `text`, `placeholder`          | the chosen value as text, `null` shows the placeholder; the button is named "`ariaLabel`: text"                                                                              |
| `icon`, `iconLabel`            | optional `LucideIcon` of the field; `iconLabel` names the icon button of an editable field                                                                                   |
| `leading`                      | drawn before the text in place of the icon: a colour, a flag                                                                                                                 |
| `trailing`                     | drawn after the text inside the field button: a code, a chevron                                                                                                              |
| `actions`                      | `PickerFieldAction[]` (`{ icon, label, onClick, disabled? }`, at most two): buttons joined to the field's end, after the ×, inside its border; hovering one hovers the field |
| `input`, `inputRef`, `invalid` | an editable field: your `<input className={pickerInputClass}>` (add `pr-11 md:pr-9` while the × shows), read by `useTypedValue` (below)                                      |
| `onClear`, `clearLabel`        | the × shows when `onClear` is given; it focuses the input or the field button afterwards                                                                                     |
| `sheet`                        | phone presentation (pass `useIsMobile(mobile)`); `sheetTitle` titles the sheet, `sheetProps` is `className` / `bodyClassName` / `showCancel` / `cancelLabel`                 |
| `children`                     | what opens; leave out and the field only calls `onOpenChange(true)`, for a dialog of your own (`EntitySelect`)                                                               |
| `leaveOnTab`                   | for a dropdown that is one stop of the Tab key, such as a list: Tab closes it and goes on after the field; without it the key goes round in the dropdown                     |
| `onLeave`                      | the dropdown has closed and the focus is outside of the field, which had no blur then: for `useTypedValue` (below)                                                           |
| `popoverProps`                 | `className` (width: `w-auto` by default) and `aria-label` of the dropdown                                                                                                    |
| `rootProps`, `className`       | native props and classes of the root `div`                                                                                                                                   |

Rules: the content you pass closes the picker itself (`onOpenChange(false)`)
after a pick; for a draft that needs confirming (the `TimePicker` sheet) keep
the draft in your content. The × has a 40px hit area on phones and touch
screens (36px visible; 28px from `md`). The dropdown does not take the focus
when it opens, so focus your own content (a list, a calendar) yourself as it
mounts, as in the snippet (the phone sheet takes the focus itself, so skip it
there). A dialog around the field takes that focus back at first; the
`PickerField` then gives it to the same element again.

## `common/picker-grid` — `PickerGrid`, type `PickerCell`

The grid of months or years inside `Calendar` and `MonthPicker`: buttons with
one tab stop, moved by the arrow keys, Home/End and Page Up/Down. Give it
`cells` (`{ id, label, name, selected, current, disabled }`), `start`,
`onPick(index)`, `label`, `slot` and the columns as `className`; `autoFocus`
focuses the cursor's cell on mount.

## `lib/typed-value` — `useTypedValue`, `finishTyped`, type `TypedProblem`

What `editable` means for the form around a `DatePicker`, a `TimePicker` or a
`DateTimePicker`, and the hook that does it, for a typed picker of your own.

### Typed days and times in a form

A text such as "2:5", "31.02.2026" or a time outside of `min` and `max` says no
value. The application keeps the value it has, the field turns red and says why,
and the form around it **is not sent**: a form cannot store something else than
what its fields show.

- **A `<form>` has nothing to do.** It is sent by a submit button or, from a key
  of the application, by `form.requestSubmit()`. Before `onSubmit` runs, the
  typed texts are read, also the one that still has the focus ("9" → 09:00), so
  it finds their values. While one of them says no value, `onSubmit` is not
  called and the focus goes there; a `FormLayout`, a `WindowDialogForm` and a
  `Wizard` open the section or the tab it stands in. A submit button with
  `formNoValidate` ("Taslak kaydet") sends the form as it is, with the last
  values.
- **A part of a plain `<form>` that is closed but still on the page** holds the form
  back too, and nothing says why: a field that does not show cannot take the focus.
  Keep the part open while `onValidityChange` tells of a problem, or take it off the
  page while it is closed. A form of the kit opens its sections and tabs by itself.
- **A screen that saves from an `onClick`** is not a form: it reads
  `onValidityChange(problem)` of the picker and does not save while there is one.
  `problem` is `"format"` (no day, no time), `"unavailable"` (one that cannot be
  chosen) or null, also when the picker goes. It is told as the text is read, so
  before the `onClick` of a button, but not before a key that saves: that needs a
  form.
- **A button in a form that stores its values but does not send it**, such as "Bu
  değerleri kaydet", asks `finishTyped(event.currentTarget.form)` first. It reads the
  typed texts as a submit does. While one of them says no value it is false, and the
  focus is there.
- **What follows the value**, such as a preview, hides by `onValidityChange` too.
  Let it keep its place (`invisible`): gone at once, it would move a button that is
  being pressed away from under the pointer. And a drawer that asks before it
  throws something away counts a problem as something entered: the value is still
  the old one.
- **A button that takes the changes back** ("Sıfırla") gives a typed picker a new
  `key`. Its value may be the same as before, and then only that says that its
  text has to go too.
- An application may keep its value, `(day) => day && setDay(day)`, or round it:
  the field shows the value of the application again once it is left empty, the
  value changes, or the form is sent.
- The message of a text comes a moment after the focus has left the field (0.3
  seconds): at once, it would push a button that is being pressed away.

```tsx
<form noValidate onSubmit={save}>
  <TimePicker value={time} onValueChange={setTime} editable min="08:00" max="17:30" />
  <Button type="submit">Kaydet</Button>
</form>;

// Without a form
<TimePicker
  value={time}
  onValueChange={setTime}
  editable
  onValidityChange={(problem) => setWrong(!!problem)}
/>;
```

### A typed picker of your own

`useTypedValue` holds the text of an `input` in a `PickerField` (above). Give it
`value`, `onValueChange`, `onValidityChange`, how a text is read and written
(`parse`, `format`), what may be chosen (`allowed`), the mask
(`shape(text, atEnd)`), the `length` of a complete text, and `locked` while the
field is disabled or not typed.

```tsx
const typed = useTypedValue({ value, onValueChange, parse, format, shape, length: 7 });

<PickerField
  input={<input {...typed.inputProps} className={pickerInputClass} aria-invalid={!!typed.problem || undefined} />}
  inputRef={typed.inputRef}
  invalid={!!typed.problem}
  // Not while the focus moves to what opens, and also when it goes on from there.
  rootProps={{ onBlur: open ? undefined : typed.onBlur }}
  onLeave={typed.leave}
  …
/>;
```

`typed.show(value)` belongs before the `onValueChange` of a choice that was not
typed (a list, the ×), and `typed.problem` says which message to write under the
field. A field of plain characters, such as a phone number, is a
[masked one](tr-fields.md) instead.

## `lib/schedule` — `layoutDay`, `daySlots`, `clipToGrid`, `weekDays`, `shiftDate`, `scheduleTitle`, `formatTimeSpan`, `eventLabel`, `nowMinutes`, `moveSlotFocus`, `swipeDirection`, `gridHours`, `gridMinutes`, `atGridMinute`, `overlapsAny`, `touchesDay`, types `TimeSpan`, `GridHours`, `GridSpan`, `PlacedItem`, `Slot`, `SlotPosition`

The framework-free parts of `ScheduleView` (a span is `{ start: Date; end: Date }`,
the grid's time is whole minutes from its top):

- `gridHours(startHour, endHour)` makes the hours legal (whole, 0–24, the end
  after the start; 8–18 otherwise); `gridMinutes(hours)` is the minutes the
  grid covers; `atGridMinute(day, hours, minutes)` is the `Date` that many
  minutes below the top of `day`'s grid.
- `clipToGrid(span, day, hours, minMinutes)` places a span in one day's grid
  as a `GridSpan` (`start`, `end`, `clippedStart`, `clippedEnd`), `null` when
  it does not touch the grid; `minMinutes` is the least height to give it.
- `layoutDay(items, day, hours, minMinutes)` lays one day of events out as
  `PlacedItem`s (`item`, the `GridSpan`, `column`, `columns`), in start order.
- `daySlots(day, hours, slotMinutes)` is the day's `Slot`s; `overlapsAny(span,
  ranges)` (touching ends do not overlap) and `touchesDay(span, day)` test
  spans.
- `weekDays(date)` is the seven days, Monday first; `shiftDate(date, view,
  direction)` moves a day or a week; `scheduleTitle(date, view)` is the header
  text.
- `formatTimeSpan(span)` is "09:30–10:00"; `eventLabel(event)` adds the title and
  subtitle, the default accessible name; `nowMinutes(now, day, hours)` is the
  now line's offset or `null`.
- `moveSlotFocus(at, key, size)` is where a key moves the slot focus
  (`SlotPosition` is `{ day, slot }`, `null` for other keys);
  `swipeDirection({ dx, dy }, threshold)` is -1 (previous), 1 (next) or 0 for a
  mostly horizontal drag of at least `threshold` px (48), and 0 otherwise (that is scrolling).

## `lib/business-days` — `turkishHolidays`, `workCalendar`, `turkeyWorkCalendar`, `isBusinessDay`, `nextBusinessDay`, `addBusinessDays`, `businessDaysBetween`, `legalDeadline`, `deadlineStatus`, types `Holiday`, `WorkCalendar`, `WorkCalendarOptions`, `DeadlineUnit`, `DeadlineState`, `DeadlineStatus`

Working days and legal deadlines in Turkey. Built in: the fixed days of law
2429, Ramazan (3 days) and Kurban Bayramı (4 days) with half-day eves, and
28 Ekim afternoon. The bayrams of years Diyanet announced (2024–2027) are a
table; other years come from the browser's Umm al-Qura calendar and carry
`estimated: true`.

| Export                                                  | Result                                                                                                                                       |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `turkishHolidays(year)`                                 | `Holiday[]` in date order: `{ date, name, half?, estimated? }`                                                                               |
| `workCalendar({ extra, workdays, halfDays, holidays })` | a `WorkCalendar`; `extra` adds idari izin or local days; eves are off unless `halfDays: "work"`                                              |
| `isBusinessDay(day)` / `nextBusinessDay(day)`           | whether a day is worked / that day or the next worked one                                                                                    |
| `addBusinessDays(day, n)`                               | `n` working days later (earlier when negative); the day itself does not count                                                                |
| `businessDaysBetween(from, to)`                         | working days after `from` up to `to` (Mon → Thu is 3), negative backwards                                                                    |
| `legalDeadline(start, amount, unit)`                    | last day: `"businessDays"` counts worked days; `"days"`, `"weeks"`, `"months"` run on the calendar and move to the next working day (HMK 93) |
| `deadlineStatus(due, { now, soonWithin })`              | `{ state: "open" \| "soon" \| "today" \| "overdue", businessDays, days }`                                                                    |

Every function takes a `WorkCalendar` last (`turkeyWorkCalendar` by default).
Rules: add government-declared days (idari izin, bridge days) through
`extra`; take official bayram dates over `estimated` ones when a year is
announced.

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

`groupByDay(items, now?)` groups dated items (anything with `time: Date`) by
local day into `DayGroup<T>[]` (`key` "2026-12-08", `kind`
`today | yesterday | date`, `day`, `items`): newest day first, newest item
first inside a day, a time slightly ahead of `now` counts as today, invalid
times go last in an `"invalid"` group. `NotificationList` and `ActivityFeed`
use it; label a group with its `kind` ("Bugün", "Dün") or `formatDay(day)`.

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
