/*
 * The one place Apache ECharts is imported. charts/echart loads this file on
 * first use, so ECharts is a chunk of its own and costs nothing until a chart
 * appears. It registers the chart types the kit offers and a Turkish locale.
 * Zoom is left out: inside a chart it takes the swipe that scrolls the page.
 * An application that needs another type or a map registers it on this
 * `echarts` before drawing.
 */

// kit-lint-ignore-file echarts-import: this is the kit's ECharts build.
import {
  BarChart,
  EffectScatterChart,
  FunnelChart,
  GaugeChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  PieChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  ThemeRiverChart,
  TreemapChart,
} from "echarts/charts";
import {
  AriaComponent,
  CalendarComponent,
  DatasetComponent,
  GraphicComponent,
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  MarkPointComponent,
  PolarComponent,
  RadarComponent,
  SingleAxisComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components";
import * as core from "echarts/core";
import { LabelLayout, UniversalTransition } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";

// A part of a locale is enough: ECharts fills the rest from its defaults,
// though its type asks for all of it.
const turkish = {
  legend: { selector: { all: "Tümü", inverse: "Tersi" } },
  time: {
    month: [
      "Ocak",
      "Şubat",
      "Mart",
      "Nisan",
      "Mayıs",
      "Haziran",
      "Temmuz",
      "Ağustos",
      "Eylül",
      "Ekim",
      "Kasım",
      "Aralık",
    ],
    monthAbbr: ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"],
    dayOfWeek: ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"],
    dayOfWeekAbbr: ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"],
    // The calendar's day column; single letters would be ambiguous in Turkish.
    dayOfWeekShort: ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"],
  },
};

/*
 * The registrations happen in the function that makes the export. As bare
 * statements next to a re-export they were dropped from production builds: the
 * package declares its modules free of side effects, so a bundler went straight
 * to echarts/core and skipped this file's body.
 */
function build() {
  core.use([
    BarChart,
    EffectScatterChart,
    FunnelChart,
    GaugeChart,
    GraphChart,
    HeatmapChart,
    LineChart,
    PieChart,
    RadarChart,
    SankeyChart,
    ScatterChart,
    SunburstChart,
    ThemeRiverChart,
    TreemapChart,
    AriaComponent,
    CalendarComponent,
    DatasetComponent,
    GraphicComponent,
    GridComponent,
    LegendComponent,
    MarkAreaComponent,
    MarkLineComponent,
    MarkPointComponent,
    PolarComponent,
    RadarComponent,
    SingleAxisComponent,
    TitleComponent,
    TooltipComponent,
    VisualMapComponent,
    LabelLayout,
    UniversalTransition,
    CanvasRenderer,
  ]);
  core.registerLocale("TR", turkish as unknown as Parameters<typeof core.registerLocale>[1]);
  return core;
}

/** ECharts with the kit's chart types, components and Turkish locale registered. */
export const echarts = build();
