import {
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  memo,
  type Ref,
  type RefObject,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  highlightLine,
  type Language,
  type LineState,
  type LineStates,
  lineStates,
  tokenClass,
} from "../lib/highlight";
import {
  applyTextEdit,
  breakLine,
  type Indent,
  indentText,
  keepUndoSteps,
  outdentText,
  type TextEdit,
  widestColumns,
} from "../lib/text-edit";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { CodeLineMark, type CodeMark, codeMarkLine, marksByLine, useMarkStop } from "./code-mark";
import { CopyButton } from "./copy-button";

/*
 * A field in which people write code: a script, a configuration file. It is a textarea, so typing, undo, selecting,
 * screen readers and phones work as in every text field; its letters are transparent, and the coloured ones stand
 * behind them.
 *
 *   <Field label="Betik">
 *     <CodeEditor language="bash" value={script} onValueChange={setScript} marks={findings} />
 *   </Field>
 *
 * One box scrolls the text, its colours and the line numbers together: the textarea is as large as what is in it and
 * never scrolls itself, so nothing can drift apart. Lines do not wrap. Only those in sight are drawn, so a script of
 * thousands of lines is as quick to write in as one of ten.
 *
 * Tab indents here, so it does not leave the field: Escape gives it back for the next press.
 */

/** What an application may ask of the editor. */
export type CodeEditorHandle = {
  focus: () => void;
  /**
   * Brings a line into sight, in the field and on the page, and puts the caret there; with `focus: false` it only shows
   * it. Counted from 1.
   */
  showLine: (line: number, options?: { focus?: boolean }) => void;
};

/** Every measure that decides where a letter stands: the field and the colours behind it share them. */
const letters =
  "m-0 border-0 whitespace-pre font-mono text-base leading-6 tracking-normal [tab-size:4] [text-rendering:auto] [word-spacing:0px] md:text-sm md:leading-5.5";
/** As in `letters`. */
const tabSize = 4;

/** Lines drawn above and below those in sight. */
const spare = 24;
/**
 * From so many lines on the field grows wider by so many columns at once: each time the browser lays out all of its lines
 * again, which would be at every letter that makes the longest one longer.
 */
const manyLines = 1000;
const widthStep = 32;
/** A line longer than this is coloured up to here: nobody reads the rest by its colours. */
const colouredLetters = 2000;
/**
 * The height of a line is measured on this many. Browsers round every line, at 110% for example, and tell a height in
 * steps of a 64th of a pixel: too coarse to count thousands of lines by a few.
 */
const rulerLines = 1000;
const rulerText = "0\n".repeat(rulerLines - 1).concat("0");

/** Where line `index` begins, from the top of the text: near enough for what stands behind a line, not for its letters. */
const topOf = (index: number) => `calc(0.5rem + var(--line-h) * ${index})`;

/** The lines above those that are drawn, empty: the browser rounds them as it does in the field. */
const Above = memo(function Above({ lines }: { lines: number }) {
  return lines ? <div>{"\n".repeat(lines)}</div> : null;
});

/** The lines in sight with some around them, and how high one really is: 0 until it is measured. */
type Sight = { pitch: number; first: number; last: number };

/** What to draw in a box that is scrolled where it is now; the same as before while that is still enough. */
function lookAt(box: HTMLElement, pitch: number, now: Sight): Sight {
  const first = Math.floor(box.scrollTop / pitch);
  const last = first + Math.ceil(box.clientHeight / pitch);
  const enough = now.first <= Math.max(0, first - spare / 2) && now.last >= last + spare / 2;
  if (enough && now.pitch === pitch) return now;
  return { pitch, first: Math.max(0, first - spare), last: last + spare };
}

