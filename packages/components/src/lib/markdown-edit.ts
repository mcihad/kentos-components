/*
 * Editing commands for Markdown text, as a toolbar or a shortcut applies them.
 * Each takes the text and the selection and returns one replacement plus the
 * selection to leave behind, so the caller can apply it in a way that keeps
 * the field's undo history.
 */

/** Replace `from`–`to` with `insert`, then select `selStart`–`selEnd`. */
export type MarkdownEdit = { from: number; to: number; insert: string; selStart: number; selEnd: number };

export type MarkdownMark = "bold" | "italic" | "strike" | "code";
export type MarkdownLineStyle =
  | "heading1"
  | "heading2"
  | "heading3"
  | "paragraph"
  | "quote"
  | "bullet"
  | "numbered"
  | "task";
export type MarkdownSnippet = "codeBlock" | "table" | "rule";
export type MarkdownCallout = "NOTE" | "TIP" | "IMPORTANT" | "WARNING" | "CAUTION";

const marks: Record<MarkdownMark, { mark: string; placeholder: string }> = {
  bold: { mark: "**", placeholder: "kalın metin" },
  italic: { mark: "*", placeholder: "eğik metin" },
  strike: { mark: "~~", placeholder: "silinen metin" },
  code: { mark: "`", placeholder: "kod" },
};

const edit = (from: number, to: number, insert: string, selStart: number, selEnd = selStart) => ({
  from,
  to,
  insert,
  selStart,
  selEnd,
});

// How many of `char` stand right before `at`, or from `at` on.
function runBefore(text: string, at: number, char: string): number {
  let n = 0;
  while (text[at - n - 1] === char) n++;
  return n;
}
function runAfter(text: string, at: number, char: string): number {
  let n = 0;
  while (text[at + n] === char) n++;
  return n;
}

// The longest run of backticks; counted one by one, as there may be very many.
const longestRun = (text: string) =>
  (text.match(/`+/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 0);

// Whether runs of these lengths around a selection include this mark: one "*"
// is italic, two are bold, three are both.
function carries(mark: string, before: number, after: number): boolean {
  const run = Math.min(before, after);
  if (mark === "*") return run % 2 === 1;
  return run >= mark.length;
}

/** Wraps the selection in a mark, or removes the mark that already wraps it. */
export function toggleMark(text: string, start: number, end: number, kind: MarkdownMark): MarkdownEdit {
  const { mark, placeholder } = marks[kind];
  const within = text.slice(start, end);
  // Code holding backticks needs a longer, spaced fence of its own.
  if (kind === "code" && within.includes("`") && !(within.startsWith("`") && within.endsWith("`"))) {
    const ticks = "`".repeat(longestRun(within) + 1);
    const open = ticks.length + 1;
    return edit(start, end, `${ticks} ${within} ${ticks}`, start + open, start + open + within.length);
  }
  const size = mark.length;
  const char = mark[0] ?? "";
  // Markers hug the words: surrounding spaces stay outside.
  const raw = text.slice(start, end);
  if (raw.trim()) {
    start += raw.length - raw.trimStart().length;
    end -= raw.length - raw.trimEnd().length;
  }
  const selected = text.slice(start, end);

  if (carries(mark, runBefore(text, start, char), runAfter(text, end, char)))
    return edit(start - size, end + size, selected, start - size, end - size);

  if (
    selected.length > 2 * size &&
    carries(mark, runAfter(selected, 0, char), runBefore(selected, selected.length, char))
  ) {
    const inner = selected.slice(size, -size);
    return edit(start, end, inner, start, start + inner.length);
  }

  const inner = selected || placeholder;
  return edit(start, end, mark + inner + mark, start + size, start + size + inner.length);
}

// The whole lines the selection touches.
function lineRange(text: string, start: number, end: number) {
  const from = start === 0 ? 0 : text.lastIndexOf("\n", start - 1) + 1;
  // A selection ending at a line's start does not include that line.
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const next = text.indexOf("\n", last);
  return { from, to: next < 0 ? text.length : next };
}

