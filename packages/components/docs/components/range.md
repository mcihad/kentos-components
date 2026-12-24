# Ranges and sliders

| Need                                                 | Use                                   |
| ---------------------------------------------------- | ------------------------------------- |
| A rough value, no need to type it                    | `Slider`                              |
| One number to slide or type                          | `SliderInput`                         |
| From–to numbers: age, area, price                    | `RangeInput`                          |
| A part of a chart: a period, a price band            | `RangeChart`                          |
| A part of any other scale or picture: hours, a track | `RangeBrush`                          |
| Dates from a calendar                                | `DateRangePicker` ([dates](dates.md)) |

## `ui/slider` — `Slider`

Radix slider with kit styling. One thumb per value (`[v]` or `[from, to]`);
arrows step, Page Up/Down ×10, Home/End to the ends.

| Prop                                                                     | Notes                                                                 |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `value`/`defaultValue`, `onValueChange`, `onValueCommit`                 | Radix                                                                 |
| `min`, `max`, `step`, `minStepsBetweenThumbs`, `orientation`, `disabled` | Radix                                                                 |
| `thumbLabels`                                                            | accessible name per thumb (required: a `Label` does not reach thumbs) |
| `formatValue`                                                            | value bubble above the thumb while dragged or focused                 |
| `marks`                                                                  | `{ value, label? }[]`: labels under the track; some hide when tight   |

```tsx
<Slider
  value={range}
  onValueChange={setRange}
  min={0}
  max={500}
  step={10}
  formatValue={(v) => `₺${v}`}
  thumbLabels={["En düşük", "En yüksek"]}
  marks={[
    { value: 0, label: "₺0" },
    { value: 500, label: "₺500" },
  ]}
/>;
```

Phones and coarse pointers get a 24px thumb. A slider keeps the finger that
lands on it, so leave room at the sides for scrolling the page.

## `common/range-input` — `RangeInput`, `SliderInput`, type `RangeMark`

Sliding is quick and rough, typing exact; both show the same value. A typed
number counts on Enter or when the box is left, and the arrow keys step it
(Shift: by ten). "1.250,5" and "₺ 1.250" are read as people write them.

```tsx
const [area, setArea] = useState<NumberRange>({ from: null, to: null });
<Field label="Yüzölçümü" group>
  <RangeInput value={area} onValueChange={setArea} min={0} max={5000} step={50} suffix="m²" />
</Field>

<Field label="Taksit sayısı">
  <SliderInput label="Taksit sayısı" value={months} onValueChange={setMonths} min={1} max={36} suffix="ay" />
</Field>
```

| Prop                      | Notes                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `value` (`RangeInput`)    | `NumberRange` `{ from, to }`; null is open ("100 and more"): a thumb at the end of the scale, an empty box                  |
| `onValueCommit`           | a thumb let go or a box left: the time to ask the server                                                                    |
| `min`, `max`, `step`      | the slider's scale; a `RangeInput` box takes numbers beyond it, `SliderInput` brings them back                              |
| `stops`                   | uneven steps in place of them (`[0, 1_000, 10_000, 100_000]`): amounts that span magnitudes. `step` is then the arrow keys' |
| `marks`                   | `RangeMark[]` under the slider                                                                                              |
| `prefix`, `suffix`        | "₺", "m²" in the boxes                                                                                                      |
| `children` (`RangeInput`) | a distribution above the slider (an `EChart` with no room at its sides); what is left out fades                             |
| `label` (`SliderInput`)   | required: the slider's accessible name                                                                                      |

## `common/range-brush` — `RangeBrush`, type `RangeBrushTick`

A stretch picked by dragging over a picture of the whole. Drag over it to draw
a stretch, drag the stretch to push it along, an end to change its length;
press beside it to bring it there, double-click for the whole. The ends are
sliders: arrows, Page Up/Down, Home/End, Shift + arrow moves the stretch.
Escape puts a drag back. Sideways drags choose, an up or down swipe scrolls
the page.

