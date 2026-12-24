// kit-lint-ignore echarts-import: types only, erased at build.
import type { EChartsOption } from "echarts";
// kit-lint-ignore echarts-import: types only, erased at build.
import type { EChartsType } from "echarts/core";
import { ChevronDownIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { type ChartTheme, echartsTheme, readChartTheme } from "../lib/chart-theme";
import { cn } from "../lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { Skeleton } from "../ui/skeleton";

/*
 * Every chart is Apache ECharts through this component. It loads ECharts when
 * the first chart appears, gives it the kit's theme and redraws when the
 * appearance changes (mode, accent, typeface, text size), follows its own
 * width, stops animating under reduced motion and can show the same data as a
 * table. Options come from a function of the theme, so colours stay tokens:
 *
 *   const usage = (t: ChartTheme) => ({ xAxis: { type: "category" }, … });
 *   <EChart label="Aylık su tüketimi" option={usage} height="20rem" />
 *
 * Keep the option (or the function) stable between renders: a new one redraws.
 */

export type { ChartTheme, EChartsOption };

/** The drawn chart, as `onReady` receives it. */
export type EChartInstance = EChartsType;

/** The chart's data as a table, for reading without colour or pointer. */
export type ChartTable = { head: string[]; rows: ReactNode[][] };

type Library = typeof import("../lib/echarts")["echarts"];

// How long the size of a chart out of sight has to stand still before the chart is drawn at it, in milliseconds.
const settleTime = 200;

// Counts the changes a canvas cannot follow by itself: a different look on
// <html> (mode, accent, type, size), the motion preference and web fonts.
function useRedrawSignal(box: RefObject<HTMLDivElement | null>) {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let current: ChartTheme | null = null;
    const look = () => {
      current = readChartTheme(el);
      return JSON.stringify({ ...current, narrow: false });
    };
    let last = look();
    const redraw = () => setRevision((n) => n + 1);
    // Other things also touch <html>; only a different look redraws.
    const changed = () => {
      const next = look();
      if (next === last) return;
      last = next;
      redraw();
    };
    const page = new MutationObserver(changed);
    page.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", changed);
    // A canvas keeps the fallback font if it was drawn before its font arrived.
    const arrived = (event: Event) => {
      const faces = (event as FontFaceSetLoadEvent).fontfaces;
      if (faces.some((face) => current?.fontFamily.includes(face.family.replace(/["']/g, "")))) redraw();
    };
    document.fonts?.addEventListener("loadingdone", arrived);
    return () => {
      page.disconnect();
      motion.removeEventListener("change", changed);
      document.fonts?.removeEventListener("loadingdone", arrived);
    };
  }, [box]);
  return revision;
}

/** An Apache ECharts chart in the kit's theme. `label` names it for screen readers. */
export function EChart({
  option,
  label,
  height = "18rem",
  table,
  patterns = false,
  onReady,
  errorText = "Grafik gösterilemedi. Sayfayı yenileyin.",
  tableText = "Veriyi tablo olarak göster",
  className,
  ...props
}: Omit<ComponentProps<"figure">, "children"> & {
  option: EChartsOption | ((theme: ChartTheme) => EChartsOption);
  label: string;
  /** CSS height of the drawing. */
  height?: string;
  /** The same numbers as a table, behind a toggle. */
  table?: ChartTable;
  /** Fills series with patterns too, so they differ without colour. */
  patterns?: boolean;
  /** Once, with the first drawing: attach events here. A new appearance or option keeps the instance. */
  onReady?: (chart: EChartInstance) => void;
  /** Shown instead of a chart that cannot be loaded or drawn. */
  errorText?: string;
  tableText?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [failed, setFailed] = useState(false);
  // A drawing that throws must cost only its own box, never the page.
  const [broken, setBroken] = useState(false);
  const [chart, setChart] = useState<EChartInstance | null>(null);
  const [narrow, setNarrow] = useState(false);
  const revision = useRedrawSignal(box);
  // The look that the chart was last drawn in.
  const dressed = useRef(revision);
  const announced = useRef<EChartInstance | null>(null);
  // Series the reader switched on or off in a legend, kept across redraws.
  const chosen = useRef<Record<string, boolean>>({});
  const ready = useRef(onReady);
  useEffect(() => {
    ready.current = onReady;
  });

  useEffect(() => {
    let alive = true;
    import("../lib/echarts").then(
      ({ echarts }) => alive && setLibrary(() => echarts),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!library || !el) return;
    const theme = readChartTheme(el);
    let instance: EChartInstance;
    try {
      instance = library.init(el, echartsTheme(theme), { locale: "TR" });
    } catch (error) {
      console.error(error);
      setBroken(true);
      return;
    }
    instance.on("legendselectchanged", (event) => {
      chosen.current = { ...(event as { selected: Record<string, boolean> }).selected };
    });
    // A hidden chart has no width to judge.
    if (el.clientWidth) setNarrow(theme.narrow);
    setChart(instance);
    let inSight = true;
    let later = 0;
    const resize = () => {
      window.clearTimeout(later);
      if (!el.clientWidth) return;
      // The observer also reports the first size; resizing then cuts the entrance.
      if (el.clientWidth !== instance.getWidth() || el.clientHeight !== instance.getHeight())
        instance.resize();
    };
    // While the sidebar slides the size changes in every frame: a chart in sight follows it, the many below the fold
    // are drawn once, when it is over or when they come near.
    const size = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      setNarrow(el.clientWidth < 480);
      window.clearTimeout(later);
      if (inSight) resize();
      else later = window.setTimeout(resize, settleTime);
    });
    size.observe(el);
    const sight = new IntersectionObserver(
      (entries) => {
        inSight = entries.at(-1)?.isIntersecting ?? true;
        if (inSight) resize();
      },
      { rootMargin: "50% 0px" },
    );
    sight.observe(el);
    return () => {
      size.disconnect();
      sight.disconnect();
      window.clearTimeout(later);
      instance.dispose();
      setChart(null);
    };
  }, [library]);

  useEffect(() => {
    const el = box.current;
    if (!chart || chart.isDisposed() || !el) return;
    try {
      const theme = { ...readChartTheme(el), narrow };
      const built = typeof option === "function" ? option(theme) : option;
      const newLook = dressed.current !== revision;
      dressed.current = revision;
      chart.setOption(
        {
          ...built,
          ...(theme.reducedMotion ? { animation: false } : null),
          ...(patterns
            ? { aria: { enabled: true, label: { enabled: false }, decal: { show: true } } }
            : null),
        },
        { notMerge: true, lazyUpdate: newLook },
      );
      // Draws the waiting option too. The chart stays the same one: a new one would play its entrance again.
      if (newLook) chart.setTheme(echartsTheme(theme));
      for (const [name, on] of Object.entries(chosen.current)) {
        chart.dispatchAction({ type: on ? "legendSelect" : "legendUnSelect", name });
      }
      if (announced.current !== chart) {
        announced.current = chart;
        ready.current?.(chart);
      }
      setBroken(false);
    } catch (error) {
      console.error(error);
      setBroken(true);
    }
  }, [chart, option, narrow, patterns, revision]);

  return (
    <figure data-slot="echart" className={cn("grid min-w-0 gap-2", className)} {...props}>
      <div
        // The high contrast themes of Windows would draw every series in one colour: the chart keeps its own, on the
        // ground that they were chosen for.
        className="relative min-w-0 forced-color-adjust-none forced-colors:bg-card"
        style={{ height }}
      >
        <div ref={box} role="img" aria-label={label} className="size-full" />
        {failed || broken ? (
          <p className="absolute inset-0 grid place-content-center px-4 text-center text-muted-foreground text-sm">
            {errorText}
          </p>
        ) : chart ? null : (
          <Skeleton className="absolute inset-0" />
        )}
      </div>
      {table ? <ChartData label={label} table={table} text={tableText} /> : null}
    </figure>
  );
}

/** A chart's numbers as a table behind a toggle: what `EChart table` shows, for a drawing of your own around a chart. */
export function ChartData({
  label,
  table,
  text = "Veriyi tablo olarak göster",
}: {
  /** The table's caption: what the chart shows. */
  label: string;
  table: ChartTable;
  text?: string;
}) {
  return (
    <Collapsible className="min-w-0">
      <CollapsibleTrigger className="group/table flex min-h-10 items-center gap-1.5 rounded-md text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:shadow-(--focus-shadow) md:min-h-[max(var(--control-h-sm),2rem)]">
        <ChevronDownIcon
          aria-hidden
          className="size-4 transition-transform duration-(--duration-fast) group-data-[state=closed]/table:-rotate-90"
        />
        {text}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ChartNumbers label={label} table={table} className="max-h-72" />
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * A chart's numbers as a table in a frame that scrolls by itself, without a toggle: for a tab beside the charts. The
 * height comes from `className`.
 */
export function ChartNumbers({
  label,
  table,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** The table's caption: what the chart shows. */
  label: string;
  table: ChartTable;
}) {
  return (
    <div
      data-slot="chart-numbers"
      className={cn("relative min-w-0 overflow-auto rounded-lg border", className)}
      {...props}
    >
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{label}</caption>
        <thead className="sticky top-0 bg-(--table-header-bg)">
          <tr>
            {table.head.map((cell, k) => (
              <th
                // biome-ignore lint/suspicious/noArrayIndexKey: columns are fixed; two may share a name.
                key={k}
                scope="col"
                className={cn(
                  "border-b px-3 py-2 font-semibold text-(--table-head-fg) text-xs",
                  k === 0 ? "text-left" : "text-right",
                )}
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {table.rows.map((row, r) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are the data's order.
            <tr key={r}>
              {row.map((cell, k) => (
                <td
                  // biome-ignore lint/suspicious/noArrayIndexKey: columns are fixed.
                  key={k}
                  className={cn("px-3 py-1.5", k === 0 ? "text-left" : "text-right tabular")}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