const headingMark = /^#{1,6}[ \t]+/;
const quoteMark = /^>[ \t]?/;
const listMark = /^([ \t]*)(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/;
const kinds: Partial<Record<MarkdownLineStyle, RegExp>> = {
  quote: quoteMark,
  bullet: /^[ \t]*[-*+][ \t]+(?!\[[ xX]\])/,
  numbered: /^[ \t]*\d+[.)][ \t]+/,
  task: /^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/,
};

/** Turns the selected lines into headings, quotes or lists; again turns them back. */
export function toggleLines(
  text: string,
  start: number,
  end: number,
  style: MarkdownLineStyle,
): MarkdownEdit {
  const { from, to } = lineRange(text, start, end);
  const lines = text.slice(from, to).split("\n");
  const filled = lines.filter((line) => line.trim());
  const level = style.startsWith("heading") ? Number(style.at(-1)) : 0;
  const current = level ? new RegExp(`^#{${level}}[ \\t]+`) : kinds[style];
  const on = filled.length > 0 && current !== undefined && filled.every((line) => current.test(line));
  let number = 0;

  const next = lines.map((line) => {
    // Blank lines between others stay blank, except inside a quote.
    if (!line.trim() && lines.length > 1 && style !== "quote") return line;
    if (style === "paragraph")
      return line.replace(headingMark, "").replace(quoteMark, "").replace(listMark, "$1");
    if (level) {
      const bare = line.replace(headingMark, "");
      return on ? bare : `${"#".repeat(level)} ${bare}`;
    }
    if (style === "quote") {
      if (on) return line.replace(quoteMark, "");
      return line ? `> ${line}` : ">";
    }
    if (on) return line.replace(listMark, "$1");
    const indent = /^[ \t]*/.exec(line)?.[0] ?? "";
    const bare = line.replace(listMark, "$1").slice(indent.length);
    if (style === "numbered") return `${indent}${++number}. ${bare}`;
    return `${indent}${style === "task" ? "- [ ] " : "- "}${bare}`;
  });

  const insert = next.join("\n");
  if (start === end) {
    // The cursor keeps its place in the words.
    const line = lines[0] ?? "";
    const caret = Math.max(from, start + insert.length - line.length);
    return edit(from, to, insert, Math.min(caret, from + insert.length));
  }
  return edit(from, to, insert, from, from + insert.length);
}

/** A link or image around the selection, with the part still to type selected. */
export function insertLink(text: string, start: number, end: number, image = false): MarkdownEdit {
  const selected = text.slice(start, end).trim();
  const address = /^(?:https?:\/\/|www\.|mailto:)\S+$/.test(selected);
  const label = address ? "" : selected;
  const words = label || (image ? "açıklama" : "bağlantı metni");
  const url = address ? selected : "https://";
  const open = image ? "![" : "[";
  const insert = `${open}${words}](${url})`;
  const labelAt = start + open.length;
  const urlAt = labelAt + words.length + 2;
  // With words to show, the address is next; otherwise the words are.
  if (label) return edit(start, end, insert, urlAt, urlAt + url.length);
  return edit(start, end, insert, labelAt, labelAt + words.length);
}

// A block of its own, with a blank line on both sides.
function ownBlock(text: string, start: number, end: number, body: string, select: [number, number]) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const tail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : after ? "\n\n" : "\n";
  const at = start + lead.length;
  return edit(start, end, lead + body + tail, at + select[0], at + select[1]);
}

/**
 * A code block (around the selection, or after the caret's line), a table or a
 * horizontal rule (after the lines the selection touches).
 */
export function insertSnippet(text: string, start: number, end: number, kind: MarkdownSnippet): MarkdownEdit {
  // Never into the middle of a line; an empty line takes the block itself.
  const after = lineRange(text, start, end).to;
  if (kind === "table") {
    const body = "| Başlık 1 | Başlık 2 |\n| --- | --- |\n| Hücre | Hücre |";
    return ownBlock(text, after, after, body, [2, 10]);
  }
  if (kind === "rule") return ownBlock(text, after, after, "---", [3, 3]);
  const selected = text.slice(start, end).replace(/\n$/, "");
  const code = selected || "kod";
  // A fence longer than any run of backticks inside.
  const fence = "`".repeat(Math.max(2, longestRun(code)) + 1);
  const open = fence.length + 1;
  const [from, to] = selected ? [start, end] : [after, after];
  return ownBlock(text, from, to, `${fence}\n${code}\n${fence}`, [open, open + code.length]);
}