```tsx
<RangeBrush
  label="Çalışma saatleri"
  min={0}
  max={24}
  step={0.5}
  value={hours}
  onValueChange={setHours}
  format={clock}
  ticks={[
    { value: 0, label: "00:00" },
    { value: 12, label: "12:00" },
    { value: 24, label: "24.00" },
  ]}
>
  <EChart label="Geçen araç" option={traffic} height="100%" className="h-full" />
</RangeBrush>;
```

| Prop                              | Notes                                                                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value` / `defaultValue`          | `Span` `[start, end]`; null is the whole scale                                                                                                    |
| `onValueChange`, `onValueCommit`  | while dragging; when the pointer is let go                                                                                                        |
| `minSpan`, `maxSpan`              | shortest and longest stretch                                                                                                                      |
| `snapOut`                         | a drawn stretch takes in every step it touches and a tap takes one: for bars                                                                      |
| `children`                        | the picture, as wide as the brush (`grid: { left: 0, right: 0 }`); without one, a plain track                                                     |
| `format`, `summary`, `wholeLabel` | a point in words (`(value, end) =>`, `end` 1 for where it stops); what to write beside the label instead of the two ends; the words for the whole |
| `ticks`                           | `RangeBrushTick[]` under it; some hide when they do not all fit                                                                                   |
| `onPoint`                         | the point under a mouse that is not dragging                                                                                                      |

Rules: do not put it in a sideways scroller; keep the picture still while the
value changes (the brush shades what is left out).

## `charts/range-chart` — `RangeChart`, `barsBetween`, types `RangeChartBar`, `RangeChartValue`

The whole at a glance, to pick a part of it: bars drawn by ECharts under a
`RangeBrush`, the sum of what is chosen, and the numbers as a table. For a
chart that zooms, put it under the large chart and draw only the chosen bars.

```tsx
const option = useMemo(() => detailOf(barsBetween(weeks, period)), [period]);

<EChart label="Başvurular" option={option} />
<RangeChart label="Dönem" unit="başvuru" bars={weeks} value={period} onValueChange={setPeriod} />
```

| Prop                                 | Notes                                                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `bars`                               | `RangeChartBar[]`: `{ key, label, value, tick? }` in order; `tick` on a few of them. Keep the array's identity |
| `value`                              | `RangeChartValue` `{ from, to }`: keys of the first and the last bar; null is all of them                      |
| `kind`                               | `"bar"`, or `"area"` (the default above 120 bars)                                                              |
| `minBars`, `maxBars`                 | fewest and most bars in the choice                                                                             |
| `unit`, `formatValue`, `formatRange` | the words beside the label                                                                                     |

A chart that follows `onValueChange` needs `animation: false`, or it starts
growing again at every step; `onValueCommit` is for queries.

## `lib/range` — the sums behind them

- `NumberRange`, `isRangeSet`, `inRange` (ends included), `orderRange`: filter
  with what a `RangeInput` gives.
- `readNumber("1.250,5 m²")` → 1250.5 or null; `writeNumber(1250.5)` →
  "1.250,5". `clampNumber`, `snapNumber`.
- `stopPosition`, `stopValue`: uneven scales.
- `Span`, `SpanLimits`, `drawSpan`, `moveSpan`, `resizeSpan`, `isWholeSpan`,
  `spanPart`: stretches under a pointer.
- `countBars(values, { min, max, bars })`: the distribution to draw above a
  `RangeInput`.

## `lib/fit-labels` — `fitLabels`, `useFitLabels`, `fitRow`

Labels along a scale that do not all fit: `useFitLabels(ref, key)` shows every
second, third… child of `ref`, evenly spaced, and measures again when the box
changes size. `keepLast` keeps the one at the scale's end.

`fitRow(widths, { room, gap, counter })` says how many items of a row have room
when a counter ("+3") stands for the rest: at least one. `TagList` goes by it.
