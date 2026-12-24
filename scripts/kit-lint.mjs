#!/usr/bin/env node
// Kit rules that Biome cannot express (tokens only, relative imports,
// mobile-safe viewport units, Turkish formatting). Fast and dependency-free:
// `pnpm check` runs it over the repository, the Claude Code edit hook over one
// file (`node scripts/kit-lint.mjs <file>`).
//
// Silence a finding with a reason, on the line or the line above:
//   // kit-lint-ignore <rule>: <reason>
// or for a whole file (first 10 lines):
//   // kit-lint-ignore-file <rule>: <reason>
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const KIT = "packages/components/src/";
const SHOWCASE = "apps/showcase/src/";

const palette =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

/** rule, scopes it applies to, pattern, message (cites AGENTS.md / DESIGN.md). */
const rules = [
  {
    id: "alias-import",
    scopes: [KIT],
    re: /from\s+["'](?:@\/|@kentos\/components)/,
    msg: "inside the kit import with relative paths (../lib/utils), never @/ or the package name",
  },
  {
    id: "showcase-import",
    scopes: [SHOWCASE],
    re: /from\s+["'](?:\.\.\/)+(?:\.\.\/)?packages\//,
    msg: 'the showcase imports the kit like an app: "@kentos/components/<dir>/<file>"',
  },
  {
    id: "hex-colour",
    scopes: [KIT, SHOWCASE],
    // In a string, class or style value ("#fff", bg-[#123], color: #abc), not "Olay #8f2a1c".
    re: /(?:["'`[(,]|:\s*)#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![\w-])/,
    msg: "no hex colours; use a semantic token (bg-card, text-muted-foreground, --status-*-fg)",
  },
  {
    id: "colour-function",
    scopes: [KIT, SHOWCASE],
    re: /(?:bg|text|border|fill|stroke|ring|outline|shadow)-\[(?:rgb|hsl|oklch|oklab)\(/,
    msg: "no literal colours; use a semantic token or color-mix() of tokens",
  },
  {
    id: "tailwind-palette",
    scopes: [KIT, SHOWCASE],
    re: new RegExp(
      `(?<![\\w-])(?:[a-z-]+:)*(?:bg|text|border|ring|fill|stroke|outline|decoration|divide|from|via|to|shadow|accent|caret|placeholder)-(?:${palette})-\\d{2,3}\\b`,
    ),
    msg: "no Tailwind palette colours; use semantic tokens so accents and dark mode work",
  },
  {
    id: "palette-ramp",
    scopes: [KIT],
    re: /--(?:navy|teal|neutral|green|amber|red|violet)-\d{2,3}\b|--(?:chrome|tint)-\d/,
    msg: "palette ramps are only for defining tokens in tokens.css; use a semantic token",
  },
  {
    id: "text-size",
    scopes: [KIT, SHOWCASE],
    // Fixed sizes only; em-relative optical tweaks (text-[0.92em]) are allowed.
    re: /(?<![\w-])(?:[a-z-]+:)*text-\[(?:\d+(?:\.\d+)?(?:px|rem)\b|calc|var|clamp|length:)/,
    msg: "use the type scale (text-2xs … text-3xl), never text-[Npx]",
  },
  {
    id: "viewport-height",
    scopes: [KIT, SHOWCASE],
    re: /(?<![\w-])(?:min-|max-)?h-screen\b|\b\d+vh\b/,
    msg: "use svh/dvh (min-h-svh, 100dvh): vh is wrong under phone toolbars (DESIGN.md M6)",
  },
  {
    id: "native-dialog",
    scopes: [KIT, SHOWCASE],
    re: /\bwindow\.(?:alert|confirm|prompt)\(/,
    msg: "use ConfirmDialog / dialogs.confirm / toast, never the browser's dialogs",
  },
  {
    id: "portal-container",
    scopes: [KIT],
    re: /<\w+Primitive\.Portal\b(?!.*\bcontainer=)/,
    msg: "pass container={usePortalContainer()} (lib/fullscreen), or the overlay stays behind a full-screen element",
  },
  {
    id: "chart-library",
    scopes: [KIT, SHOWCASE],
    re: /(?:from\s+|import\s+|import\s*\(\s*)["'](?:recharts|chart\.js|react-chartjs-2|d3(?:-[a-z-]+)?|victory[a-z-]*|@nivo\/[\w-]+|highcharts[\w-]*|apexcharts|react-apexcharts|echarts-for-react|plotly\.js[\w-]*|react-plotly\.js|@visx\/[\w-]+|uplot)(?:\/[^"']*)?["']/,
    msg: "charts are Apache ECharts through charts/echart; no other chart library (AGENTS.md rule 9)",
  },
  {
    id: "echarts-import",
    scopes: [KIT, SHOWCASE],
    re: /(?:from\s+|import\s+|import\s*\(\s*)["']echarts(?:\/[^"']*)?["']/,
    msg: "import echarts only in lib/echarts.ts; draw with charts/echart (types: EChartsOption)",
  },
  {
    id: "locale",
    scopes: [KIT, SHOWCASE],
    re: /\.toLocale(?:Date|Time)?String\(\s*(?:\)|(?!["'`]tr))/,
    msg: 'format through lib/format or lib/date (or pass "tr-TR")',
  },
];

function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(path));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(path);
  }
  return out;
}

function lintFile(absPath) {
  const rel = relative(root, absPath).split("\\").join("/");
  const active = rules.filter((r) => r.scopes.some((s) => rel.startsWith(s)));
  if (!active.length || !/\.(ts|tsx)$/.test(rel)) return [];
  const lines = readFileSync(absPath, "utf8").split("\n");
  const fileIgnores = lines
    .slice(0, 10)
    .flatMap((l) => [...l.matchAll(/kit-lint-ignore-file\s+([\w-]+)/g)].map((m) => m[1]));
  const findings = [];
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return;
    for (const rule of active) {
      if (fileIgnores.includes(rule.id) || !rule.re.test(line)) continue;
      const near = `${lines[i - 1] ?? ""}\n${line}`;
      if (new RegExp(`kit-lint-ignore\\s+${rule.id}\\b`).test(near)) continue;
      findings.push(`${rel}:${i + 1} [${rule.id}] ${rule.msg}\n    ${trimmed.slice(0, 160)}`);
    }
  });
  return findings;
}

// `--hook`: Claude Code PostToolUse hook; reads the tool call from stdin and
// lints the edited file. Exit 2 shows the findings to the agent.
let args = process.argv.slice(2);
if (args[0] === "--hook") {
  let input = {};
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {}
  const path = input.tool_input?.file_path;
  args = typeof path === "string" ? [path] : [];
  if (!args.length) process.exit(0);
}
const files = args.length
  ? args
      .map((a) => resolve(a))
      .filter((p) => {
        try {
          return statSync(p).isFile();
        } catch {
          return false;
        }
      })
  : [...listFiles(join(root, KIT)), ...listFiles(join(root, SHOWCASE))];

/**
 * What a component says by itself, `say("Kapat")`, has an English word in lib/english, and nothing stands there
 * that no component says. The entries of the two text editors are said by a name, so their lists are read as well.
 */
function lintWords() {
  const said = new Set();
  for (const file of listFiles(join(root, KIT))) {
    if (file.includes(".test.")) continue;
    const text = readFileSync(file, "utf8");
    const patterns = [/\bsay\(\s*"([^"]+)"/g];
    if (/(?:rich-text|markdown)-editor\.tsx$/.test(file))
      patterns.push(/\blabel: "([^"]+)"/g, /^ {2}\["(?!mod\+)([^"]+)", "\w+"/gm);
    if (file.endsWith("lib/tag-color.ts")) patterns.push(/^ {2}\w+: "([^"]+)",$/gm);
    if (file.endsWith("common/code-mark.tsx")) patterns.push(/\blabel: "([^"]+)"/g);
    for (const pattern of patterns) for (const [, word] of text.matchAll(pattern)) said.add(word);
  }
  const path = `${KIT}lib/english.ts`;
  const list = readFileSync(join(root, path), "utf8").split("= {")[1] ?? "";
  const known = new Set(
    [...list.matchAll(/^ {2}(?:"([^"]+)"|([\p{L}]+)):/gmu)].map(([, quoted, bare]) => quoted ?? bare),
  );
  return [
    ...[...said]
      .filter((word) => !known.has(word))
      .map((word) => `${path}: english-word: "${word}" has no English word`),
    ...[...known]
      .filter((word) => !said.has(word))
      .map((word) => `${path}: english-word: no component says "${word}"`),
  ];
}

const findings = [...files.flatMap(lintFile), ...(args.length ? [] : lintWords())];
if (findings.length) {
  console.error(`kit-lint: ${findings.length} finding(s)\n${findings.join("\n")}`);
  process.exit(args.length ? 2 : 1);
}
if (!args.length) console.log(`kit-lint: ${files.length} files clean`);
