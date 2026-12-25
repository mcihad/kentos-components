# Charts

Charts are [Apache ECharts](https://echarts.apache.org/) (Apache-2.0). The kit
has no chart engine of its own. `echarts` is an optional peer dependency: an
application that draws charts runs `pnpm add echarts`. Design rules:
[DESIGN.md](../../DESIGN.md) §9.

## `charts/echart` — `EChart`, `EChartsOption`, `ChartTheme`, `ChartTable`, `EChartInstance`, `ChartData`, `ChartNumbers`

Any ECharts option in the kit's theme. ECharts loads with the first chart, as a
chunk of its own (about 280 kB gzipped). When mode, accent, typeface or text
size changes on `<html>`, the chart takes the new look in place, without its
entrance. It drops animation under reduced motion and offers its data as a
table. While its width changes (a sidebar that folds, a panel that is
dragged), a chart in sight follows in each frame; one further than half a
screen away is drawn once, when the width rests or when it comes near.

```tsx
const months = ["Oca", "Şub", "Mar"];
const usage = (t: ChartTheme): EChartsOption => ({
  tooltip: { trigger: "axis", valueFormatter: (v) => `${formatNumber(v as number)} m³` },
  xAxis: { type: "category", data: months },
  yAxis: { type: "value" },
  series: { type: "line", data: [412, 398, 421], areaStyle: { color: verticalFade(t.palette[0] as string) } },
});

<EChart
  label="Aylık su tüketimi (m³)"
  option={usage}
  table={{
    head: ["Ay", "m³"],
    rows: [
      ["Oca", "412"],
      ["Şub", "398"],
      ["Mar", "421"],
    ],
  }}
  height="20rem"
/>;
```

| Prop        | Meaning                                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `option`    | `EChartsOption`, or `(theme: ChartTheme) => EChartsOption`; a new identity redraws from scratch                       |
| `label`     | what the chart shows: its accessible name and the table's caption                                                     |
| `height`    | CSS height of the drawing (default `18rem`)                                                                           |
| `table`     | `ChartTable` `{ head, rows }`: the same numbers, behind "Veriyi tablo olarak göster" (`tableText`)                    |
| `patterns`  | fills series with patterns so they differ without colour                                                              |
| `onReady`   | the `EChartInstance`, once, with the first drawing: attach events here. A new appearance or option keeps the instance |
| `errorText` | shown in place of a chart that cannot be loaded or drawn (the error goes to the console)                              |

`ChartData` is that table behind its toggle alone, for a chart inside a
drawing of your own (`RangeChart`). `ChartNumbers` is the table without the
toggle, in a frame that scrolls by itself: for a tab beside several charts. Its
height comes from `className`.

A chart takes the height that is left in a flex column, such as a window, in a
box that has one: `<div className="relative min-h-60 flex-1"><EChart
height="100%" className="absolute inset-0 grid-rows-[minmax(0,1fr)]" /></div>`.

Rules:

- Define the option function outside the component, or memoize it: a new one
  replays the entrance. What the reader switched off in a legend stays off.
- To pick a part of a chart (a period, a price band) use `RangeChart`
  ([range](range.md)), not `dataZoom` or ECharts' brush.
- No `dataZoom` of type `inside` and no `roam: true` on phones: they take the
  swipe that scrolls the page. (The theme turns treemap roaming off.)
- A series that sets `animation: true` itself overrides reduced motion: leave
  it to the chart.
- A custom `tooltip.formatter` returns HTML: pass data through `escapeHtml`.
- It runs in the browser only; under Next.js use it, and build option
  functions, inside a `"use client"` module.
- It follows `<html>`, not appearance scopes set later on a subtree.

Phones: the option function reads `theme.narrow` (under 480px) to put legends
out of the way, shorten ranges or move names onto the marks. Values appear on
tap; a swipe over a chart scrolls the page.

## `lib/chart-theme` — `ChartTheme`, `chartHues`, `readChartTheme`, `echartsTheme`, `withAlpha`, `verticalFade`, `escapeHtml`, `tokenColors`

What an option function receives:

| Field                                      | Use                                                     |
| ------------------------------------------ | ------------------------------------------------------- |
| `palette`                                  | identity: the `--cat-*` hues in `chartHues` order       |
| `sequence`                                 | magnitude: one hue, faint to strong (`--chart-seq-1…5`) |
| `empty`                                    | solid fill for empty cells and tracks                   |
| `success`, `warning`, `danger`             | state only, with a label                                |
| `text`, `strong`, `muted`                  | words                                                   |
| `surface`, `popover`, `border`, `grid`     | gaps between fills, tooltip, lines                      |
| `fontFamily`, `fontSize`, `radius`, `dark` | the appearance                                          |
| `narrow`, `reducedMotion`                  | the room and the motion preference                      |

`withAlpha(color, alpha)` and `verticalFade(color)` build glows and area fills
from these colours. `escapeHtml(text)` makes data safe in a tooltip formatter.
`EChart` calls `readChartTheme(element)` and `echartsTheme(theme)` (thin marks,
quiet grid, labels kept inside the grid, popover tooltip); call them only when
driving ECharts yourself, for example to export an image.
`tokenColors(element)` resolves colour tokens to `rgb(…)` for a canvas of your
own (`color("--primary")`, then `done()`).

## `lib/echarts` — `echarts`

The kit's ECharts build with the Turkish locale. Registered: line, bar, pie,
scatter, effect scatter, radar, gauge, heatmap, sankey, sunburst, treemap,
theme river, graph and funnel series; grid, polar, radar, single axis,
calendar, title, legend, tooltip, visual map, mark point, line and area,
dataset, graphic and aria. Zoom is left out on purpose. An application that
needs more registers it before drawing:

```ts
import { echarts } from "@kentos/components/lib/echarts";
import { BoxplotChart } from "echarts/charts";

echarts.use([BoxplotChart]);
```

Importing this file statically puts ECharts into the importing chunk.

## `charts/stacked-bars` — `StackedBars`, `BarLayer`, `Point`

A small SVG predating the ECharts rule: stacked bars over time without loading
ECharts. Use `EChart` for anything it does not already do.

```tsx
<StackedBars
  height={180}
  step={3_600_000}
  layers={[{ key: "accepted", label: "Kabul edilen", color: "var(--primary)", points }]}
/>;
```

`Point = { t: Date; v: number }`; `step` is the bucket width in ms (used for
the axis and the hover label). Colours are CSS colours, preferably tokens.

## `charts/sparkline` — `Sparkline`

A trend line inside a row or a stat. `points: Point[]`, optional `label`
(accessible text; default "Toplam N"), `height`. Inherits `currentColor`
(`className="text-primary"`).
