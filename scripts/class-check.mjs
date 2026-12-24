#!/usr/bin/env node
// Looks for classes that the kit writes and Tailwind makes nothing of: a
// misspelt utility (`text-mutedforeground`), a token that has no utility
// (`tracking-caps`), a value in the wrong brackets. Nothing else notices them,
// the part only looks a little wrong. Compares the class lists of the source
// with the built CSS of the showcase, which holds every class that exists.
// Run: node scripts/class-check.mjs   (part of `pnpm check`, after the build)
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "apps/showcase/dist/assets");

const css = readdirSync(assets)
  .filter((file) => file.endsWith(".css"))
  .map((file) => readFileSync(join(assets, file), "utf8"))
  .join("\n");
const known = new Set(
  [...css.matchAll(/\.((?:\\.|[\w-])+)/g)].map(([, name]) => name.replace(/\\(.)/g, "$1")),
);

// What starts like a utility. Names that only mark an element for a selector (`group/row`, `kentos-fab`) are not meant.
const utility = new RegExp(
  `^(?:[^\\s:]+:)*-?(?:${[
    "text|bg|border|tracking|leading|font|p[xytblr]?|m[xytblr]?|gap(?:-[xy])?|space-[xy]|w|h|size|min-[wh]|max-[wh]",
    "rounded|shadow|z|duration|ease|animate|delay|transition|grid-cols|grid-rows|col|row|flex|items|justify|self|place",
    "content|order|opacity|ring|fill|stroke|outline|divide|inset(?:-[xy])?|top|bottom|left|right|origin|translate|scale",
    "rotate|overflow|overscroll|whitespace|break|line-clamp|select|cursor|object|aspect|list|underline|decoration",
    "caret|accent|scroll|snap|touch|will-change|mask|backdrop",
  ].join("|")})-[^\\s"'\`]+$`,
);

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.includes(".test.") ? [path] : [];
  });
}

const problems = [];
for (const file of sources(join(root, "packages/components/src"))) {
  const text = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "))
    .replace(/^\s*\/\/.*$/gm, "");
  for (const literal of text.matchAll(/"([^"\n]{3,})"|`([^`$]{3,})`/g)) {
    const words = (literal[1] ?? literal[2]).split(/\s+/).filter(Boolean);
    // A list of classes, not a sentence: at least half of its words are classes.
    if (words.filter((word) => known.has(word)).length < Math.max(1, words.length / 2)) continue;
    for (const word of words) {
      if (known.has(word) || !utility.test(word)) continue;
      const line = text.slice(0, literal.index).split("\n").length;
      problems.push(`${relative(root, file)}:${line} [dead-class] ${word}`);
    }
  }
}

if (problems.length) {
  console.error(`class-check: ${problems.length} class(es) without any CSS\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`class-check: every class of the kit has its CSS (${known.size} classes)`);
