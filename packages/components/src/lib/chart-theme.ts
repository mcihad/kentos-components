/*
 * The design system's look for charts: tokens resolved into colours a canvas
 * can paint, the categorical hues in their validated order, and a base
 * ECharts theme with the kit's marks, grid and tooltip. A canvas does not
 * follow CSS variables, so read the theme again when the appearance changes
 * (charts/echart does).
 */

/**
 * Categorical hues in an order that stays apart for colour-blind readers.
 * Assign them in this order, never cycle past eight (fold into "Diğer").
 * UserAvatar uses the same tokens in their own order.
 */
export const chartHues = [
  "--cat-1",
  "--cat-3",
  "--cat-4",
  "--cat-2",
  "--cat-5",
  "--cat-7",
  "--cat-8",
  "--cat-6",
] as const;

// One hue from faint to strong, for magnitude.
const sequenceTokens = ["--chart-seq-1", "--chart-seq-2", "--chart-seq-3", "--chart-seq-4", "--chart-seq-5"];

/** The appearance as a chart needs it: resolved colours, type and room. */
export type ChartTheme = {
  dark: boolean;
  /** Categorical hues, in order. */
  palette: string[];
  /** Five steps of one hue, faint to strong, for magnitude. */
  sequence: string[];
  text: string;
  strong: string;
  muted: string;
  surface: string;
  popover: string;
  border: string;
  grid: string;
  /** A solid, barely-there fill for empty cells and tracks. */
  empty: string;
  success: string;
  warning: string;
  danger: string;
  fontFamily: string;
  /** The small text size in pixels; it follows the text size setting. */
  fontSize: number;
  radius: number;
  /** Under 480px wide: put legends below, label less. */
  narrow: boolean;
  reducedMotion: boolean;
};

/** A resolved "rgb(…)" colour with another opacity. */
export function withAlpha(color: string, alpha: number): string {
  const parts = color.match(/[\d.]+/g);
  if (!parts || parts.length < 3) return color;
  return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
}

/**
 * Text made safe for a custom tooltip `formatter`, which ECharts inserts as
 * HTML. Use it on every value that comes from data.
 */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** A top-to-bottom fade of a colour, for areas and bars. */
export function verticalFade(color: string, from = 0.42, to = 0.02) {
  return {
    type: "linear" as const,
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: withAlpha(color, from) },
      { offset: 1, color: withAlpha(color, to) },
    ],
  };
}

/**
 * The colour tokens in effect at `element`, resolved for a canvas (charts, maps): `color("--primary")` is an
 * `rgb(…)` or `rgba(…)` string. Call `done` when all are read.
 */