function useSight(
  box: RefObject<HTMLElement | null>,
  ruler: RefObject<HTMLElement | null>,
  count: number,
): Sight {
  const [sight, setSight] = useState<Sight>({ pitch: 0, first: 0, last: 2 * spare });
  const pitch = useRef(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !ruler.current || typeof ResizeObserver === "undefined") return;
    // At once: a later drawing would leave the box without colours for a frame after a long jump.
    const look = () => {
      if (pitch.current) flushSync(() => setSight((now) => lookAt(el, pitch.current, now)));
    };
    const watch = new ResizeObserver((entries) => {
      // Its layout size, which a dialog that is still growing into place does not change.
      for (const { target, contentRect } of entries)
        if (target === ruler.current && contentRect.height) pitch.current = contentRect.height / rulerLines;
      look();
    });
    watch.observe(ruler.current);
    watch.observe(el);
    el.addEventListener("scroll", look, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener("scroll", look);
    };
  }, [box, ruler]);
  // A shorter text may end above what was in sight.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another number of lines moves them.
  useLayoutEffect(() => {
    const el = box.current;
    if (el && pitch.current) setSight((now) => lookAt(el, pitch.current, now));
  }, [box, count]);
  return sight;
}

const ColouredLine = memo(function ColouredLine({
  text,
  language,
  state,
}: {
  text: string;
  language: Language;
  state: LineState | undefined;
}) {
  const coloured = text.slice(0, colouredLetters);
  return (
    <div>
      {highlightLine(coloured, language, state).map((token, i) =>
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
      {"\n"}
    </div>
  );
});

/** The marks at the line numbers. All of them are there, also out of sight, so the arrow keys reach every one. */
const Marks = memo(function Marks({
  lines,
  lineNumbers,
  onPick,
}: {
  lines: ReadonlyMap<number, readonly CodeMark[]>;
  lineNumbers: boolean;
  onPick: (line: number) => void;
}) {
  const say = useKitWords();
  const { stop, box } = useMarkStop([...lines.keys()]);
  if (!lines.size) return null;
  return (
    <div role="toolbar" aria-orientation="vertical" aria-label={say("İşaretli satırlar")} {...box}>
      {[...lines].map(([line, marks]) => (
        <CodeLineMark
          key={line}
          line={line}
          marks={marks}
          lineNumber={lineNumbers}
          onPick={() => onPick(line)}
          tabIndex={line === stop ? 0 : -1}
          className="absolute inset-x-0 h-(--line-h) pr-2"
          style={{ top: topOf(line - 1) }}
        />
      ))}
    </div>
  );
});

/** A multi-line field for code: coloured, with line numbers and marks, long lines unbroken. Other props go to the textarea. */
export function CodeEditor({
  value,
  onValueChange,
  language = "plain",
  marks,
  indent = 2,
  minRows = 6,
  maxRows = 24,
  height,
  lineNumbers = true,
  copy = true,
  ref,
  className,
  style,
  "aria-describedby": describedBy,
  onKeyDown,
  onFocus,
  onBlur,
  onPointerDown,
  ...props
}: Omit<
  ComponentProps<"textarea">,
  "value" | "defaultValue" | "onChange" | "children" | "ref" | "rows" | "cols" | "wrap"
> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Its colours; "plain" has none. */
  language?: Language;
  /** What there is to say about lines. Give an empty list while there is nothing, so that the text does not move when there is. */
  marks?: readonly CodeMark[];
  /** What Tab inserts: so many spaces, or a tab. */
  indent?: Indent;
  /** The height to start with, in lines. */
  minRows?: number;
  /** Stops growing here and scrolls instead; it never takes more than three quarters of the window. */
  maxRows?: number;
  /** A fixed height in place of one that grows, such as "24rem". */
  height?: string;
  lineNumbers?: boolean;
  copy?: boolean;
  ref?: Ref<CodeEditorHandle>;
}) {
  const say = useKitWords();
  const hint = useId();
  const box = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const ruler = useRef<HTMLPreElement>(null);
  const goal = useRef<HTMLPreElement>(null);

  // A textarea knows only \n: with another line end React would write the text again at every drawing, and lose the caret.
  const text = value.includes("\r") ? value.replace(/\r\n?/g, "\n") : value;
  const lines = useMemo(() => text.split("\n"), [text]);
  const { pitch, first, last } = useSight(box, ruler, lines.length);
  const read = useRef<LineStates>(undefined);
  const states = useMemo(() => {
    read.current = lineStates(lines, language, read.current);
    return read.current.states;
  }, [lines, language]);
  const marked = useMemo(
    () => new Map([...marksByLine(marks ?? [])].filter(([line]) => line >= 1 && line <= lines.length)),
    [marks, lines.length],
  );

  useLayoutEffect(() => (field.current ? keepUndoSteps(field.current) : undefined), []);

  /** Brings a letter into sight. A field does not say where it draws one, so the text before it is drawn once more. */
  const reveal = (at: number, block: ScrollLogicalPosition) => {
    const before = goal.current?.firstChild;
    if (!goal.current || !before) return;
    const above = text.slice(0, at).split("\n");
    goal.current.style.top = topOf(above.length - 1);
    before.nodeValue = above.at(-1) ?? "";
    goal.current.lastElementChild?.scrollIntoView({ block, inline: "nearest" });
  };

  // The widest line decides how wide the field is. Letters of another font than the code's may be wider than they are
  // counted: then the field itself tells.
  const widest = useMemo(() => widestColumns(lines, tabSize), [lines]);
  const step = lines.length < manyLines ? 1 : widthStep;
  const columns = Math.ceil(widest / step) * step;
  const [more, setMore] = useState({ than: -1, width: 0 });
  const pasted = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: measured again for another text, also in the same width.
  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    if (area.scrollWidth > area.clientWidth + 1 && area.scrollWidth > more.width) {
      setMore({ than: columns, width: area.scrollWidth });
      return;
    }
    // The browser went to the caret before the field had room for so much.
    if (pasted.current && area.selectionStart === area.selectionEnd) reveal(area.selectionStart, "nearest");
    pasted.current = false;
  }, [text, columns, pitch, more]);

  // Tab indents until Escape gives it back; "asked" while the way out is shown to somebody who came with the keyboard.
  const captures = !props.readOnly && !props.disabled;
  const [tab, setTab] = useState<"indents" | "asked" | "leaves">("indents");
  const arrived = useRef(false);
  const leaves = !captures || tab === "leaves";

  const edit = (make: (text: string, start: number, end: number) => TextEdit | null): boolean => {
    const area = field.current;
    const made = area && make(area.value, area.selectionStart, area.selectionEnd);
    return made ? applyTextEdit(area, made) : false;
  };

  // A dialog closes on Escape before the field hears of it (Radix listens on the document while capturing).
  useEffect(() => {
    if (leaves) return;
    const release = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.target !== field.current || e.isComposing) return;
      e.preventDefault();
      setTab("leaves");
    };
    window.addEventListener("keydown", release, true);
    return () => window.removeEventListener("keydown", release, true);
  }, [leaves]);

  // The event and not the key: on a phone there may be none.
  useEffect(() => {
    const area = field.current;
    const enter = (e: InputEvent) => {
      if (e.isComposing || (e.inputType !== "insertLineBreak" && e.inputType !== "insertParagraph")) return;
      const made = area && breakLine(area.value, area.selectionStart, area.selectionEnd);
      if (made && applyTextEdit(area, made)) e.preventDefault();
    };
    area?.addEventListener("beforeinput", enter);
    return () => area?.removeEventListener("beforeinput", enter);
  }, []);

  const keys = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(e);
    if (e.key === "Shift" || e.key === "Escape") return;
    const came = arrived.current;
    arrived.current = false;
    if (e.key !== "Tab") {
      setTab("indents");
      return;
    }
    if (leaves || e.defaultPrevented || e.nativeEvent.isComposing || e.ctrlKey || e.altKey || e.metaKey)
      return;
    e.preventDefault();
    if (came) setTab("asked");
    edit((now, start, end) => (e.shiftKey ? outdentText : indentText)(now, start, end, indent));
  };

  const showLine = (line: number, { focus = true }: { focus?: boolean } = {}) => {
    const index = Math.min(Math.max(1, Math.trunc(line)), lines.length) - 1;
    const start = lines.slice(0, index).reduce((sum, one) => sum + one.length + 1, 0);
    const at = start + (/^[ \t]*/.exec(lines[index] ?? "")?.[0].length ?? 0);
    reveal(at, "center");
    if (!focus) return;
    field.current?.focus({ preventScroll: true });
    field.current?.setSelectionRange(at, at);
  };
  useImperativeHandle(ref, () => ({ focus: () => field.current?.focus(), showLine }));
  // The marks stay as they are while somebody writes.
  const show = useRef(showLine);
  useLayoutEffect(() => {
    show.current = showLine;
  });
  const [pick] = useState(() => (line: number) => show.current(line));

  const digits = Math.max(2, String(lines.length).length);
  const gutter = lineNumbers || marks !== undefined;
  const drawn = lines.slice(first, last + 1);
  return (
    <div
      data-slot="code-editor"
      className={cn(
        "group/editor relative isolate flex max-h-(--editor-max) min-h-(--editor-min) w-full min-w-0 flex-col overflow-clip rounded-md border border-(--input-border) bg-(--input-bg) font-mono text-base leading-6 transition-[box-shadow,border-color] duration-(--duration-fast) hover:border-(--input-border-hover) md:text-sm md:leading-5.5",
        "has-[textarea:focus-visible]:border-(--input-border-focus) has-[textarea:focus-visible]:shadow-(--focus-shadow)",
        "has-[textarea[aria-invalid=true]]:border-(--input-border-invalid) has-[textarea[aria-invalid=true]]:bg-(--input-bg-invalid) has-[textarea[aria-invalid=true]:focus-visible]:shadow-(--shadow-focus-danger)",
        props.disabled && "bg-(--surface-muted) opacity-70",
        className,
      )}
      style={
        {
          "--editor-min": height ?? `calc(${minRows}lh + 1rem + 2px)`,
          "--editor-max": height ?? `min(calc(${maxRows}lh + 1rem + 2px), 75dvh)`,
          "--line-h": pitch ? `${pitch}px` : "1lh",
          "--gutter": gutter
            ? `calc(${lineNumbers ? `${digits}ch` : "0ch"} + ${marks ? "1.875rem" : "1rem"})`
            : "0rem",
          ...style,
        } as CSSProperties
      }
    >
      {/* The caret stays clear of the numbers and of the copy button: the browser keeps to this room as it follows it. */}
      <div
        ref={box}
        data-slot="code-editor-box"
        className="flex min-h-0 flex-1 overflow-auto overscroll-x-contain contain-inline-size [scroll-padding:0.5rem_2.5rem_0.5rem_calc(var(--gutter)_+_0.5rem)]"
      >
        <div
          className="flex w-max min-w-full shrink-0"
          // One line more than there are, so that the browser finds room for the next one as it is begun.
          style={{ minHeight: `calc(var(--line-h) * ${lines.length + 1} + 1rem)` }}
        >
          {gutter ? (
            <div
              data-slot="code-editor-gutter"
              className="sticky left-0 z-10 w-(--gutter) shrink-0 select-none overflow-clip border-r bg-(--surface-muted) text-right text-muted-foreground tabular"
            >
              {lineNumbers ? (
                <pre aria-hidden className={cn(letters, "absolute top-2 right-2")}>
                  <Above lines={first} />
                  {drawn.map((_, i) => first + i + 1).join("\n")}
                </pre>
              ) : null}
              <Marks lines={marked} lineNumbers={lineNumbers} onPick={pick} />
            </div>
          ) : null}
          <div
            className="relative flex-1"
            // With the room before and after the letters; the field tells its width without the second.
            style={{
              minWidth:
                more.than === columns ? `calc(${more.width}px + 2.5rem)` : `calc(${columns}ch + 3rem)`,
            }}
          >
            {/* Behind the letters, cut at the edges: what is drawn here never makes the field larger. */}
            <div className="absolute inset-0 overflow-clip">
              {[...marked].map(([line, [mark]]) => (
                <div
                  key={line}
                  className={cn("absolute inset-x-0 h-(--line-h)", codeMarkLine[mark?.tone ?? "info"])}
                  style={{ top: topOf(line - 1) }}
                />
              ))}
              <pre ref={goal} aria-hidden className={cn(letters, "invisible absolute left-2")}>
                {" "}
                <span className="inline-block h-(--line-h) w-px align-top" />
              </pre>
              {/* Drawn only: a search in the page and a screen reader find the text in the field. Colours without italics,
                  whose letters could be of another width. */}
              <pre
                inert
                aria-hidden
                translate="no"
                data-slot="code-editor-colours"
                className={cn(
                  letters,
                  "pointer-events-none absolute top-2 left-2 text-foreground forced-colors:hidden [&_span]:not-italic",
                )}
              >
                <Above lines={first} />
                {drawn.map((line, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a line has no name but its place.
                  <ColouredLine key={first + i} text={line} language={language} state={states[first + i]} />
                ))}
              </pre>
            </div>
            <textarea
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              {...props}
              ref={field}
              value={text}
              wrap="off"
              aria-describedby={[describedBy, captures && hint].filter(Boolean).join(" ") || undefined}
              // For a panel around it that closes on Escape too (common/side-panel).
              data-own-escape={leaves ? undefined : ""}
              onChange={(e) => {
                pasted.current = e.target.value.length > text.length + 1;
                onValueChange(e.target.value);
              }}
              onKeyDown={keys}
              onPointerDown={(e) => {
                arrived.current = false;
                setTab("indents");
                onPointerDown?.(e);
              }}
              onFocus={(e) => {
                arrived.current = true;
                onFocus?.(e);
              }}
              onBlur={(e) => {
                setTab("indents");
                onBlur?.(e);
              }}
              onScroll={(e) => {
                // It has room for all of its text: whatever scrolls it would tear it from its colours.
                e.currentTarget.scrollTo(0, 0);
              }}
              className={cn(
                letters,
                "absolute inset-0 size-full resize-none overflow-hidden rounded-none bg-transparent py-2 pr-10 pl-2 text-transparent caret-(--text-strong) outline-none placeholder:text-subtle disabled:cursor-not-allowed",
              )}
            />
          </div>
        </div>
      </div>
      <div aria-hidden className="invisible absolute size-0 overflow-hidden">
        <pre ref={ruler} className={letters}>
          {rulerText}
        </pre>
      </div>
      {copy ? (
        // As high as a line, so that it covers the end of the first and cuts no letters of the second.
        <div className="absolute top-2 right-2 z-20 transition-opacity duration-(--duration-fast) md:right-4 pointer-fine:opacity-0 pointer-fine:group-hover/editor:opacity-100 pointer-fine:group-focus-within/editor:opacity-100">
          <CopyButton
            value={value}
            label={say("Kodu kopyala")}
            className="size-6 rounded-sm border-border bg-(--surface-card) md:size-5.5"
          />
        </div>
      ) : null}
      <p role="status" className="absolute right-2 bottom-2 z-20 font-sans text-xs leading-normal">
        {captures && tab !== "indents" ? (
          <span className="block rounded-md border bg-(--surface-card) px-2 py-1 shadow-(--shadow-sm)">
            {tab === "leaves" ? say("Tab şimdi alandan çıkar.") : say("Alandan çıkmak için Esc, sonra Tab.")}
          </span>
        ) : null}
      </p>
      {captures ? (
        <span id={hint} className="sr-only">
          {say("Tab girinti ekler, Shift+Tab geri alır. Alandan çıkmak için önce Esc'ye, sonra Tab'a basın.")}
        </span>
      ) : null}
    </div>
  );
}
