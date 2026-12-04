/*
 * A small Markdown parser for text shown in the interface: reports, guides,
 * notes. It covers what such text uses of CommonMark and GitHub's additions
 * (headings, emphasis, links and references, images, nested and task lists,
 * quotes and alerts, fenced code, tables) and returns a tree of plain
 * objects. It never produces HTML: raw tags stay visible text and addresses
 * with another scheme than web, mail or phone are dropped, so untrusted text
 * is safe to render. Footnotes and raw HTML are not supported, and rare
 * corners of CommonMark may differ.
 */

export type MarkdownInline =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "emphasis"; children: MarkdownInline[] }
  | { type: "strong"; children: MarkdownInline[] }
  | { type: "delete"; children: MarkdownInline[] }
  | { type: "link"; href: string; title?: string; children: MarkdownInline[] }
  | { type: "image"; src: string; alt: string; title?: string }
  | { type: "break" };

export type MarkdownAlert = "note" | "tip" | "important" | "warning" | "caution";
export type MarkdownAlign = "left" | "center" | "right" | null;
export type MarkdownListItem = {
  /** null when the item is not a task. */
  checked: boolean | null;
  children: MarkdownBlock[];
};

export type MarkdownBlock =
  | { type: "heading"; level: number; id: string; text: string; children: MarkdownInline[] }
  | { type: "paragraph"; children: MarkdownInline[] }
  | { type: "code"; info: string; code: string }
  | { type: "quote"; alert: MarkdownAlert | null; children: MarkdownBlock[] }
  | { type: "list"; ordered: boolean; start: number; tight: boolean; items: MarkdownListItem[] }
  | { type: "table"; align: MarkdownAlign[]; head: MarkdownInline[][]; rows: MarkdownInline[][][] }
  | { type: "rule" };

export type MarkdownHeading = { id: string; level: number; text: string };

type Reference = { href: string; title?: string };
type Context = {
  refs: Map<string, Reference>;
  /** Inline parsing waits until every reference definition is known. */
  later: (() => void)[];
  ids: Map<string, number>;
  /** Empty cells short table rows may still be given. */
  padding: number;
};

// Limits that keep hostile input from exhausting the stack or the memory:
// nesting, table width, filled-in table cells, parentheses and titles in links.
const maxDepth = 24;
const maxColumns = 128;
const maxPadding = 10_000;
const maxParentheses = 32;
const maxTitle = 1000;
const maxLabel = 999;

const blank = /^\s*$/;
const fenceStart = /^( {0,3})(`{3,}(?=[^`]*$)|~{3,})(.*)$/;
const atxHeading = /^ {0,3}(#{1,6})(?![^ \t])(.*)$/;
const thematicBreak = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const setextLine = /^ {0,3}(=+|-+)[ \t]*$/;
const quoteLine = /^ {0,3}>/;
const listItem = /^( {0,3})([-+*]|(\d{1,9})([.)]))(?![^ \t])([ \t]*)(.*)$/;
const definition =
  /^ {0,3}\[((?:\\.|[^\]\\^])(?:\\.|[^\]\\])*)\]:[ \t]*(<[^<>]*>|\S+)(?:[ \t]+("[^"]*"|'[^']*'|\([^()]*\)))?[ \t]*$/;
const alertLine = /^\[!(note|tip|important|warning|caution)\]$/i;
const commentStart = /^ {0,3}<!--/;

const namedEntities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  times: "×",
  deg: "°",
  sect: "§",
  larr: "←",
  rarr: "→",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (match, body: string) => {
    if (body[0] !== "#") return Object.hasOwn(namedEntities, body) ? (namedEntities[body] ?? match) : match;
    const code = /x/i.test(body[1] ?? "") ? Number.parseInt(body.slice(2), 16) : Number(body.slice(1));
    const valid = code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff);
    return valid ? String.fromCodePoint(code) : "�";
  });
}

