import {
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  memo,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { highlightLines, type Language, type Token, tokenClass } from "../lib/highlight";
import { ariaOn, cn } from "../lib/utils";
import { Popover, PopoverAnchor, PopoverContent } from "../ui/popover";

/*
 * A field for code: a formula, a statement, a JSON document. It is a
 * textarea, so selecting, undoing, spell checkers and phones work as they do in
 * every text field; the colours are drawn under it, letter for letter. A
 * language the kit does not know brings its own `tokenize`. Tab leaves the
 * field, as it leaves every other one; Ctrl+] and Ctrl+[ indent.
 *
 *   <CodeField label="İfade" language="sql" value={sql} onValueChange={setSql} rows={8} problems={problems} />
 *
 * With `complete` it offers how a word goes on while it is typed, and all there
 * is with Ctrl+Space: the arrows choose, Enter or Tab takes, Escape puts the
 * list away.
 */

/** One way a word may go on. */
export type CodeCompletion = {
  label: string;
  /** What is written in place of the word. */
  insert: string;
  /** Where the caret stands then, counted from the start of `insert`; behind it when it is not said. */
  caret?: number;
  icon?: ComponentType<{ className?: string }>;
  /** What it is, at the end of its row. */
  hint?: string;
  /** What it does, under the list while it is the one that Enter takes. */
  description?: string;
};

/** What there is to offer at a caret, and where the word begins that it would replace. */
export type CodeCompletions = { from: number; items: readonly CodeCompletion[] };

/** What an application may ask of the field. */
export type CodeFieldHandle = {
  focus: () => void;
  /** Writes something at the caret, or over what is selected. `caret` counts from its start. */
  insert: (text: string, caret?: number) => void;
};

/** A stretch of the text something is wrong with, underlined. */
export type CodeProblem = { start: number; length: number; message: string };

/** One list for every render: with a new one the text would be coloured again each time. */
const noProblems: readonly CodeProblem[] = [];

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

/** Every measure that decides where a letter stands: the field and the coloured text under it share them. */
const textClass =
  "whitespace-pre-wrap break-words px-2.5 py-2 font-mono text-base leading-relaxed md:text-sm";

/**
 * The number of a line, beside the first of the rows that it takes. A box without height at the start of the line, so it
 * moves no letter, drawn back over the padding of the text and the edge of the column.
 */
const numberClass =
  "before:-ml-[calc(var(--numbers-w)+0.625rem+1px)] before:block before:h-0 before:w-(--numbers-w) before:pr-2 before:text-right before:text-muted-foreground before:content-[attr(data-line)]";

/** The text in its colours. It is the most of the field, and a key elsewhere in the form leaves it as it is. */
const ColouredText = memo(function ColouredText({
  ref,
  lines,
  lineNumbers,
}: {
  ref: Ref<HTMLPreElement>;
  lines: ReturnType<typeof withProblems>;
  lineNumbers: boolean;
}) {
  return (
    <pre
      ref={ref}
      aria-hidden
      className={cn(textClass, "pointer-events-none col-start-2 row-start-1 m-0 min-w-0")}
    >
      {lines.map((line, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a line has no name but its place.
          key={i}
          data-line={lineNumbers ? i + 1 : undefined}
          className={cn("block", lineNumbers && numberClass)}
        >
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
  );
});

/** A multi-line field for code, coloured as it is typed. */
export function CodeField({
  value,
  onValueChange,
  label,
  language = "plain",
  tokenize,
  problems = noProblems,
  rows = 6,
  lineNumbers = false,
  invalid,
  complete,
  ref,
  className,
  onKeyDown,
  onBlur,
  "aria-invalid": ariaInvalid,
  ...props
}: Omit<ComponentProps<"textarea">, "value" | "onChange" | "children" | "ref"> & {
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
  /** Whether the text is wrong; without it `problems` say so, or the `aria-invalid` that a `Field` gives. */
  invalid?: boolean;
  /** How the word at the caret may go on; null for nothing. `asked` is true for Ctrl+Space, where no letter is needed. */
  complete?: (text: string, caret: number, asked: boolean) => CodeCompletions | null;
  ref?: Ref<CodeFieldHandle>;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const under = useRef<HTMLPreElement>(null);
  const list = useId();
  const [offered, setOffered] = useState<(CodeCompletions & { to: number; box: DOMRect }) | null>(null);
  const [at, setAt] = useState(0);
  const lines = useMemo(
    () => withProblems(tokenize ? tokenize(value) : highlightLines(value, language), problems),
    [value, language, tokenize, problems],
  );
  const wrong = invalid ?? (ariaOn(ariaInvalid) || problems.length > 0);

  // What waits for the next frame is about the text as it was: whatever is done meanwhile takes its place.
  const frame = useRef(0);
  const later = (run: () => void) => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(run);
  };
  const putAway = () => {
    cancelAnimationFrame(frame.current);
    setOffered(null);
  };
  const replaceRange = (from: number, to: number, text: string, caret = text.length) => {
    onValueChange(value.slice(0, from) + text + value.slice(to));
    putAway();
    // After the new text is in the field.
    later(() => {
      field.current?.focus();
      field.current?.setSelectionRange(from + caret, from + caret);
    });
  };
  // It opens with the caret after what there is: what is added from beside it goes on from there.
  useEffect(() => {
    const area = field.current;
    area?.setSelectionRange(area.value.length, area.value.length);
  }, []);

  useImperativeHandle(ref, () => ({
    focus: () => field.current?.focus(),
    insert: (text, caret) => {
      const area = field.current;
      replaceRange(area?.selectionStart ?? value.length, area?.selectionEnd ?? value.length, text, caret);
    },
  }));

  const offer = (text: string, caret: number, asked: boolean) => {
    const found = complete?.(text, caret, asked) ?? null;
    setAt(0);
    setOffered(
      found && found.items.length > 0
        ? { ...found, to: caret, box: letterAt(under.current, found.from) }
        : null,
    );
  };
  const take = (item: CodeCompletion | undefined) => {
    if (!item || !offered) return;
    // The list is a frame behind the letters: whoever types fast and presses Enter means the word as it is now.
    const caret = field.current?.selectionStart ?? offered.to;
    replaceRange(offered.from, caret < offered.from ? offered.to : caret, item.insert, item.caret);
  };
  /** Whether the list has a use for the key. */
  const choose = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!offered) return false;
    const { length } = offered.items;
    if (e.key === "ArrowDown") setAt((now) => (now + 1) % length);
    else if (e.key === "ArrowUp") setAt((now) => (now - 1 + length) % length);
    else if ((e.key === "Enter" || e.key === "Tab") && !e.shiftKey) take(offered.items[at]);
    else if (e.key === "Escape") putAway();
    else return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  };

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

  return (
    <div
      data-slot="code-field"
      data-invalid={wrong || undefined}
      className={cn(
        "relative flex max-h-96 min-h-0 w-full overflow-auto rounded-md border border-(--input-border) bg-(--input-bg) transition-[box-shadow,border-color] duration-(--duration-fast) hover:border-(--input-border-hover) focus-within:border-(--input-border-focus) focus-within:shadow-(--focus-shadow-bordered) data-[invalid]:border-(--input-border-invalid) data-[invalid]:focus-within:shadow-(--shadow-focus-danger-bordered)",
        className,
      )}
    >
      <div
        className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)]"
        // As wide as the last number.
        style={{ "--numbers-w": `calc(${String(lines.length).length}ch + 1rem)` } as CSSProperties}
      >
        {/* The column of the numbers goes on to the end of the text; each number is drawn by its line. */}
        {lineNumbers ? (
          <div
            aria-hidden
            className="row-start-1 box-content w-(--numbers-w) border-r bg-(--surface-muted) font-mono text-base md:text-sm"
          />
        ) : null}
        <ColouredText ref={under} lines={lines} lineNumbers={lineNumbers} />
        <textarea
          ref={field}
          aria-label={label}
          aria-invalid={wrong || undefined}
          rows={rows}
          value={value}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-autocomplete={complete ? "list" : undefined}
          aria-controls={offered ? list : undefined}
          aria-activedescendant={offered ? `${list}-${at}` : undefined}
          onChange={(e) => {
            onValueChange(e.target.value);
            // The letters the list is measured by are drawn after this.
            if (complete) {
              const { value: next, selectionStart } = e.target;
              later(() => offer(next, selectionStart, false));
            }
          }}
          onKeyDown={(e) => {
            if (choose(e)) return;
            if ((e.ctrlKey || e.metaKey) && (e.key === "]" || e.key === "[")) indent(e, e.key === "[");
            if (e.ctrlKey && e.key === " " && complete) {
              e.preventDefault();
              cancelAnimationFrame(frame.current);
              offer(value, e.currentTarget.selectionStart, true);
            }
            onKeyDown?.(e);
          }}
          onBlur={(e) => {
            putAway();
            onBlur?.(e);
          }}
          className={cn(
            textClass,
            "col-start-2 row-start-1 h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-(--text-strong) outline-none selection:bg-(--surface-brand-subtle) placeholder:text-subtle",
          )}
          {...props}
        />
      </div>
      {offered ? (
        <Popover open onOpenChange={(open) => !open && putAway()}>
          <PopoverAnchor virtualRef={{ current: { getBoundingClientRect: () => offered.box } }} />
          <PopoverContent
            align="start"
            className="w-80 overflow-hidden p-0"
            // The caret stays in the text; the list only shows what the keys choose.
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
          >
            <Offers items={offered.items} at={at} id={list} onPick={take} />
          </PopoverContent>
        </Popover>
      ) : null}
    </div>
  );
}

