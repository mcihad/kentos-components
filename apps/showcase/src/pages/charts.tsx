import {
  ChartNumbers,
  type ChartTable,
  type ChartTheme,
  EChart,
  type EChartsOption,
} from "@kentos/components/charts/echart";
import { escapeHtml, verticalFade, withAlpha } from "@kentos/components/lib/chart-theme";
import { formatDay } from "@kentos/components/lib/date";
import { formatNumber } from "@kentos/components/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@kentos/components/ui/tabs";
import { ChartAreaIcon, ChartNoAxesCombinedIcon, TableIcon } from "lucide-react";
import { Demo, Page } from "../demo";

// A line of text on the drawing itself, for units and provenance.
const note = (
  t: ChartTheme,
  text: string,
  place: { left?: number; right?: number; top?: number; bottom?: number },
) => ({
  type: "text" as const,
  ...place,
  style: { text, fill: t.muted, font: `${t.fontSize}px ${t.fontFamily}` },
});
// Every figure here is invented; each chart says so.
const sample = (t: ChartTheme) => note(t, "Örnek veri", { right: 4, bottom: 0 });

const months = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

// ── Water: two gradient areas with an average line ──────────────────────

const homes = [412, 398, 421, 447, 502, 586, 668, 691, 574, 489, 437, 420];
const trade = [188, 181, 196, 205, 231, 262, 301, 312, 268, 229, 204, 197];

const water = (t: ChartTheme): EChartsOption => {
  const area = (name: string, data: number[], color: string) => ({
    name,
    type: "line" as const,
    smooth: 0.45,
    data,
    color,
    lineStyle: { width: 2.5, shadowColor: withAlpha(color, 0.55), shadowBlur: 14, shadowOffsetY: 8 },
    areaStyle: { color: verticalFade(color) },
    animationDuration: 1400,
    animationEasing: "cubicOut" as const,
  });
  return {
    grid: { top: 44, bottom: 22 },
    legend: { top: 0, left: 0 },
    tooltip: { trigger: "axis", valueFormatter: (v) => `${formatNumber(v as number)} bin m³` },
    xAxis: { type: "category", boundaryGap: false, data: months },
    yAxis: { type: "value", axisLabel: { formatter: (v: number) => formatNumber(v) } },
    series: [
      {
        ...area("Konut", homes, t.palette[0] as string),
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { type: "dashed", color: t.muted },
          label: {
            position: "insideStartTop",
            color: t.muted,
            formatter: t.narrow ? "Ortalama" : "Konut ortalaması",
          },
          data: [{ type: "average" }],
        },
      },
      area("Ticari", trade, t.palette[1] as string),
    ],
    graphic: [sample(t), note(t, "bin m³", { right: 4, top: 2 })],
  };
};
const waterTable: ChartTable = {
  head: ["Ay", "Konut (bin m³)", "Ticari (bin m³)"],
  rows: months.map((m, i) => [m, formatNumber(homes[i] as number), formatNumber(trade[i] as number)]),
};

// ── Permits: a year as a calendar, one hue for magnitude ────────────────

const days = Array.from({ length: 365 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 0, 1 + i));
  const weekend = date.getUTCDay() % 6 === 0;
  const season = 1 + Math.sin(((i - 80) / 365) * Math.PI * 2);
  const count = weekend ? (i * 7) % 3 : Math.round(6 + season * 11 + ((i * 37) % 13));
  return [date.toISOString().slice(0, 10), count] as [string, number];
});