export function tokenColors(element: HTMLElement): {
  /** `under` makes a translucent token solid on that colour. */
  color: (token: string, under?: string) => string;
  done: () => void;
} {
  const page = element.ownerDocument;
  const probe = page.createElement("span");
  probe.style.display = "none";
  // Else every colour is the text colour of the system in a high contrast theme.
  probe.style.setProperty("forced-color-adjust", "none");
  element.appendChild(probe);
  const canvas = page.createElement("canvas");
  canvas.width = canvas.height = 1;
  const paint = canvas.getContext("2d", { willReadFrequently: true });
  // The computed colour may be oklab(…) or color(srgb …), which ECharts cannot
  // shade; painting one pixel turns any of them into rgb.
  const color = (token: string, under?: string) => {
    probe.style.color = `var(${token})`;
    const computed = getComputedStyle(probe).color;
    if (!paint) return computed;
    paint.clearRect(0, 0, 1, 1);
    if (under) {
      paint.fillStyle = under;
      paint.fillRect(0, 0, 1, 1);
    }
    paint.fillStyle = computed;
    paint.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 255] = paint.getImageData(0, 0, 1, 1).data;
    return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`;
  };
  return { color, done: () => probe.remove() };
}

/** Reads the tokens in effect at `element` into colours a canvas understands. */
export function readChartTheme(element: HTMLElement): ChartTheme {
  const page = element.ownerDocument;
  const { color, done } = tokenColors(element);
  const root = getComputedStyle(page.documentElement);
  const surface = color("--surface-card");
  const theme: ChartTheme = {
    dark: page.documentElement.classList.contains("dark"),
    palette: chartHues.map((token) => color(token)),
    sequence: sequenceTokens.map((token) => color(token)),
    text: color("--text-body"),
    strong: color("--text-strong"),
    muted: color("--text-muted"),
    surface,
    popover: color("--popover"),
    border: color("--border-default"),
    grid: color("--border-subtle"),
    empty: color("--border-subtle", surface),
    success: color("--status-success-fg"),
    warning: color("--status-warning-fg"),
    danger: color("--status-danger-fg"),
    fontFamily: getComputedStyle(element).fontFamily,
    // Never under 12px, also with small text.
    fontSize: Math.max(12, Math.round((Number.parseFloat(root.fontSize) || 16) * 0.75)),
    radius: Number.parseFloat(root.getPropertyValue("--radius-md")) || 0,
    narrow: element.clientWidth < 480,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  done();
  return theme;
}

/** The kit's ECharts theme: thin marks, rounded ends, quiet grid, popover tooltips. */
export function echartsTheme(t: ChartTheme) {
  const label = { color: t.muted, fontSize: t.fontSize };
  const axis = {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: label,
    splitLine: { lineStyle: { color: t.grid } },
  };
  // Neighbouring fills keep a gap in the surface colour.
  const gap = { borderColor: t.surface, borderWidth: 2 };
  return {
    color: t.palette,
    backgroundColor: "transparent",
    textStyle: { color: t.text, fontFamily: t.fontFamily, fontSize: t.fontSize },
    title: {
      textStyle: { color: t.strong, fontWeight: 600, fontSize: t.fontSize + 2 },
      subtextStyle: label,
    },
    legend: {
      type: "scroll",
      icon: "circle",
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 16,
      textStyle: { color: t.text, fontSize: t.fontSize },
      pageTextStyle: label,
      pageIconColor: t.text,
      pageIconInactiveColor: t.border,
      // The default grey is brighter than live entries on a dark card.
      inactiveColor: withAlpha(t.muted, 0.45),
      inactiveBorderColor: "transparent",
    },
    tooltip: {
      confine: true,
      backgroundColor: t.popover,
      borderColor: t.border,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: t.strong, fontFamily: t.fontFamily, fontSize: t.fontSize },
      // The tooltip is an element, so it can read the tokens itself.
      extraCssText: "border-radius:var(--radius-md);box-shadow:var(--shadow-lg);",
      axisPointer: { lineStyle: { color: t.border }, crossStyle: { color: t.border } },
    },
    categoryAxis: {
      ...axis,
      axisLine: { show: true, lineStyle: { color: t.border } },
      splitLine: { show: false },
    },
    valueAxis: axis,
    timeAxis: axis,
    logAxis: axis,
    // The sides given are the outer bounds: axis labels stay inside them.
    grid: {
      left: 4,
      right: 12,
      top: 40,
      bottom: 8,
      outerBoundsMode: "same",
      outerBoundsContain: "axisLabel",
    },
    line: { lineStyle: { width: 2 }, symbol: "circle", symbolSize: 8, showSymbol: false },
    // An average line stands at once, as the grid does: with every new option or look ECharts would draw it from
    // nothing again. It still glides with the axis.
    markLine: { animationDuration: 0 },
    bar: { itemStyle: { borderRadius: [4, 4, 0, 0] }, barMaxWidth: 28 },
    pie: { itemStyle: gap, label: { color: t.text } },
    sunburst: { itemStyle: gap },
    // A roaming treemap would take the swipe that scrolls a phone's page.
    treemap: { itemStyle: gap, roam: false, ...(t.reducedMotion ? { animation: false } : null) },
    // These series animate whatever the chart's `animation` says.
    ...(t.reducedMotion
      ? { graph: { force: { layoutAnimation: false } }, effectScatter: { rippleEffect: { number: 0 } } }
      : null),
    sankey: { label: { color: t.text }, lineStyle: { opacity: 0.35 } },
    radar: {
      axisName: label,
      axisLine: { lineStyle: { color: t.grid } },
      splitLine: { lineStyle: { color: t.grid } },
      splitArea: { show: false },
    },
    angleAxis: axis,
    radiusAxis: axis,
    visualMap: { textStyle: label },
    calendar: {
      itemStyle: { color: "transparent", ...gap },
      splitLine: { lineStyle: { color: t.border } },
      dayLabel: { ...label, nameMap: "TR" },
      monthLabel: { ...label, nameMap: "TR" },
      yearLabel: { show: false },
    },
  };
}
