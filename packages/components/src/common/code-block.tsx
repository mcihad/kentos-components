import { WrapTextIcon } from "lucide-react";
import { type ComponentProps, Fragment, type ReactNode, useMemo, useState } from "react";
import {
  highlightLine,
  highlightLines,
  type Language,
  type LineState,
  languageOf,
  tokenClass,
} from "../lib/highlight";
import { useScrolls } from "../lib/use-scrolls";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { CodeLineMark, type CodeMark, codeMarkLine, marksByLine, useMarkStop } from "./code-mark";
import { CopyButton, WholeWords } from "./copy-button";

/*
 * Read-only code: snippets, stack trace context, payloads. Light syntax
 * colouring (lib/highlight), line numbers that can start anywhere (a slice
 * of a file), highlighted lines, marks with a message at a line (common/code-mark),
 * an optional header with the file name, a copy button and a wrap toggle. Long
 * blocks scroll inside `maxHeight`.
 *
 *   <CodeBlock code={snippet} language="ts" />
 *   <CodeBlock code={context} filename="src/api/client.ts" startLine={40} highlight={[44]} />
 */

const noMarks: readonly CodeMark[] = [];

/** A line longer than this is coloured up to here: nobody reads the rest by its colours. */
const colouredLetters = 2000;

/** The letters of one line in the colours of its language, for a view of code that draws its lines itself. */
export function CodeText({
  text,
  language,
  state,
}: {
  text: string;
  language: Language;
  /** What the line begins in, from `lineStates`. */
  state?: LineState;
}) {
  return (
    <>
      {highlightLine(text.slice(0, colouredLetters), language, state).map((token, i) =>
        token.kind === "plain" ? (
          token.text
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: a piece of a line has no name but its place.
          <span key={i} className={tokenClass[token.kind]}>
            {token.text}
          </span>
        ),
      )}
      {text.slice(colouredLetters)}
    </>
  );
}

