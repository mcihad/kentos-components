#!/usr/bin/env node
// Checks that the component reference covers the public API, so agents can
// trust the docs instead of reading source:
//   1. every public module (src/{ui,common,charts,layout,lib}/<file>) has a
//      "## `<dir>/<file>`" heading in docs/components/*.md and a row in
//      docs/catalog.md;
//   2. every export of a module is named (in backticks) in its doc section;
//   3. every relative link in the package docs points to an existing file;
//   4. copies stay identical: the showcase's theme-init.js, the plugin's
//      kit-scout agent;
//   5. the version of the package has its notes in CHANGELOG.md, and the
//      docs tell applications to install that one.
// Run: node scripts/docs-check.mjs   (part of `pnpm check`)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(root, "packages/components");
const src = join(pkg, "src");
const docs = join(pkg, "docs");
const areas = ["ui", "common", "charts", "layout", "lib"];

const problems = [];

function modules() {
  const list = [];
  for (const area of areas) {
    for (const file of readdirSync(join(src, area))) {
      if (!/\.(ts|tsx)$/.test(file) || /\.test\.tsx?$/.test(file)) continue;
      list.push({ id: `${area}/${file.replace(/\.tsx?$/, "")}`, path: join(src, area, file) });
    }
  }
  return list;
}

function exportsOf(path) {
  const text = readFileSync(path, "utf8");
  const names = new Set();
  for (const m of text.matchAll(
    /^export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm,
  )) {
    names.add(m[1]);
  }
  for (const m of text.matchAll(/^export\s+(?:type\s+)?\{([^}]*)\}/gm)) {
    for (const part of m[1].split(",")) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop();
      if (name) names.add(name);
    }
  }
  return [...names];
}

// Doc sections keyed by module id: "## `ui/button` — …" up to the next "## ".
function sections() {
  const map = new Map();
  for (const file of readdirSync(join(docs, "components"))) {
    if (!file.endsWith(".md")) continue;
    const text = readFileSync(join(docs, "components", file), "utf8");
    const parts = text.split(/^(?=## )/m);
    for (const part of parts) {
      const heading = part.split("\n", 1)[0];
      if (!heading.startsWith("## ")) continue;
      for (const m of heading.matchAll(/`((?:ui|common|charts|layout|lib)\/[\w-]+)`/g)) {
        const prev = map.get(m[1]);
        map.set(m[1], { file, text: (prev?.text ?? "") + part });
      }
    }
  }
  return map;
}

const docSections = sections();
const catalog = existsSync(join(docs, "catalog.md")) ? readFileSync(join(docs, "catalog.md"), "utf8") : "";

for (const mod of modules()) {
  const section = docSections.get(mod.id);
  if (!section) {
    problems.push(`${mod.id}: no "## \`${mod.id}\`" heading in docs/components/*.md`);
    continue;
  }
  if (!catalog.includes(`\`${mod.id}\``)) problems.push(`${mod.id}: missing from docs/catalog.md`);
  // Names count when they appear in inline code or in a code example.
  const ticked = new Set();
  const fences = [...section.text.matchAll(/```[\s\S]*?```/g)].map((m) => m[0]);
  const prose = section.text.replace(/```[\s\S]*?```/g, "");
  const code = [...fences, ...[...prose.matchAll(/`([^`\n]+)`/g)].map((m) => m[1])];
  for (const chunk of code) {
    for (const w of chunk.matchAll(/[A-Za-z_$][\w$]*/g)) ticked.add(w[0]);
  }
  const missing = exportsOf(mod.path).filter((name) => !ticked.has(name));
  if (missing.length) {
    problems.push(`${mod.id}: exports not named in docs/components/${section.file}: ${missing.join(", ")}`);
  }
}

// Relative links inside the package docs and the agent guides.
const linkFiles = [
  ...readdirSync(docs)
    .filter((f) => f.endsWith(".md"))
    .map((f) => join(docs, f)),
  ...readdirSync(join(docs, "components"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => join(docs, "components", f)),
  join(pkg, "AGENTS.md"),
  join(pkg, "DESIGN.md"),
  join(pkg, "README.md"),
  join(pkg, "CHANGELOG.md"),
  join(root, "AGENTS.md"),
].filter(existsSync);
for (const file of linkFiles) {
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const m of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    const target = m[1];
    if (/^[a-z]+:/.test(target)) continue;
    if (!existsSync(resolve(dirname(file), target))) {
      problems.push(`${relative(root, file)}: broken link ${target}`);
    }
  }
}

// The showcase serves its own copy of the pre-paint script (docs/theming.md).
const themeInit = join(src, "theme-init.js");
const showcaseCopy = join(root, "apps/showcase/public/theme-init.js");
if (readFileSync(themeInit, "utf8") !== readFileSync(showcaseCopy, "utf8")) {
  problems.push(
    "apps/showcase/public/theme-init.js differs from packages/components/src/theme-init.js (copy it)",
  );
}

// Every demo of a showcase area that is split into pages is on exactly one of them.
const showcase = join(root, "apps/showcase/src");
const menu = readFileSync(join(showcase, "pages.ts"), "utf8");
const areaOf = new Map(
  [...menu.matchAll(/const (\w+) = area\(\(\) => import\("\.\/pages\/([\w-]+)"\)/g)].map((m) => [m[1], m[2]]),
);
const placed = new Map();
for (const m of menu.matchAll(/\bpart\(([\s\S]*?)\[([\s\S]*?)\],?\s*\)/g)) {
  const file = areaOf.get(/(\w+Page),\s*$/.exec(m[1])?.[1]);
  if (!placed.has(file)) placed.set(file, []);
  placed.get(file).push(...[...m[2].matchAll(/"([^"]+)"/g)].map((t) => t[1]));
}
for (const [file, titles] of placed) {
  const text = readFileSync(join(showcase, `pages/${file}.tsx`), "utf8");
  const demos = [...text.matchAll(/<(?:Demo\s+title|OnPage part)="([^"]+)"/g)].map((t) => t[1]);
  for (const title of demos) {
    const count = titles.filter((t) => t === title).length;
    if (count !== 1)
      problems.push(`showcase ${file}.tsx: demo "${title}" is on ${count} pages (src/pages.ts)`);
  }
  for (const title of titles) {
    if (!demos.includes(title)) problems.push(`showcase pages.ts: no demo "${title}" in ${file}.tsx`);
  }
}

// A release says what changed, and the docs name the version that is there.
const { version } = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
const changelog = readFileSync(join(pkg, "CHANGELOG.md"), "utf8");
if (!changelog.split("\n").some((line) => line.split(" ").slice(0, 2).join(" ") === `## ${version}`)) {
  problems.push(
    `packages/components/CHANGELOG.md: no "## ${version}" (the version in package.json); name "Unreleased" after it`,
  );
}
for (const m of readFileSync(join(docs, "integration.md"), "utf8").matchAll(
  /npm:@mcihad\/kentos-components@\^([\d.]+)/g,
)) {
  if (m[1] !== version) {
    problems.push(
      `packages/components/docs/integration.md: names version ${m[1]}, package.json has ${version}`,
    );
  }
}

// The plugin ships the same lookup agent the repository uses.
const scout = ".claude/agents/kit-scout.md";
const pluginScout = "plugins/kentos-ui/agents/kit-scout.md";
if (readFileSync(join(root, scout), "utf8") !== readFileSync(join(root, pluginScout), "utf8")) {
  problems.push(`${scout} differs from ${pluginScout} (keep them identical)`);
}

if (problems.length) {
  console.error(`docs-check: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("docs-check: component reference covers every public module and export");
