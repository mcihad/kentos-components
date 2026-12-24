/*
 * Edits of the text in a field that the browser does not make by itself: indenting lines, the indentation of a new one.
 * Each function takes the text and the selection and returns one replacement and the selection to leave behind;
 * `applyTextEdit` makes it in the field as if it was typed.
 */

/** Replace `from`–`to` with `insert`, then select `selStart`–`selEnd`. */
export type TextEdit = { from: number; to: number; insert: string; selStart: number; selEnd: number };

/** What one step of indentation is: a number of spaces, or a tab. */
export type Indent = number | "tab";

/** Above this many lines an edit is written as HTML, see `write`. */
const manyLines = 20;

// At 0 lastIndexOf would find a line break that stands right there.
const lineStart = (text: string, at: number) => (at > 0 ? text.lastIndexOf("\n", at - 1) + 1 : 0);

/** The lines that a selection touches. One that ends at the start of a line does not touch that line. */
function linesOf(text: string, start: number, end: number): { from: number; to: number; lines: string[] } {
  const from = lineStart(text, start);
  const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
  const next = text.indexOf("\n", last);
  const to = next < 0 ? text.length : next;
  return { from, to, lines: text.slice(from, to).split("\n") };
}

/**
 * One step of indentation: at the caret, up to the next stop, or before every line of a selection, which stays on its
 * text. Empty lines stay empty.
 */
export function indentText(text: string, start: number, end: number, indent: Indent): TextEdit {
  const step = indent === "tab" ? "\t" : " ".repeat(indent);
  if (start === end) {
    const column = start - lineStart(text, start);
    const insert = indent === "tab" ? step : " ".repeat(indent - (column % indent));
    return { from: start, to: start, insert, selStart: start + insert.length, selEnd: start + insert.length };
  }
  const { from, to, lines } = linesOf(text, start, end);
  const first = lines[0] ?? "";
  const added = lines.filter((line) => line !== "").length * step.length;
  return {
    from,
    to,
    insert: lines.map((line) => (line === "" ? line : step + line)).join("\n"),
    // A selection from the start of a line goes on to begin there, with the indentation in it.
    selStart: start === from || first === "" ? start : start + step.length,
    selEnd: end + added,
  };
}

/** Takes one step of indentation from every line that the caret or the selection touches; `null` where none has any. */
export function outdentText(text: string, start: number, end: number, indent: Indent): TextEdit | null {
  const { from, to, lines } = linesOf(text, start, end);
  // A text from elsewhere may be indented the other way.
  const width = indent === "tab" ? 4 : indent;
  const cuts = lines.map((line) => {
    if (line.startsWith("\t")) return 1;
    return Math.min(line.length - line.replace(/^ +/, "").length, width);
  });
  const removed = cuts.reduce((sum, cut) => sum + cut, 0);
  if (removed === 0) return null;
  const selStart = Math.max(from, start - (cuts[0] ?? 0));
  return {
    from,
    to,
    insert: lines.map((line, i) => line.slice(cuts[i])).join("\n"),
    selStart,
    selEnd: Math.max(selStart, end - removed),
  };
}

/** A new line that begins as far in as the one that the caret leaves; `null` where that one is not indented. */
export function breakLine(text: string, start: number, end: number): TextEdit | null {
  const indentation = /^[ \t]*/.exec(text.slice(lineStart(text, start), start))?.[0] ?? "";
  if (!indentation) return null;
  const caret = start + 1 + indentation.length;
  return { from: start, to: end, insert: `\n${indentation}`, selStart: caret, selEnd: caret };
}

/** Writes over the selection of the field that has the focus. */
function write(text: string): boolean {
  if (!text) return document.execCommand("delete");
  // Chrome lays out the whole text once for every line of an `insertText`, which takes seconds for a long script. HTML
  // is one step, and a field keeps only the text of it. A page that forbids such strings throws.
  if (text.split("\n", manyLines).length === manyLines) {
    try {
      const html = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
      if (document.execCommand("insertHTML", false, html)) return true;
    } catch {}
  }
  return document.execCommand("insertText", false, text);
}

/**
 * Makes an edit in a text field as if it was typed: the field sends its `input` event, and Ctrl+Z takes the edit back in
 * one step. `false` where the field takes no text.
 */
export function applyTextEdit(field: HTMLTextAreaElement, edit: TextEdit): boolean {
  if (field.disabled || field.readOnly) return false;
  const next = field.value.slice(0, edit.from) + edit.insert + field.value.slice(edit.to);
  field.focus();
  field.setSelectionRange(edit.from, edit.to);
  // execCommand is deprecated, yet the only way to change a field and keep its undo history.
  const written = (edit.from === edit.to && !edit.insert) || write(edit.insert);
  // A field with a limit may have taken less than all.
  if (!written || (field.value !== next && field.maxLength < 0)) {
    field.setRangeText(next, 0, field.value.length, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  field.setSelectionRange(edit.selStart, edit.selEnd);
  return true;
}

/**
 * Lets Ctrl+Z take back what was written as the browser remembers it. React writes the default value of a field with a
 * `value` at every letter, which replaces a node of the page, and with each of those Chrome begins a new step: one letter.
 * The default value waits here until a form is reset. Returns what ends it.
 */
export function keepUndoSteps(field: HTMLTextAreaElement): () => void {
  const real = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "defaultValue");
  let value = field.defaultValue;
  Object.defineProperty(field, "defaultValue", {
    configurable: true,
    get: () => value,
    set: (next: string) => {
      value = next;
    },
  });
  const { form } = field;
  const write = () => real?.set?.call(field, value);
  form?.addEventListener("reset", write);
  return () => {
    form?.removeEventListener("reset", write);
    Reflect.deleteProperty(field, "defaultValue");
    write();
  };
}

// Letters of East Asia that take two columns of a monospaced text. Those outside of the first plane count as two already.
const wide = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;

/** How many columns the widest line of a monospaced text takes, as far as that can be told without drawing it. */
export function widestColumns(lines: readonly string[], tab: number): number {
  let most = 0;
  for (const line of lines) {
    // Only what could win is looked at closely.
    if (line.length * Math.max(2, tab) <= most) continue;
    let columns = 0;
    for (const [index, part] of line.split("\t").entries()) {
      if (index) columns += tab - (columns % tab);
      columns += part.length + (part.match(wide)?.length ?? 0);
    }
    most = Math.max(most, columns);
  }
  return most;
}