export function CodeBlock({
  code,
  language,
  filename,
  title,
  startLine = 1,
  highlight = [],
  marks = noMarks,
  lineNumbers = true,
  wrap: wrapProp,
  copy = true,
  maxHeight,
  actions,
  className,
  ...props
}: Omit<ComponentProps<"figure">, "title"> & {
  code: string;
  /** Defaults to the file name's extension; "plain" turns colouring off. */
  language?: Language;
  /** Shown in the header (and picks the language). */
  filename?: string;
  /** Header text when there is no file name. */
  title?: ReactNode;
  /** Number of the first line (for a slice of a file). */
  startLine?: number;
  /** Line numbers (as shown, i.e. counting from startLine) to emphasise. */
  highlight?: number[];
  /** What there is to say about lines, by the same numbers: the message shows at the number of the line. */
  marks?: readonly CodeMark[];
  lineNumbers?: boolean;
  /** Wraps long lines at their spaces; without it a toggle appears in the header. */
  wrap?: boolean;
  copy?: boolean;
  /** CSS max-height of the scrolling area, e.g. "20rem". */
  maxHeight?: string;
  /** Extra header buttons. */
  actions?: ReactNode;
}) {
  const say = useKitWords();
  const lang = language ?? languageOf(filename);
  const lines = useMemo(() => highlightLines(code.replace(/\n$/, ""), lang), [code, lang]);
  const [wrapState, setWrapState] = useState(false);
  const scroller = useScrolls();
  const wrap = wrapProp ?? wrapState;
  const marked = new Set(highlight);
  const said = useMemo(() => marksByLine(marks), [marks]);
  const { stop, box } = useMarkStop([...said.keys()]);
  const hasMarks = marks.length > 0;
  const head = filename ?? title;
  const last = startLine + lines.length - 1;
  // Without a header the copy button lies over the end of the first two lines: they scroll out from under it.
  const underButton = copy && !head && !actions;

  return (
    <figure
      data-slot="code-block"
      className={cn(
        "group/code relative min-w-0 overflow-hidden rounded-lg border bg-(--code-bg)",
        className,
      )}
      {...props}
    >
      {head || actions ? (
        <figcaption className="flex min-h-9 items-center gap-2 border-b py-1 pr-1 pl-3 text-xs">
          <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">{head}</span>
          {actions}
          {wrapProp === undefined ? (
            <button
              type="button"
              aria-pressed={wrap}
              aria-label={say("Satırları kaydır")}
              title={say("Satırları kaydır")}
              onClick={() => setWrapState((w) => !w)}
              className="touch-area relative grid size-7 place-items-center rounded-sm max-md:size-9 text-muted-foreground outline-none hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) aria-pressed:bg-(--surface-active) aria-pressed:text-foreground"
            >
              <WrapTextIcon className="size-4" />
            </button>
          ) : null}
          {copy ? <CopyButton value={code} label={say("Kodu kopyala")} /> : null}
        </figcaption>
      ) : copy ? (
        <div className="absolute top-1.5 right-1.5 z-10 rounded-md bg-(--code-bg) transition-opacity duration-(--duration-fast) pointer-fine:opacity-0 pointer-fine:group-hover/code:opacity-100 pointer-fine:group-focus-within/code:opacity-100">
          <CopyButton value={code} label={say("Kodu kopyala")} />
        </div>
      ) : null}
      {/* Only sideways: containing the vertical axis too would swallow the wheel
          of a block that has nothing to scroll, and stop the page under it. */}
      {/* Focusable while it scrolls, so a keyboard can scroll it (WCAG 2.1.1); the ring sits inside the block. */}
      <div
        ref={scroller.ref}
        {...box}
        tabIndex={scroller.scrolls ? 0 : undefined}
        className="relative overflow-auto overscroll-x-contain outline-none focus-visible:shadow-(--focus-shadow-inset)"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <pre
          className={cn(
            "min-w-full py-2.5 font-mono text-xs leading-6",
            wrap ? "wrap-anywhere whitespace-pre-wrap" : "w-max whitespace-pre",
          )}
        >
          <code>
            {lines.map((tokens, i) => {
              const n = startLine + i;
              const hl = marked.has(n);
              const own = said.get(n);
              const tone = own?.[0]?.tone;
              return (
                <span
                  // Lines are static: the index is their identity.
                  // biome-ignore lint/suspicious/noArrayIndexKey: see above.
                  key={i}
                  data-highlighted={hl || undefined}
                  className={cn(
                    // As tall as the others when it is empty, also without a number beside it.
                    "flex min-h-6",
                    // Only a line that stands out has an edge: high contrast would draw a transparent one too.
                    hl || tone ? "border-l-2" : "pl-[2px]",
                    underButton && i < 2 ? "pr-12" : "pr-4",
                    hl && "border-(--code-line-hl-border) bg-(--code-line-hl)",
                    tone && codeMarkLine[tone],
                  )}
                >
                  {own ? (
                    <span
                      // Over the number of the next line, from which a finger reaches the mark too.
                      className="sticky left-0 z-1 flex shrink-0 bg-(--code-bg)"
                      style={{ width: lineNumbers ? `calc(${String(last).length}ch + 2.5rem)` : "1.75rem" }}
                    >
                      <CodeLineMark
                        line={n}
                        marks={said}
                        lineNumber={lineNumbers}
                        tabIndex={n === stop ? 0 : -1}
                        className={cn("w-full border-l-0 pl-1", lineNumbers ? "pr-4" : "pr-2")}
                      />
                    </span>
                  ) : lineNumbers ? (
                    <span
                      aria-hidden
                      // Opaque, so code scrolled sideways passes under it.
                      className={cn(
                        "sticky left-0 shrink-0 select-none bg-(--code-bg) pr-4 pl-3 text-right text-(--code-gutter) tabular",
                        hl &&
                          "bg-[linear-gradient(var(--code-line-hl),var(--code-line-hl)),linear-gradient(var(--code-bg),var(--code-bg))] text-foreground",
                      )}
                      style={{ width: `calc(${String(last).length}ch + ${hasMarks ? "2.5rem" : "1.75rem"})` }}
                    >
                      {n}
                    </span>
                  ) : (
                    <span className={cn("shrink-0 select-none", hasMarks ? "w-7" : "w-3")} />
                  )}
                  <span className="min-w-0">
                    {tokens.length === 0 ? "\n" : null}
                    {tokens.map((t, j) => {
                      const text = wrap ? <WholeWords text={t.text} /> : t.text;
                      return (
                        // biome-ignore lint/suspicious/noArrayIndexKey: tokens are static per line.
                        <Fragment key={j}>
                          {t.kind === "plain" ? text : <span className={tokenClass[t.kind]}>{text}</span>}
                        </Fragment>
                      );
                    })}
                  </span>
                </span>
              );
            })}
          </code>
        </pre>
      </div>
    </figure>
  );
}
