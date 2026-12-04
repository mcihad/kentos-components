---
paths:
  - "packages/components/src/charts/**"
  - "packages/components/src/lib/echarts.ts"
  - "packages/components/src/lib/chart-theme.ts"
  - "apps/showcase/src/pages/charts.tsx"
---

# Charts are Apache ECharts

Binding decision: **the kit does not write charts from scratch.** Apache
ECharts draws them. Design rules: DESIGN.md §9; API:
`packages/components/docs/components/charts.md`.

- A new chart is an ECharts option given to `EChart`. Not a new SVG or canvas
  component in `charts/`, not another library (`kit-lint`: `chart-library`).
  `stacked-bars` and `sparkline` stay as they are: do not add to them.
- `echarts` is imported only in `lib/echarts.ts` (`kit-lint`:
  `echarts-import`); elsewhere take `EChartsOption` from `charts/echart`. A
  series type or component that is not registered goes into the `core.use([…])`
  inside `build()`; add an option for it to `scripts/bundle-check.mjs` and
  check the lazy chunk's size in the build.
- A chart seen only on the dev server is not verified: production drops code
  the dev server keeps. Run `pnpm check` and look at `vite preview`.
- Define options as functions of `ChartTheme` outside the component (a stable
  identity). A missing colour role is added to `lib/chart-theme.ts`, read from
  a token.
- `chartHues` and `--chart-seq-*` are validated for colour-blind readers and
  both surfaces: do not reorder or extend them without validating again (the
  `dataviz` skill's `validate_palette.js`).
- Nothing may take the one-finger swipe: no zoom registered, `roam` off.
  Animations that ignore the chart's `animation` switch (treemap, graph force,
  ripples) are stilled in `echartsTheme`; check a new series type for both.
- ECharts inserts a custom `tooltip.formatter` as HTML: `escapeHtml` every
  value that comes from data, or use `valueFormatter` (ECharts escapes it).
- Verify in the showcase: 360 and 1280px, light and dark, `larger` text,
  reduced motion; on a phone a tap shows values and a swipe over the chart
  scrolls the page.