/** A GitHub alert (`> [!NOTE]`) holding the lines the selection touches. */
export function insertCallout(text: string, start: number, end: number, kind: MarkdownCallout): MarkdownEdit {
  const range = lineRange(text, start, end);
  const words = text.slice(range.from, range.to) || "Metin";
  const quoted = words
    .split("\n")
    .map((line) => `> ${line.replace(quoteMark, "")}`)
    .join("\n");
  const head = `> [!${kind}]\n`;
  return ownBlock(text, range.from, range.to, head + quoted, [head.length + 2, head.length + quoted.length]);
}

function insideFence(text: string, lineStart: number): boolean {
  // The fence that is open, if any: only its own kind, as long, closes it.
  let open = "";
  for (const [, run = "", rest = ""] of text.slice(0, lineStart).matchAll(/^ {0,3}(`{3,}|~{3,})(.*)$/gm)) {
    if (!open) open = run;
    else if (run[0] === open[0] && run.length >= open.length && !rest.trim()) open = "";
  }
  return open !== "";
}

/**
 * What Enter does in a list or quote: starts the next item, or ends the list
 * (or quote) when the item is empty. null leaves the key to the field.
 */
export function continueList(text: string, cursor: number): MarkdownEdit | null {
  const { from, to } = lineRange(text, cursor, cursor);
  const line = text.slice(from, to);
  const match = /^([ \t]*)((?:>[ \t]?)*)((?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)?(.*)$/.exec(line);
  const [, indent = "", quote = "", item = "", words = ""] = match ?? [];
  if (!(quote || item) || insideFence(text, from)) return null;
  if (cursor < from + indent.length + quote.length + item.length) return null;
  // An empty item ends the list and stays in its quote; an empty quote line ends the quote.
  if (!words.trim()) {
    const kept = item ? indent + quote : "";
    return edit(from, to, kept, from + kept.length);
  }
  const next = item.replace(/^\d+/, (n) => String(Number(n) + 1)).replace(/\[[xX]\]/, "[ ]");
  const insert = `\n${indent}${quote.replace(/>$/, "> ")}${next}`;
  return edit(cursor, cursor, insert, cursor + insert.length);
}

/**
 * Nests (or with `out` un-nests) the list items the selection touches. null
 * when there is nothing to move, so that Tab can leave the field.
 */
export function indentList(text: string, start: number, end: number, out = false): MarkdownEdit | null {
  const { from, to } = lineRange(text, start, end);
  const lines = text.slice(from, to).split("\n");
  let changed = false;
  const next = lines.map((line) => {
    const item = /^([ \t]*)([-*+]|\d+[.)])[ \t]/.exec(line);
    if (!item) return line;
    const [, indent = "", marker = "-"] = item;
    // A nested item starts under its parent's words.
    const step = /\d/.test(marker) ? marker.length + 1 : 2;
    if (out) {
      if (!indent) return line;
      changed = true;
      return line.slice(Math.min(step, indent.length));
    }
    changed = true;
    const nested = line.replace(/^([ \t]*)\d+([.)])/, "$11$2");
    return " ".repeat(step) + nested;
  });
  if (!changed) return null;
  const insert = next.join("\n");
  if (start === end) {
    const caret = Math.max(from, start + insert.length - (lines[0]?.length ?? 0));
    return edit(from, to, insert, caret);
  }
  return edit(from, to, insert, from, from + insert.length);
}

/** Line and column of the cursor (from 1) and the size of the text. */
export function markdownStats(text: string, cursor: number) {
  const before = text.slice(0, cursor);
  return {
    line: before.split("\n").length,
    column: cursor - before.lastIndexOf("\n"),
    words: text.match(/[\p{L}\p{N}]+(?:['’.,]\p{N}+|['’]\p{L}+)*/gu)?.length ?? 0,
    characters: text.length,
  };
}
