import { type ComponentProps, type KeyboardEvent, useMemo, useRef } from "react";
import { highlightLines, type Language, type Token, tokenClass } from "../lib/highlight";
import { cn } from "../lib/utils";

/*
 * A field for code: a formula, a statement, a JSON document. It is a
 * textarea, so selecting, undoing, spell checkers and phones work as they do in
 * every text field; the colours are drawn under it, letter for letter. A
 * language the kit does not know brings its own `tokenize`. Tab leaves the
 * field, as it leaves every other one; Ctrl+] and Ctrl+[ indent.
 *
 *   <CodeField label="İfade" language="sql" value={sql} onValueChange={setSql} rows={8} problems={problems} />
 */

/** A stretch of the text something is wrong with, underlined. */
export type CodeProblem = { start: number; length: number; message: string };

/** Splits the tokens of the lines at the edges of the problems, so that each piece is wrong as a whole or not at all. */
function withProblems(lines: readonly Token[][], problems: readonly CodeProblem[]) {
  let offset = 0;
  return lines.map((line) => {
    const pieces = line.flatMap((token) => {
      const from = offset;
      offset += token.text.length;
      const cuts = new Set([0, token.text.length]);
      for (const { start, length } of problems)
        for (const edge of [start - from, start + Math.max(1, length) - from])
          if (edge > 0 && edge < token.text.length) cuts.add(edge);
      const sorted = [...cuts].sort((a, b) => a - b);
      return sorted.slice(1).map((end, i) => {
        const begin = sorted[i] ?? 0;
        return {
          kind: token.kind,
          text: token.text.slice(begin, end),
          problem: problems.find(
            (one) => from + begin < one.start + Math.max(1, one.length) && from + end > one.start,
          ),
        };
      });
    });
    offset += 1;
    return pieces;
  });
}

/** A multi-line field for code, coloured as it is typed. */
export function CodeField({
  value,
  onValueChange,
  label,
  language = "plain",
  tokenize,
  problems = [],
  rows = 6,
  lineNumbers = false,
  invalid,
  className,
  onKeyDown,
  ...props
}: Omit<ComponentProps<"textarea">, "value" | "onChange" | "children"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Accessible name; leave it out inside a `Field`, whose label names it. */
  label?: string;
  language?: Language;
  /** The tokens of each line, for a language the kit does not know. */
  tokenize?: (code: string) => Token[][];
  problems?: readonly CodeProblem[];
  /** The least it is high; it grows with the text up to the height `className` allows. */
  rows?: number;
  lineNumbers?: boolean;
  invalid?: boolean;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const lines = useMemo(
    () => withProblems(tokenize ? tokenize(value) : highlightLines(value, language), problems),
    [value, language, tokenize, problems],
  );
  const wrong = invalid ?? problems.length > 0;

  const indent = (e: KeyboardEvent<HTMLTextAreaElement>, out: boolean) => {
    e.preventDefault();
    const { selectionStart, selectionEnd } = e.currentTarget;
    const from = value.lastIndexOf("\n", selectionStart - 1) + 1;
    const block = value.slice(from, selectionEnd);
    const next = block
      .split("\n")
      .map((line) => (out ? line.replace(/^ {1,2}/, "") : `  ${line}`))
      .join("\n");
    onValueChange(value.slice(0, from) + next + value.slice(selectionEnd));
    const moved = next.length - block.length;
    requestAnimationFrame(() =>
      field.current?.setSelectionRange(
        Math.max(from, selectionStart + (out ? Math.max(-2, moved) : 2)),
        selectionEnd + moved,
      ),
    );
  };

  // The two layers share every measure that decides where a letter stands.
  const text = "whitespace-pre-wrap break-words px-2.5 py-2 font-mono text-base leading-relaxed md:text-sm";

  return (
    <div
      data-slot="code-field"
      data-invalid={wrong || undefined}
      className={cn(
        "relative flex max-h-96 min-h-0 w-full overflow-auto rounded-md border border-(--input-border) bg-(--input-bg) transition-[box-shadow,border-color] duration-(--duration-fast) hover:border-(--input-border-hover) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow) data-[invalid]:border-(--input-border-invalid) data-[invalid]:focus-within:shadow-(--shadow-focus-danger)",
        className,
      )}
    >
      {lineNumbers ? (
        <div
          aria-hidden
          className="shrink-0 select-none border-r bg-(--surface-muted) px-2 py-2 text-right font-mono text-base text-muted-foreground leading-relaxed md:text-sm"
        >
          {lines.map((_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the number of a line is its place.
            <div key={i}>{i + 1}</div>
          ))}
        </div>
      ) : null}
      <div className="relative grid min-w-0 flex-1">
        <pre aria-hidden className={cn(text, "pointer-events-none col-start-1 row-start-1 m-0 min-w-0")}>
          {lines.map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a line has no name but its place.
            <span key={i}>
              {line.map((piece, j) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: nor has a piece of one.
                  key={j}
                  title={piece.problem?.message}
                  className={cn(
                    tokenClass[piece.kind],
                    piece.problem &&
                      "underline decoration-(--status-danger-border) decoration-2 decoration-wavy underline-offset-4",
                  )}
                >
                  {piece.text}
                </span>
              ))}
              {"\n"}
            </span>
          ))}
        </pre>
        <textarea
          ref={field}
          aria-label={label}
          aria-invalid={wrong || undefined}
          rows={rows}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && (e.key === "]" || e.key === "[")) indent(e, e.key === "[");
            onKeyDown?.(e);
          }}
          className={cn(
            text,
            "col-start-1 row-start-1 h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-(--text-strong) outline-none selection:bg-(--surface-brand-subtle) placeholder:text-subtle",
          )}
          {...props}
        />
      </div>
    </div>
  );
}