const unescapeText = (text: string) => decodeEntities(text.replace(/\\([!-/:-@[-`{-~])/g, "$1"));

const unseen = /[\s\p{Cc}]/u;

// Browsers drop controls and spaces around an address, and tabs and line
// breaks inside it; a loop, as a pattern anchored at the end would backtrack.
function bareAddress(url: string): string {
  let from = 0;
  let to = url.length;
  while (from < to && unseen.test(url[from] ?? "")) from++;
  while (to > from && unseen.test(url[to - 1] ?? "")) to--;
  return url.slice(from, to).replace(/[\t\n\r]/g, "");
}

/**
 * The address if it is safe to follow or load: web, mail and phone addresses,
 * relative paths and anchors. Anything else (javascript:, data:…) is undefined.
 */
export function safeUrl(url: string): string | undefined {
  const address = bareAddress(url);
  // Browsers also overlook spaces and invisible characters in a scheme.
  const compact = address.replace(/[\s\p{Cc}\p{Cf}]/gu, "");
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(compact)?.[1]?.toLowerCase();
  if (scheme && !["http", "https", "mailto", "tel"].includes(scheme)) return undefined;
  return address;
}

/** A heading's anchor, close to GitHub's: lower case (İ → i), punctuation dropped, spaces → "-". */
export function headingId(text: string): string {
  return text
    .trim()
    .replace(/İ/g, "i")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

function uniqueId(base: string, used: Map<string, number>): string {
  let n = used.get(base);
  let id = base;
  if (n !== undefined) {
    do id = `${base}-${n++}`;
    while (used.has(id));
    used.set(base, n);
  }
  used.set(id, 1);
  return id;
}

const referenceKey = (label: string) => label.trim().replace(/\s+/g, " ").replace(/İ/g, "i").toLowerCase();

// Leading tabs count as four spaces where indentation decides.
const expandIndent = (line: string) => line.replace(/^[ \t]+/, (space) => space.replace(/\t/g, "    "));
const indentOf = (line: string) => line.length - line.trimStart().length;

function tableCells(line: string): string[] {
  let rest = line.trim();
  if (rest.startsWith("|")) rest = rest.slice(1);
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "\\" && rest[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (rest[i] === "|") {
      cells.push(cell.trim());
      cell = "";
    } else cell += rest[i];
  }
  if (cell.trim() !== "" || !rest.endsWith("|")) cells.push(cell.trim());
  return cells;
}

/** The column alignments if a table starts at this line. */
function tableAt(lines: string[], i: number): MarkdownAlign[] | null {
  const second = lines[i + 1];
  if (!second?.includes("|") || indentOf(second) > 3) return null;
  const marks = tableCells(second);
  if (!marks.length || marks.length > maxColumns || !marks.every((cell) => /^:?-+:?$/.test(cell)))
    return null;
  if (tableCells(lines[i] ?? "").length !== marks.length) return null;
  return marks.map((cell): MarkdownAlign => {
    if (cell.startsWith(":")) return cell.endsWith(":") ? "center" : "left";
    return cell.endsWith(":") ? "right" : null;
  });
}

/** Whether this line ends the paragraph before it. */
function interrupts(lines: string[], i: number): boolean {
  const line = lines[i] ?? "";
  if ([fenceStart, atxHeading, thematicBreak, quoteLine, commentStart].some((re) => re.test(line)))
    return true;
  const item = listItem.exec(line);
  if (item?.[6]?.trim() && (item[3] === undefined || item[3] === "1")) return true;
  return tableAt(lines, i) !== null;
}

function parseBlocks(lines: string[], ctx: Context, depth: number): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  // The first line at or after a comment's start that holds "-->".
  let closes = -1;

  const heading = (level: number, raw: string) => {
    const block = { type: "heading" as const, level, id: "", text: "", children: [] as MarkdownInline[] };
    ctx.later.push(() => {
      block.children = parseInline(raw, ctx);
      block.text = inlineText(block.children);
      block.id = uniqueId(headingId(block.text) || "bolum", ctx.ids);
    });
    blocks.push(block);
  };

  while (i < lines.length) {
    const line = expandIndent(lines[i] ?? "");
    if (blank.test(line)) {
      i++;
      continue;
    }

    if (commentStart.test(line)) {
      if (closes < i) {
        closes = i;
        while (closes < lines.length && !lines[closes]?.includes("-->")) closes++;
      }
      const end = closes;
      const last = lines[end] ?? "";
      if (blank.test(last.slice(last.indexOf("-->") + 3)) || end === lines.length) {
        i = end + 1;
        continue;
      }
    }

    const fence = fenceStart.exec(line);
    if (fence) {
      const [, indent = "", marker = "```", info = ""] = fence;
      const close = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`);
      const strip = new RegExp(`^ {0,${indent.length}}`);
      const code: string[] = [];
      for (i++; i < lines.length && !close.test(lines[i] ?? ""); i++)
        code.push((lines[i] ?? "").replace(strip, ""));
      i++;
      blocks.push({ type: "code", info: unescapeText(info.trim()), code: code.join("\n") });
      continue;
    }

    if (line.startsWith("    ")) {
      const code: string[] = [];
      for (; i < lines.length; i++) {
        const next = expandIndent(lines[i] ?? "");
        if (!next.startsWith("    ") && !blank.test(next)) break;
        code.push(next.slice(4));
      }
      while (code.length && blank.test(code.at(-1) ?? "")) code.pop();
      blocks.push({ type: "code", info: "", code: code.join("\n") });
      continue;
    }

    const atx = atxHeading.exec(line);
    if (atx) {
      heading(
        atx[1]?.length ?? 1,
        (atx[2] ?? "")
          .trim()
          .replace(/(^|[ \t])#+$/, "")
          .trim(),
      );
      i++;
      continue;
    }

    if (thematicBreak.test(line)) {
      blocks.push({ type: "rule" });
      i++;
      continue;
    }

    if (quoteLine.test(line) && depth < maxDepth) {
      const inner: string[] = [];
      // A line without ">" continues the quote only while it ends in a paragraph.
      let lazy = false;
      for (; i < lines.length; i++) {
        const next = lines[i] ?? "";
        if (quoteLine.test(next)) {
          const text = next.replace(/^ {0,3}> ?/, "");
          inner.push(text);
          lazy = !blank.test(text) && !fenceStart.test(text) && !atxHeading.test(text);
        } else if (lazy && !blank.test(next) && !interrupts(lines, i)) inner.push(next);
        else break;
      }
      const alert = alertLine.exec(inner[0]?.trim() ?? "")?.[1]?.toLowerCase() as MarkdownAlert | undefined;
      if (alert) inner.shift();
      blocks.push({ type: "quote", alert: alert ?? null, children: parseBlocks(inner, ctx, depth + 1) });
      continue;
    }

    const first = listItem.exec(line);
    if (first && depth < maxDepth) {
      const ordered = first[3] !== undefined;
      const kind = ordered ? first[4] : first[2];
      const sibling = (text: string) => {
        const m = listItem.exec(text);
        if (!m || thematicBreak.test(text)) return null;
        return (m[3] !== undefined) === ordered && (ordered ? m[4] : m[2]) === kind ? m : null;
      };
      const items: MarkdownListItem[] = [];
      let tight = true;
      while (i < lines.length) {
        const match = sibling(expandIndent(lines[i] ?? ""));
        if (!match) break;
        const [, indent = "", marker = "-", , , gap = "", text = ""] = match;
        // The content starts after the marker and one to four spaces.
        const spaces = text === "" || gap.length > 4 ? 1 : gap.length;
        const width = indent.length + marker.length + spaces;
        const body = [gap.length > 4 ? gap.slice(1) + text : text];
        let afterBlank = false;
        for (i++; i < lines.length; i++) {
          const next = expandIndent(lines[i] ?? "");
          if (blank.test(next)) {
            body.push("");
            afterBlank = true;
            continue;
          }
          if (indentOf(next) >= width) body.push(next.slice(width));
          else if (!afterBlank && !listItem.test(next) && !interrupts(lines, i)) body.push(next.trimStart());
          else break;
          afterBlank = false;
        }
        let trailing = false;
        while (body.length > 1 && body.at(-1) === "") {
          body.pop();
          trailing = true;
        }
        const task = /^\[([ xX])\](?:[ \t]+|$)/.exec(body[0] ?? "");
        if (task) body[0] = (body[0] ?? "").slice(task[0].length);
        const children = parseBlocks(body, ctx, depth + 1);
        if (children.length > 1 && body.includes("")) tight = false;
        if (trailing && sibling(expandIndent(lines[i] ?? ""))) tight = false;
        items.push({ checked: task ? task[1] !== " " : null, children });
      }
      blocks.push({ type: "list", ordered, start: ordered ? Number(first[3]) : 1, tight, items });
      continue;
    }

    const def = definition.exec(line);
    if (def) {
      const [, label = "", href = "", title] = def;
      const key = referenceKey(label);
      if (!ctx.refs.has(key))
        ctx.refs.set(key, {
          href: unescapeText(href.replace(/^<|>$/g, "")),
          title: title ? unescapeText(title.slice(1, -1)) : undefined,
        });
      i++;
      continue;
    }

    const align = tableAt(lines, i);
    if (align) {
      const head = tableCells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && !blank.test(lines[i] ?? "") && !interrupts(lines, i); i++)
        rows.push(tableCells(lines[i] ?? ""));
      const block = {
        type: "table" as const,
        align,
        head: [] as MarkdownInline[][],
        rows: [] as MarkdownInline[][][],
      };
      ctx.later.push(() => {
        block.head = head.map((cell) => parseInline(cell, ctx));
        block.rows = rows.map((row) => {
          const missing = Math.min(Math.max(0, align.length - row.length), ctx.padding);
          ctx.padding -= missing;
          const width = Math.min(align.length, row.length + missing);
          return Array.from({ length: width }, (_, k) => parseInline(row[k] ?? "", ctx));
        });
      });
      blocks.push(block);
      continue;
    }

    const text = [line.trimStart()];
    let level = 0;
    for (i++; i < lines.length && !blank.test(lines[i] ?? ""); i++) {
      const under = setextLine.exec(lines[i] ?? "");
      if (under) {
        level = under[1]?.startsWith("=") ? 1 : 2;
        i++;
        break;
      }
      if (interrupts(lines, i)) break;
      text.push((lines[i] ?? "").trimStart());
    }
    const raw = text.join("\n").trimEnd();
    if (level) heading(level, raw);
    else {
      const block = { type: "paragraph" as const, children: [] as MarkdownInline[] };
      ctx.later.push(() => {
        block.children = parseInline(raw, ctx);
      });
      blocks.push(block);
    }
  }
  return blocks;
}

// Inline text: pieces are collected left to right, then emphasis delimiters
// are paired as CommonMark describes.
type Delimiter = {
  type: "delimiter";
  char: string;
  count: number;
  length: number;
  open: boolean;
  close: boolean;
};
type Piece = MarkdownInline | Delimiter;

const angleLink = /<([a-z][a-z\d+.-]{1,31}:[^\s<>]*)>/iy;
const angleMail = /<([^\s<>@]+@[^\s<>@.]+(?:\.[^\s<>@.]+)+)>/y;
const lineBreakTag = /<br[ \t]*\/?>/iy;
const bareLink = /(?:https?:\/\/|www\.)(?![/.])[^\s<]+/y;
const entity = /&(?:#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/iy;

function at(re: RegExp, text: string, i: number) {
  re.lastIndex = i;
  return re.exec(text);
}

function runLength(text: string, i: number): number {
  let end = i;
  while (text[end] === text[i]) end++;
  return end - i;
}

// The start of a backtick run exactly `length` long, or -1.
function closingTicks(text: string, from: number, length: number): number {
  for (let i = text.indexOf("`", from); i >= 0; i = text.indexOf("`", i)) {
    const run = runLength(text, i);
    if (run === length) return i;
    i += run;
  }
  return -1;
}

/** Every "[" with its "]", found in one pass. */
function pairBrackets(text: string): Map<number, number> {
  const pairs = new Map<number, number>();
  const open: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (c === "`") {
      const run = runLength(text, i);
      const end = closingTicks(text, i + run, run);
      i = (end < 0 ? i : end) + run - 1;
    } else if (c === "[") open.push(i);
    else if (c === "]") {
      const from = open.pop();
      if (from === undefined) continue;
      pairs.set(from, i);
      // A backtick in the address or title that follows does not start code.
      const target = text[i + 1] === "(" ? destinationAt(text, i + 1) : null;
      if (target) i = target.end - 1;
    }
  }
  return pairs;
}

// `(address "title")` starting at the parenthesis.
function destinationAt(text: string, open: number): (Reference & { end: number }) | null {
  let i = open + 1;
  const skip = () => {
    while (/\s/.test(text[i] ?? "")) i++;
  };
  skip();
  let href: string;
  if (text[i] === "<") {
    let end = i + 1;
    while (end < text.length && !"<>\n".includes(text[end] ?? "")) end++;
    if (text[end] !== ">") return null;
    href = text.slice(i + 1, end);
    i = end + 1;
  } else {
    const start = i;
    for (let level = 0; i < text.length; i++) {
      const c = text[i] ?? "";
      if (c === "\\") i++;
      else if (/\s/.test(c)) break;
      else if (c === "(") {
        if (++level > maxParentheses) return null;
      } else if (c === ")") {
        if (level === 0) break;
        level--;
      }
    }
    href = text.slice(start, i);
  }
  skip();
  let title: string | undefined;
  const quote = text[i];
  if (quote === '"' || quote === "'") {
    let end = i + 1;
    const limit = Math.min(text.length, i + maxTitle);
    while (end < limit && text[end] !== quote) end += text[end] === "\\" ? 2 : 1;
    if (text[end] !== quote) return null;
    title = unescapeText(text.slice(i + 1, end));
    i = end + 1;
    skip();
  }
  return text[i] === ")" ? { href: unescapeText(href), title, end: i + 1 } : null;
}

// `[label](…)`, `[label][ref]`, `[label][]` or `[ref]` starting at the bracket.
function linkAt(text: string, open: number, brackets: Map<number, number>, ctx: Context) {
  const close = brackets.get(open);
  if (close === undefined) return null;
  const label = () => text.slice(open + 1, close);
  if (text[close + 1] === "(") {
    const target = destinationAt(text, close + 1);
    if (target) return { label: label(), ...target };
  }
  let from = open + 1;
  let to = close;
  let end = close + 1;
  if (text[end] === "[") {
    const second = brackets.get(end);
    if (second !== undefined) {
      if (second > end + 1) [from, to] = [end + 1, second];
      end = second + 1;
    }
  }
  // Nested brackets would otherwise be read again at every level.
  if (!ctx.refs.size || to - from > maxLabel) return null;
  const ref = ctx.refs.get(referenceKey(text.slice(from, to)));
  return ref ? { label: label(), ...ref, end } : null;
}

// Punctuation after a bare address belongs to the sentence.
function trimAddress(url: string): string {
  let end = url.length;
  let extra = url.split(")").length - url.split("(").length;
  while (end > 0) {
    const c = url[end - 1] ?? "";
    if ("?!.,:;*_~'\"".includes(c)) end--;
    else if (c === ")" && extra > 0) {
      end--;
      extra--;
    } else break;
  }
  return url.slice(0, end);
}

function toInlines(pieces: Piece[]): MarkdownInline[] {
  const out: MarkdownInline[] = [];
  for (const piece of pieces) {
    const node: MarkdownInline =
      piece.type === "delimiter" ? { type: "text", value: piece.char.repeat(piece.count) } : piece;
    const last = out.at(-1);
    if (node.type === "text" && last?.type === "text")
      out[out.length - 1] = { type: "text", value: last.value + node.value };
    else out.push(node);
  }
  return out;
}

// A linked list of pieces: pairing takes a range out without shifting what
// follows it, so long texts full of emphasis stay quick. `at` orders them.
type Chain = { piece: Piece; at: number; prev: Chain | null; next: Chain | null };

function chainOf(pieces: Piece[]): Chain {
  const head: Chain = { piece: { type: "text", value: "" }, at: -1, prev: null, next: null };
  let last = head;
  for (const [at, piece] of pieces.entries()) {
    const link: Chain = { piece, at, prev: last, next: null };
    last.next = link;
    last = link;
  }
  return head;
}

// The pieces from `from` up to, and without, `to`.
function between(from: Chain | null, to: Chain | null): Piece[] {
  const pieces: Piece[] = [];
  for (let link = from; link && link !== to; link = link.next) pieces.push(link.piece);
  return pieces;
}

function pairEmphasis(pieces: Piece[]): MarkdownInline[] {
  const head = chainOf(pieces);
  // At and before these places there is no opener for that kind of closer.
  const bottoms = new Map<string, number>();
  const nesting = new WeakMap<object, number>();
  let current = head.next;
  while (current) {
    const closer = current.piece;
    if (closer.type !== "delimiter" || !closer.close) {
      current = current.next;
      continue;
    }
    const key = `${closer.char}${closer.open}${closer.length % 3}`;
    const bottom = bottoms.get(key) ?? -1;
    let found: Chain | null = null;
    for (let back = current.prev; back && back.at > bottom; back = back.prev) {
      const opener = back.piece;
      if (opener.type !== "delimiter" || opener.char !== closer.char || !opener.open) continue;
      // CommonMark's "multiple of three" rule.
      const sum = opener.length + closer.length;
      if ((closer.open || opener.close) && sum % 3 === 0 && closer.length % 3 !== 0) continue;
      found = back;
      break;
    }
    const children = found ? toInlines(between(found.next, current)) : [];
    const level = 1 + children.reduce((max, child) => Math.max(max, nesting.get(child) ?? 0), 0);
    if (!found?.prev || level > maxDepth) {
      bottoms.set(key, current.prev?.at ?? -1);
      current = current.next;
      continue;
    }
    const opener = found.piece as Delimiter;
    const use = opener.count >= 2 && closer.count >= 2 ? 2 : 1;
    const type = closer.char === "~" ? "delete" : use === 2 ? "strong" : "emphasis";
    const node: MarkdownInline = { type, children };
    nesting.set(node, level);
    opener.count -= use;
    closer.count -= use;
    // Delimiters with some left stay beside the new node.
    const before: Chain = opener.count > 0 ? found : found.prev;
    const after: Chain | null = closer.count > 0 ? current : current.next;
    const wrapped: Chain = { piece: node, at: current.at - 0.5, prev: before, next: after };
    before.next = wrapped;
    if (after) after.prev = wrapped;
    // A closer with delimiters left is looked at again.
    current = after;
  }
  return toInlines(between(head.next, null));
}

const isSpace = (c: string) => /\s/.test(c);
const isPunctuation = (c: string) => /[\p{P}\p{S}]/u.test(c);

function parseInline(source: string, ctx: Context, depth = 0, inLink = false): MarkdownInline[] {
  const pieces: Piece[] = [];
  let text = "";
  const add = (next?: Piece) => {
    if (text) pieces.push({ type: "text", value: text });
    text = "";
    if (next) pieces.push(next);
  };
  const brackets = pairBrackets(source);
  // Set once no "-->" is left, so that it is not searched for again.
  let unclosed = false;
  let i = 0;
  while (i < source.length) {
    const c = source[i] ?? "";
    const next = source[i + 1] ?? "";

    if (c === "\\" && next === "\n") {
      add({ type: "break" });
      i += 2;
      continue;
    }
    if (c === "\\" && /[!-/:-@[-`{-~]/.test(next)) {
      text += next;
      i += 2;
      continue;
    }
    if (c === "\n") {
      // The buffer never holds more than one line, so this stays linear.
      const hard = text.endsWith("  ");
      let end = text.length;
      while (text[end - 1] === " " || text[end - 1] === "\t") end--;
      text = text.slice(0, end);
      add(hard ? { type: "break" } : { type: "text", value: "\n" });
      i++;
      continue;
    }
    if (c === "`") {
      const run = runLength(source, i);
      const end = closingTicks(source, i + run, run);
      if (end < 0) {
        text += source.slice(i, i + run);
        i += run;
        continue;
      }
      let value = source.slice(i + run, end).replace(/\n/g, " ");
      if (value.startsWith(" ") && value.endsWith(" ") && value.trim()) value = value.slice(1, -1);
      add({ type: "code", value });
      i = end + run;
      continue;
    }
    if (c === "<") {
      const web = at(angleLink, source, i);
      const mail = web ? null : at(angleMail, source, i);
      const address = web?.[1] ?? (mail ? `mailto:${mail[1]}` : undefined);
      const href = address === undefined ? undefined : safeUrl(address);
      if (href && !inLink) {
        const shown = web?.[1] ?? mail?.[1] ?? "";
        add({ type: "link", href, children: [{ type: "text", value: shown }] });
        i += (web ?? mail)?.[0].length ?? 1;
        continue;
      }
      if (!unclosed && source.startsWith("<!--", i)) {
        const end = source.indexOf("-->", i + 4);
        if (end >= 0) {
          i = end + 3;
          continue;
        }
        unclosed = true;
      }
      const tag = at(lineBreakTag, source, i);
      if (tag) {
        add({ type: "break" });
        i += tag[0].length;
        continue;
      }
    }
    if (c === "[" || (c === "!" && next === "[")) {
      const image = c === "!";
      const start = image ? i + 1 : i;
      const link = depth < maxDepth && (image || !inLink) ? linkAt(source, start, brackets, ctx) : null;
      if (link) {
        const children = parseInline(link.label, ctx, depth + 1, inLink || !image);
        const url = safeUrl(link.href);
        if (image && url) add({ type: "image", src: url, alt: inlineText(children), title: link.title });
        else if (!image && url) add({ type: "link", href: url, title: link.title, children });
        else for (const child of children) add(child);
        i = link.end;
        continue;
      }
      text += image ? "![" : "[";
      i += image ? 2 : 1;
      continue;
    }
    if (!inLink && (c === "h" || c === "w") && (i === 0 || /[\s(*_~]/.test(source[i - 1] ?? ""))) {
      const found = at(bareLink, source, i);
      const url = found ? trimAddress(found[0]) : "";
      if (/^(?:https?:\/\/|www\.)[^/.]/.test(url)) {
        const href = url.startsWith("www.") ? `https://${url}` : url;
        add({ type: "link", href, children: [{ type: "text", value: url }] });
        i += url.length;
        continue;
      }
    }
    if (c === "*" || c === "_" || c === "~") {
      const run = runLength(source, i);
      const before = source[i - 1] ?? " ";
      const after = source[i + run] ?? " ";
      const left = !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before));
      const right = !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after));
      // "_" does not emphasise inside words (snake_case); "~" only in pairs.
      if (c === "~" && run !== 2) text += source.slice(i, i + run);
      else
        add({
          type: "delimiter",
          char: c,
          count: run,
          length: run,
          open: c === "_" ? left && (!right || isPunctuation(before)) : left,
          close: c === "_" ? right && (!left || isPunctuation(after)) : right,
        });
      i += run;
      continue;
    }
    if (c === "&") {
      const found = at(entity, source, i);
      if (found) {
        text += decodeEntities(found[0]);
        i += found[0].length;
        continue;
      }
    }
    text += c;
    i++;
  }
  add();
  return pairEmphasis(pieces);
}

/** The visible text of inline content. */
export function inlineText(nodes: readonly MarkdownInline[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text" || node.type === "code") return node.value;
      if (node.type === "image") return node.alt;
      return node.type === "break" ? " " : inlineText(node.children);
    })
    .join("");
}

