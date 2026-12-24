import { type ChartTheme, EChart, type EChartsOption } from "@kentos/components/charts/echart";
import {
  barsBetween,
  RangeChart,
  type RangeChartBar,
  type RangeChartValue,
} from "@kentos/components/charts/range-chart";
import { Field } from "@kentos/components/common/field";
import { RangeBrush } from "@kentos/components/common/range-brush";
import { RangeInput, SliderInput } from "@kentos/components/common/range-input";
import { addDays, formatDay, formatMonth } from "@kentos/components/lib/date";
import { formatNumber } from "@kentos/components/lib/format";
import { formatMoney } from "@kentos/components/lib/money";
import { countBars, inRange, isRangeSet, type NumberRange, type Span } from "@kentos/components/lib/range";
import { Button } from "@kentos/components/ui/button";
import { Slider } from "@kentos/components/ui/slider";
import { useCallback, useMemo, useState } from "react";
import { Demo, Page } from "../demo";

/** Numbers that look drawn at random and are the same on every visit. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// ── Complaints by week, two years ───────────────────────────────────────

const firstWeek = new Date(2025, 0, 6);
const weeks: (RangeChartBar & { phone: number; web: number; desk: number })[] = (() => {
  const roll = dice(7);
  return Array.from({ length: 104 }, (_, i) => {
    const start = addDays(firstWeek, i * 7);
    const summer = Math.cos(((start.getMonth() - 6.5) / 6) * Math.PI);
    const total = Math.round(210 + summer * 70 + i * 0.7 + (roll() - 0.5) * 90 + (i === 58 ? 190 : 0));
    const phone = Math.round(total * (0.52 - i * 0.002));
    const desk = Math.round(total * 0.16);
    return {
      key: start.toISOString().slice(0, 10),
      label: formatDay(start),
      value: total,
      phone,
      desk,
      web: total - phone - desk,
      // The first week of every third month.
      tick:
        start.getDate() <= 7 && start.getMonth() % 3 === 0
          ? start.getMonth() === 0
            ? String(start.getFullYear())
            : formatMonth(start, true)
          : undefined,
    };
  });
})();

const channels = [
  ["phone", "Telefon"],
  ["web", "e-Belediye"],
  ["desk", "Beyaz Masa"],
] as const;

function ComplaintPeriod() {
  const [period, setPeriod] = useState<RangeChartValue | null>({
    from: weeks[52]?.key ?? "",
    to: weeks[71]?.key ?? "",
  });
  const option = useMemo(() => {
    const shown = barsBetween(weeks, period) as typeof weeks;
    return (t: ChartTheme): EChartsOption => ({
      // It follows the pointer, so it must not start growing at every step.
      animation: false,
      tooltip: { trigger: "axis" },
      legend: { top: 0, left: 0 },
      // Larger text takes two lines of names on a phone.
      grid: { left: 0, right: 4, top: t.narrow && t.fontSize > 14 ? 80 : 44, bottom: 4, containLabel: true },
      xAxis: { type: "category", data: shown.map((w) => w.label), axisLabel: { hideOverlap: true } },
      yAxis: { type: "value", splitNumber: t.narrow ? 3 : 4 },
      series: channels.map(([key, name], i) => ({
        type: "bar",
        stack: "all",
        name,
        barCategoryGap: "20%",
        data: shown.map((w) => w[key]),
        itemStyle: { color: t.palette[i] },
      })),
    });
  }, [period]);

  return (
    <div className="grid w-full gap-4">
      <EChart label="Seçilen dönemde kanallara göre başvurular" option={option} height="15rem" />
      <RangeChart
        label="Dönem"
        unit="başvuru"
        keyHeading="Hafta"
        bars={weeks}
        value={period}
        onValueChange={setPeriod}
        height="4rem"
      />
    </div>
  );
}

// ── Hours of the day ────────────────────────────────────────────────────

const clock = (h: number) =>
  `${String(Math.floor(h)).padStart(2, "0")}.${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const hourTicks = [0, 6, 12, 18, 24].map((value) => ({ value, label: clock(value) }));
const passing = Array.from({ length: 48 }, (_, i) => {
  const h = i / 2;
  const rush = (at: number, width: number) => Math.exp(-((h - at) ** 2) / width);
  return Math.round(60 + 900 * rush(8.4, 2) + 1050 * rush(18, 4) + 420 * rush(13, 14));
});
const traffic = (t: ChartTheme): EChartsOption => ({
  grid: { left: 0, right: 0, top: 4, bottom: 0, containLabel: false },
  tooltip: { show: false },
  xAxis: { type: "category", data: passing.map((_, i) => i), boundaryGap: false, show: false },
  yAxis: { type: "value", min: 0, show: false },
  series: {
    type: "line",
    silent: true,
    smooth: true,
    symbol: "none",
    data: passing,
    lineStyle: { color: t.palette[1], width: 1.5 },
    areaStyle: { color: t.palette[1], opacity: 0.25 },
  },
});

function RoadWorks() {
  const [hours, setHours] = useState<Span | null>([9.5, 16]);
  const [quiet, setQuiet] = useState<Span | null>(null);
  const cars = hours ? passing.slice(hours[0] * 2, hours[1] * 2).reduce((sum, n) => sum + n, 0) : 0;
  return (
    <div className="grid w-full max-w-2xl gap-7">
      <div className="grid gap-2">
        <RangeBrush
          label="Yol çalışması saatleri"
          min={0}
          max={24}
          step={0.5}
          minSpan={1}
          value={hours}
          onValueChange={setHours}
          format={clock}
          wholeLabel="Bütün gün"
          ticks={hourTicks}
        >
          <EChart label="Yoldan gün boyunca geçen araç" option={traffic} height="100%" className="h-full" />
        </RangeBrush>
        <p className="text-muted-foreground text-sm">
          {hours
            ? `Bu saatlerde yoldan ortalama ${formatNumber(cars)} araç geçiyor.`
            : "Yol bütün gün kapalı kalır."}
        </p>
      </div>
      <RangeBrush
        label="Gürültü yasağı"
        min={0}
        max={24}
        step={0.5}
        height="2.75rem"
        value={quiet}
        onValueChange={setQuiet}
        format={clock}
        wholeLabel="Bütün gün"
        ticks={hourTicks}
      />
      <RangeBrush
        label="Kilitli dönem"
        min={0}
        max={24}
        step={0.5}
        height="2.75rem"
        value={[8, 17]}
        format={clock}
        disabled
      />
    </div>
  );
}

// ── Filtering buildings ─────────────────────────────────────────────────

const buildings = (() => {
  const roll = dice(41);
  return Array.from({ length: 1240 }, () => ({
    age: Math.round(80 * ((roll() + roll() + roll()) / 3) ** 1.3),
    area: Math.round(45 + roll() * roll() * 640),
    worth: Math.round(Math.exp(13 + roll() * 2.6 + roll()) / 10_000) * 10_000,
  }));
})();
const ages = countBars(
  buildings.map((b) => b.age),
  { min: 0, max: 80, bars: 32 },
);
const ageBars = (t: ChartTheme): EChartsOption => ({
  grid: { left: 0, right: 0, top: 2, bottom: 0, containLabel: false },
  tooltip: { show: false },
  xAxis: { type: "category", data: ages.map((a) => a.from), show: false },
  yAxis: { type: "value", min: 0, show: false },
  series: {
    type: "bar",
    silent: true,
    barCategoryGap: "12%",
    data: ages.map((a) => a.count),
    itemStyle: { color: t.palette[0], borderRadius: [2, 2, 0, 0] },
  },
});
const anything: NumberRange = { from: null, to: null };
const worthStops = [0, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 20_000_000];

function BuildingFilter() {
  const [age, setAge] = useState<NumberRange>({ from: 30, to: null });
  const [area, setArea] = useState<NumberRange>(anything);
  const [worth, setWorth] = useState<NumberRange>({ from: 1_000_000, to: 5_000_000 });
  const found = buildings.filter(
    (b) => inRange(b.age, age) && inRange(b.area, area) && inRange(b.worth, worth),
  );
  const clear = useCallback(() => {
    setAge(anything);
    setArea(anything);
    setWorth(anything);
  }, []);
  const any = [age, area, worth].some(isRangeSet);

  return (
    <div className="grid w-full max-w-xl gap-6">
      <Field label="Bina yaşı" group>
        <RangeInput value={age} onValueChange={setAge} min={0} max={80} suffix="yıl">
          <EChart label="Binaların yaşa göre dağılımı" option={ageBars} height="3.5rem" />
        </RangeInput>
      </Field>
      <Field label="Yüzölçümü" group>
        <RangeInput value={area} onValueChange={setArea} min={0} max={700} step={10} suffix="m²" />
      </Field>
      <Field label="Rayiç bedel" group>
        <RangeInput
          value={worth}
          onValueChange={setWorth}
          stops={worthStops}
          step={100_000}
          prefix="₺"
          marks={worthStops.map((value) => ({
            value,
            label: value >= 1_000_000 ? `${value / 1_000_000} mn` : value ? `${value / 1000} bin` : "0",
          }))}
        />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <p aria-live="polite" className="text-sm">
          <b className="font-semibold text-strong tabular">{formatNumber(found.length)}</b> bina bulundu
        </p>
        <Button variant="outline" size="sm" disabled={!any} onClick={clear}>
          Filtreyi kaldır
        </Button>
      </div>
    </div>
  );
}

// ── One number ──────────────────────────────────────────────────────────

const debt = 48_000;
const terms = [1, 12, 24, 36].map((value) => ({ value, label: `${value} ay` }));

function Instalments() {
  const [months, setMonths] = useState(12);
  const [down, setDown] = useState(5000);
  return (
    <div className="grid w-full max-w-xl gap-6">
      <Field label="Taksit sayısı">
        <SliderInput
          label="Taksit sayısı"
          value={months}
          onValueChange={setMonths}
          min={1}
          max={36}
          suffix="ay"
          marks={terms}
        />
      </Field>
      <Field label="Peşinat" hint={`Borcun tamamı ${formatMoney(debt)}`}>
        <SliderInput
          label="Peşinat"
          value={down}
          onValueChange={setDown}
          min={0}
          max={debt}
          step={500}
          prefix="₺"
        />
      </Field>
      <p className="border-t pt-4 text-sm">
        Ayda{" "}
        <b className="font-semibold text-strong tabular">
          {formatMoney(Math.round(((debt - down) / months) * 100) / 100)}
        </b>
      </p>
    </div>
  );
}

function Sliders() {
  const [volume, setVolume] = useState(60);
  const [range, setRange] = useState([100, 350]);
  const [sample, setSample] = useState(25);
  return (
    <>
      <div className="grid gap-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium">Ses düzeyi</span>
          <span className="text-muted-foreground tabular">%{volume}</span>
        </div>
        <Slider value={[volume]} onValueChange={([v]) => setVolume(v ?? 0)} thumbLabels={["Ses düzeyi"]} />
      </div>
      <div className="grid gap-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium">Fiyat aralığı</span>
          <span className="text-muted-foreground tabular">
            ₺{range[0]} – ₺{range[1]}
          </span>
        </div>
        <Slider
          value={range}
          onValueChange={setRange}
          min={0}
          max={500}
          step={10}
          minStepsBetweenThumbs={5}
          formatValue={(v) => `₺${v}`}
          thumbLabels={["En düşük", "En yüksek"]}
          marks={[
            { value: 0, label: "₺0" },
            { value: 250, label: "₺250" },
            { value: 500, label: "₺500" },
          ]}
        />
      </div>
      <div className="grid gap-2">
        <div className="flex justify-between text-sm">
          <span className="font-medium">Örnekleme oranı</span>
          <span className="text-muted-foreground tabular">%{sample}</span>
        </div>
        <Slider
          value={[sample]}
          onValueChange={([v]) => setSample(v ?? 0)}
          step={25}
          formatValue={(v) => `%${v}`}
          thumbLabels={["Örnekleme oranı"]}
          marks={[0, 25, 50, 75, 100].map((v) => ({ value: v, label: `%${v}` }))}
        />
      </div>
      <Slider defaultValue={[40]} disabled thumbLabels={["Devre dışı"]} />
    </>
  );
}

/** Ranges: RangeChart, RangeBrush, RangeInput, SliderInput and Slider. */
export function RangePage() {
  return (
    <Page
      title="Aralık seçimi"
      description="Bir dönemi grafiğin üzerinde sürükleyerek, bir tutar aralığını kaydırarak ya da yazarak seçmek için. Bütün aralıklar klavyeyle de seçilir."
    >
      <Demo
        title="Grafikten dönem seçimi"
        description="Küçük grafik iki yılın tamamını gösterir; üzerinde sürükleyince üstteki grafik yalnız o dönemi çizer. Seçimi ortasından tutup kaydırın, uçlarından uzatın; çift tıklayınca tümüne döner."
        code={`<RangeChart
  label="Dönem"
  unit="başvuru"
  bars={weeks}              // { key, label, value, tick? }[]
  value={period}            // { from, to } | null (tümü)
  onValueChange={setPeriod}
/>`}
      >
        <ComplaintPeriod />
      </Demo>

      <Demo
        title="Aralık fırçası"
        description="RangeBrush sayısal bir ölçeğin üstünde çalışır; arkasına istenen grafik konur ya da boş bırakılır. Telefonda yana sürüklemek seçer, yukarı aşağı kaydırmak sayfayı kaydırır."
        code={`<RangeBrush
  label="Yol çalışması saatleri"
  min={0} max={24} step={0.5} minSpan={1}
  value={hours}             // [9.5, 16] | null (tümü)
  onValueChange={setHours}
  format={clock}
  ticks={[{ value: 0, label: "00:00" }, { value: 12, label: "12:00" }, { value: 24, label: "24:00" }]}
>
  <EChart label="Geçen araç" option={traffic} height="100%" className="h-full" />
</RangeBrush>`}
      >
        <RoadWorks />
      </Demo>

      <Demo
        title="Sayı aralığı"
        description="Kaydırıcıyla kabaca, kutularla tam seçilir. Uçta bırakılan tutamaç ya da boş kutu sınırsız demektir. stops, 500 bin ile 20 milyonu aynı kaydırıcıya sığdırır."
        code={`<RangeInput
  value={age}               // { from: 30, to: null }: 30 yaş ve üstü
  onValueChange={setAge}
  min={0} max={80} suffix="yıl"
>
  <EChart label="Yaşa göre dağılım" option={ageBars} height="3.5rem" />
</RangeInput>
<RangeInput value={worth} onValueChange={setWorth} stops={[0, 500_000, 1_000_000, 5_000_000]} prefix="₺" />`}
      >
        <BuildingFilter />
      </Demo>

      <Demo
        title="Kaydırıcı ve kutu"
        description="Tek sayı için: kaydırın ya da yazın. Kutuda yukarı ve aşağı ok tuşları bir adım, Shift ile on adım değiştirir."
        code={`<Field label="Taksit sayısı">
  <SliderInput label="Taksit sayısı" value={months} onValueChange={setMonths}
    min={1} max={36} suffix="ay" marks={[{ value: 1, label: "1 ay" }, { value: 36, label: "36 ay" }]} />
</Field>`}
      >
        <Instalments />
      </Demo>

      <Demo
        title="Kaydırıcı"
        description="Tek değer ya da iki tutamaçlı aralık. Ok tuşları adım adım, Page Up/Down on adım, Home/End uçlara gider. formatValue sürüklerken tutamacın üstünde değeri gösterir; marks altına etiket koyar."
        className="grid w-full max-w-xl gap-6"
        code={`<Slider value={[volume]} onValueChange={([v]) => setVolume(v)} thumbLabels={["Ses düzeyi"]} />
<Slider
  value={range}
  onValueChange={setRange}
  min={0}
  max={500}
  step={10}
  minStepsBetweenThumbs={5}
  formatValue={(v) => \`₺\${v}\`}
  thumbLabels={["En düşük", "En yüksek"]}
  marks={[{ value: 0, label: "₺0" }, { value: 250, label: "₺250" }, { value: 500, label: "₺500" }]}
/>`}
      >
        <Sliders />
      </Demo>
    </Page>
  );
}