const toDate = (day: string) => {
  const [y = 0, m = 1, d = 1] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const permits = (t: ChartTheme): EChartsOption => ({
  tooltip: {
    formatter: (p) => {
      const [day, count] = (p as unknown as { value: [string, number] }).value;
      return `${formatDay(toDate(day))} · <b>${formatNumber(count)}</b> başvuru`;
    },
  },
  visualMap: {
    min: 0,
    max: 40,
    orient: "horizontal",
    left: "center",
    bottom: 18,
    itemWidth: 10,
    itemHeight: t.narrow ? 110 : 180,
    text: ["40 başvuru", "0"],
    inRange: { color: [t.empty, ...t.sequence] },
  },
  calendar: {
    top: 28,
    left: 34,
    right: 8,
    bottom: 66,
    cellSize: ["auto", "auto"],
    // A phone shows the last four months in cells a finger can hit.
    range: t.narrow ? ["2026-09-01", "2026-12-31"] : "2026",
    dayLabel: { firstDay: 1 },
    itemStyle: { color: "transparent", borderColor: t.surface, borderWidth: 3 },
    splitLine: { show: !t.narrow },
  },
  series: {
    type: "heatmap",
    coordinateSystem: "calendar",
    data: days,
    itemStyle: { borderRadius: 3 },
    emphasis: { itemStyle: { shadowBlur: 10, shadowColor: withAlpha(t.sequence[2] as string, 0.7) } },
  },
  graphic: [sample(t)],
});
const permitTable: ChartTable = {
  head: ["Gün", "Başvuru"],
  rows: days.map(([day, count]) => [formatDay(toDate(day)), formatNumber(count)]),
};

// ── Requests round the clock: a polar chart ─────────────────────────────

const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}`);
const calls = [9, 6, 4, 3, 4, 8, 19, 42, 68, 83, 91, 77, 54, 61, 74, 79, 66, 58, 49, 41, 33, 27, 19, 13];

const clock = (t: ChartTheme): EChartsOption => ({
  tooltip: {
    // A formatter returns HTML: data goes through escapeHtml.
    formatter: (p) => {
      const { name, value } = p as unknown as { name: string; value: number };
      return `Saat ${escapeHtml(name)}:00 · <b>${formatNumber(value)}</b> çağrı`;
    },
  },
  polar: { radius: ["30%", t.narrow ? "78%" : "84%"], center: ["50%", "50%"] },
  angleAxis: {
    type: "category",
    data: hours,
    startAngle: 90,
    axisLine: { show: false },
    splitLine: { show: false },
  },
  radiusAxis: { max: 100, axisLabel: { show: false }, splitLine: { lineStyle: { color: t.grid } } },
  // Dimension 0 is the radius: the tone repeats the number of calls.
  visualMap: { show: false, dimension: 0, min: 0, max: 95, inRange: { color: [...t.sequence] } },
  series: {
    type: "bar",
    coordinateSystem: "polar",
    data: calls,
    barCategoryGap: "18%",
    itemStyle: { borderRadius: 6 },
    animationDelay: (i: number) => i * 35,
    animationEasing: "elasticOut",
  },
  title: {
    text: formatNumber(calls.reduce((a, b) => a + b, 0)),
    subtext: "çağrı / gün",
    left: "center",
    top: "center",
    textStyle: { fontSize: t.fontSize + 6 },
    itemGap: 2,
  },
  graphic: [sample(t)],
});
const clockTable: ChartTable = { head: ["Saat", "Çağrı"], rows: hours.map((h, i) => [`${h}:00`, calls[i]]) };

// ── Budget: where the money comes from and goes ─────────────────────────

const flows: [string, string, number][] = [
  ["İller Bankası", "Bütçe", 1420],
  ["Emlak vergisi", "Bütçe", 610],
  ["Harçlar", "Bütçe", 340],
  ["Kira ve ecrimisil", "Bütçe", 230],
  ["Bütçe", "Altyapı", 980],
  ["Bütçe", "Personel", 720],
  ["Bütçe", "Temizlik", 390],
  ["Bütçe", "Sosyal hizmet", 300],
  ["Bütçe", "Park ve bahçe", 210],
];
const flowNames = [...new Set([...flows.map(([from]) => from), ...flows.map(([, to]) => to)])];

const income = flows.filter(([, to]) => to === "Bütçe").map(([from]) => from);

const budget = (t: ChartTheme): EChartsOption => ({
  tooltip: { trigger: "item", valueFormatter: (v) => `₺${formatNumber(v as number)} milyon` },
  series: {
    type: "sankey",
    left: 4,
    right: t.narrow ? 4 : 120,
    top: t.narrow ? 28 : 8,
    bottom: 26,
    nodeWidth: t.narrow ? 10 : 14,
    nodeGap: 14,
    draggable: false,
    emphasis: { focus: "adjacency" },
    // Colour says which side a node is on; the names say which one it is.
    data: flowNames.map((name) => {
      const middle = name === "Bütçe";
      const source = income.includes(name);
      return {
        name,
        itemStyle: { color: middle ? t.muted : t.palette[source ? 0 : 2], borderRadius: 4, borderWidth: 0 },
        // A phone has no room beside the outer bars: their names lie on the flows.
        label: t.narrow ? { position: middle ? "top" : source ? "right" : "left" } : {},
      };
    }),
    links: flows.map(([source, target, value]) => ({ source, target, value })),
    label: { fontSize: t.fontSize },
    lineStyle: { color: "gradient", curveness: 0.55, opacity: t.dark ? 0.45 : 0.32 },
  },
  graphic: [sample(t), note(t, "Tutarlar ₺ milyon", { left: 4, bottom: 0 })],
});
const budgetTable: ChartTable = {
  head: ["Akış", "Tutar (₺ milyon)"],
  rows: flows.map(([from, to, value]) => [`${from} → ${to}`, formatNumber(value)]),
};

// ── Neighbourhoods: two profiles on one radar ───────────────────────────

const topics = ["Temizlik", "Ulaşım", "Park", "Aydınlatma", "Altyapı", "Güvenlik"];
const scores = { Görükle: [82, 64, 91, 73, 58, 77], Beşevler: [68, 86, 54, 80, 79, 62] };

const radar = (t: ChartTheme): EChartsOption => ({
  legend: { bottom: 14, left: "center" },
  tooltip: { trigger: "item" },
  radar: {
    shape: "circle",
    radius: t.narrow ? "58%" : "66%",
    center: ["50%", "45%"],
    indicator: topics.map((name) => ({ name, max: 100 })),
    splitLine: { lineStyle: { color: t.grid } },
  },
  series: {
    type: "radar",
    symbol: "circle",
    symbolSize: 7,
    data: Object.entries(scores).map(([name, value], i) => {
      const color = t.palette[i] as string;
      return {
        name,
        value,
        itemStyle: { color, borderColor: t.surface, borderWidth: 2 },
        lineStyle: { width: 2, color, shadowColor: withAlpha(color, 0.6), shadowBlur: 12 },
        areaStyle: { color: withAlpha(color, 0.18) },
      };
    }),
  },
  graphic: [sample(t), note(t, "100 üzerinden puan", { left: 4, bottom: 0 })],
});
const radarTable: ChartTable = {
  head: ["Konu", ...Object.keys(scores)],
  rows: topics.map((topic, i) => [topic, scores.Görükle[i], scores.Beşevler[i]]),
};

const code = (
  name: string,
  label: string,
  height: string,
) => `// ${name}(theme) renkleri temadan alır: theme.palette, theme.sequence…
<EChart label="${label}" option={${name}} table={${name}Table} height="${height}" />`;

const demos = [
  {
    title: "Su tüketimi",
    description:
      "Işıltılı çizgiler ve sönümlenen alanlar; kesik çizgi konut ortalamasıdır. Telefonda dokunarak değerler okunur.",
    label: "Aylık konut ve ticari su tüketimi",
    option: water,
    table: waterTable,
    height: "20rem",
    name: "water",
  },
  {
    title: "Ruhsat takvimi",
    description:
      "Yılın her günü bir kare; tek rengin koyulaşması başvuru sayısını gösterir. Telefonda son dört ay görünür, tablo tüm yılı gün gün verir.",
    label: "2026 yılında günlük ruhsat başvurusu",
    option: permits,
    table: permitTable,
    height: "17rem",
    name: "permits",
  },
  {
    title: "Günün saati",
    description: "Çağrı merkezine gelen istekler 24 saatlik bir kadranda; ortada günün toplamı.",
    label: "Saatlere göre çağrı sayısı",
    option: clock,
    table: clockTable,
    height: "22rem",
    name: "clock",
  },
  {
    title: "Bütçe akışı",
    description:
      "Gelir mavi, gider kehribar; bir düğüme dokununca ona bağlı akışlar öne çıkar. Telefonda adlar akışların üzerine yazılır.",
    label: "Bütçe gelir ve gider akışı",
    option: budget,
    table: budgetTable,
    height: "24rem",
    name: "budget",
  },
  {
    title: "Mahalle karnesi",
    description: "İki mahallenin hizmet puanları üst üste; adlara dokunarak biri gizlenir.",
    label: "Görükle ve Beşevler hizmet puanları",
    option: radar,
    table: radarTable,
    height: "22rem",
    name: "radar",
  },
];

/** Charts drawn with Apache ECharts in the kit's theme. */
export function ChartsPage() {
  return (
    <Page
      title="Grafikler"
      description="Grafikler Apache ECharts ile, EChart bileşeni üzerinden çizilir: renk, yazı ve köşeler temadan gelir, görünüm değişince yeniden boyanır, her grafiğin tablo görünümü vardır."
    >
      {demos.map((demo) => (
        <Demo
          key={demo.name}
          title={demo.title}
          description={demo.description}
          className="block"
          code={code(demo.name, demo.label, demo.height)}
        >
          <EChart label={demo.label} option={demo.option} table={demo.table} height={demo.height} />
        </Demo>
      ))}
      <Demo
        title="Sekmelerde grafikler"
        description="Aynı verinin grafikleri hap sekmelerde, tek bir yükseklikte; sayılar tablo olarak kendi sekmesinde (ChartNumbers) ve kutusunda kayar. Grafik, bir pencerede olduğu gibi kalan yüksekliği doldurur."
        className="block"
        code={`<Tabs defaultValue="monthly" className="h-80">
  <TabsList variant="pill">…</TabsList>
  <TabsContent value="monthly" className="relative">
    <EChart label="…" option={usage} height="100%" className="absolute inset-0 grid-rows-[minmax(0,1fr)]" />
  </TabsContent>
  <TabsContent value="table" className="relative">
    <ChartNumbers label="…" table={table} className="absolute inset-0" />
  </TabsContent>
</Tabs>`}
      >
        <Tabs defaultValue="monthly" className="h-80">
          <TabsList variant="pill" aria-label="Su tüketiminin grafikleri">
            <TabsTrigger value="monthly" icon={ChartAreaIcon}>
              Aylar
            </TabsTrigger>
            <TabsTrigger value="clock" icon={ChartNoAxesCombinedIcon}>
              Saatler
            </TabsTrigger>
            <TabsTrigger value="table" icon={TableIcon}>
              Tablo
            </TabsTrigger>
          </TabsList>
          <TabsContent value="monthly" className="relative">
            <EChart
              label="Aylık su tüketimi"
              option={water}
              height="100%"
              className="absolute inset-0 grid-rows-[minmax(0,1fr)]"
            />
          </TabsContent>
          <TabsContent value="clock" className="relative">
            <EChart
              label="Saatlere göre çağrı sayısı"
              option={clock}
              height="100%"
              className="absolute inset-0 grid-rows-[minmax(0,1fr)]"
            />
          </TabsContent>
          <TabsContent value="table" className="relative">
            <ChartNumbers label="Aylık su tüketimi" table={waterTable} className="absolute inset-0" />
          </TabsContent>
        </Tabs>
      </Demo>
    </Page>
  );
}