function Offers({
  items,
  at,
  id,
  onPick,
}: {
  items: readonly CodeCompletion[];
  at: number;
  id: string;
  onPick: (item: CodeCompletion) => void;
}) {
  const active = items[at];
  return (
    <>
      <div id={id} role="listbox" className="relative max-h-64 overflow-y-auto p-1">
        {items.map((item, index) => (
          // biome-ignore lint/a11y/useFocusableInteractive: the focus stays in the text, which names the active row.
          <div
            key={`${item.label} ${item.insert}`}
            ref={index === at ? (row) => row?.scrollIntoView({ block: "nearest" }) : undefined}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === at}
            // Before the field loses the focus, which would put the list away.
            onPointerDown={(e) => {
              e.preventDefault();
              onPick(item);
            }}
            className={cn(
              "flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-(--surface-hover) max-md:h-10",
              index === at && "bg-(--surface-hover)",
            )}
          >
            {item.icon ? <item.icon className="size-4 shrink-0 text-muted-foreground" /> : null}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.hint ? <span className="shrink-0 text-muted-foreground text-xs">{item.hint}</span> : null}
          </div>
        ))}
      </div>
      {active?.description ? (
        <p className="border-t px-3 py-2 text-muted-foreground text-xs">{active.description}</p>
      ) : null}
    </>
  );
}

/** Where a letter stands on the screen, asked of the coloured text, which has every letter where the field has it. */
function letterAt(text: HTMLElement | null, offset: number): DOMRect {
  if (!text) return new DOMRect();
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  let left = offset;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const { length } = node.textContent ?? "";
    if (left <= length) {
      const range = document.createRange();
      range.setStart(node, left);
      range.collapse(true);
      const rect = range.getBoundingClientRect();
      if (rect.height > 0) return rect;
      break;
    }
    left -= length;
  }
  return text.getBoundingClientRect();
}