// A leading "---" block of "key: value" lines is the file's metadata.
function withoutFrontMatter(lines: string[]): string[] {
  if (lines[0] !== "---" || !/^[\w.-]+:(?:\s|$)/.test(lines[1] ?? "")) return lines;
  const end = lines.indexOf("---", 1);
  const body = lines.slice(1, end);
  // A heading after a blank line is the document's, not a comment of the metadata.
  const metadata = body.every(
    (line, k) => /^(?:\s*$|\s|#|-\s|[\w.-]+:)/.test(line) && !(/^#{1,6}\s/.test(line) && body[k - 1] === ""),
  );
  return end > 0 && metadata ? lines.slice(end + 1) : lines;
}

/** Parses Markdown into blocks; heading ids are unique within the text. */
export function parseMarkdown(source: string): MarkdownBlock[] {
  const ctx: Context = { refs: new Map(), later: [], ids: new Map(), padding: maxPadding };
  const blocks = parseBlocks(withoutFrontMatter(source.replace(/\r\n?/g, "\n").split("\n")), ctx, 0);
  for (const run of ctx.later) run();
  return blocks;
}

/** The headings of a document, for a table of contents. */
export function markdownOutline(blocks: readonly MarkdownBlock[], maxLevel = 3): MarkdownHeading[] {
  return blocks.flatMap((block) =>
    block.type === "heading" && block.level <= maxLevel
      ? [{ id: block.id, level: block.level, text: block.text }]
      : [],
  );
}

function blockText(block: MarkdownBlock): string {
  switch (block.type) {
    case "heading":
    case "paragraph":
      return inlineText(block.children);
    case "code":
      return block.code;
    case "quote":
      return block.children.map(blockText).join(" ");
    case "list":
      return block.items.flatMap((item) => item.children.map(blockText)).join(" ");
    case "table":
      return [block.head, ...block.rows].flatMap((row) => row.map(inlineText)).join(" ");
    default:
      return "";
  }
}

/** Minutes it takes to read the document at 200 words a minute, at least 1. */
export function readingMinutes(blocks: readonly MarkdownBlock[]): number {
  const words = blocks.map(blockText).join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/**
 * Brings a heading to the top of the document's scrolling area (an ancestor
 * with `data-markdown-scroll`), or else of the page.
 */
export function revealHeading(element: Element): void {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const area = element.closest("[data-markdown-scroll]");
  if (!area) {
    element.scrollIntoView({ block: "start", behavior });
    return;
  }
  const offset = element.getBoundingClientRect().top - area.getBoundingClientRect().top;
  area.scrollTo({ top: area.scrollTop + offset - 12, behavior });
}
