#!/usr/bin/env node
// Runs the built ECharts chunk of the showcase. The kit ships source and
// declares its modules free of side effects, so a registration a bundler may
// drop works on the dev server and breaks only in a production build.
// Run: node scripts/bundle-check.mjs   (part of `pnpm check`, after the build)
import { readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "apps/showcase/dist/assets");

const problems = [];
const report = (...args) => problems.push(args.map(String).join(" ").split("\n")[0]);
console.error = report;
console.warn = report;

// Enough of a canvas for ECharts to draw into nothing.
const context = new Proxy(
  {
    measureText: (text) => ({ width: String(text).length * 6 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  },
  { get: (target, key) => (key in target ? target[key] : () => {}), set: () => true },
);
const canvas = () => ({
  nodeName: "CANVAS",
  width: 400,
  height: 300,
  style: {},
  getContext: () => context,
  setAttribute() {},
});

// One small option for every series type lib/echarts registers.
const pairs = [{ name: "a", value: 1 }];
const flat = { xAxis: { type: "category", data: ["a"] }, yAxis: {} };
const options = {
  line: { ...flat, series: { type: "line", data: [1] } },
  bar: { ...flat, series: { type: "bar", data: [1] } },
  scatter: { ...flat, series: { type: "scatter", data: [1] } },
  effectScatter: { ...flat, series: { type: "effectScatter", data: [1] } },
  heatmap: {
    calendar: { range: "2026-01" },
    visualMap: { min: 0, max: 1 },
    series: { type: "heatmap", coordinateSystem: "calendar", data: [["2026-01-01", 1]] },
  },
  polar: {
    polar: {},
    angleAxis: { type: "category", data: ["a"] },
    radiusAxis: {},
    series: { type: "bar", coordinateSystem: "polar", data: [1] },
  },
  pie: { legend: {}, tooltip: {}, series: { type: "pie", data: pairs } },
  radar: { radar: { indicator: [{ name: "a", max: 1 }] }, series: { type: "radar", data: [{ value: [1] }] } },
  gauge: { series: { type: "gauge", data: pairs } },
  sankey: {
    series: {
      type: "sankey",
      data: [{ name: "a" }, { name: "b" }],
      links: [{ source: "a", target: "b", value: 1 }],
    },
  },
  sunburst: { series: { type: "sunburst", data: pairs } },
  treemap: { series: { type: "treemap", data: pairs } },
  themeRiver: {
    singleAxis: { type: "time" },
    series: {
      type: "themeRiver",
      data: [
        ["2026-01-01", 1, "a"],
        ["2026-01-02", 2, "a"],
      ],
    },
  },
  graph: { series: { type: "graph", layout: "circular", data: pairs, links: [] } },
  funnel: { series: { type: "funnel", data: pairs } },
};

let failures = [];
try {
  const chunk = readdirSync(assets).find((file) => /^echarts-.*\.js$/.test(file));
  if (!chunk) throw new Error("no echarts chunk in apps/showcase/dist; build the showcase first");
  const { echarts } = await import(pathToFileURL(join(assets, chunk)).href);
  echarts.setPlatformAPI({ createCanvas: canvas });
  for (const [name, option] of Object.entries(options)) {
    const before = problems.length;
    try {
      const chart = echarts.init(canvas(), null, { locale: "TR", width: 400, height: 300 });
      chart.setOption({ animation: false, ...option });
      chart.dispose();
    } catch (error) {
      report(error.message);
    }
    if (problems.length > before) failures.push(`${name}: ${problems[before]}`);
  }
} catch (error) {
  failures = [error.message];
}

if (failures.length) {
  process.stdout.write(`bundle-check: the built charts do not work\n  ${failures.join("\n  ")}\n`);
  process.exit(1);
}
process.stdout.write(`bundle-check: ${Object.keys(options).length} chart kinds draw from the built chunk\n`);
process.exit(0);
