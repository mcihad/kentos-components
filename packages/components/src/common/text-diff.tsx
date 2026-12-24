import { InfoIcon, UnfoldVerticalIcon } from "lucide-react";
import {
  type ComponentProps,
  type CSSProperties,
  memo,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { formatNumber } from "../lib/format";
import { type Language, type LineState, lineStates } from "../lib/highlight";
import { type DiffRow, diffLines, diffRows, type LineDiff, type LineEnd } from "../lib/text-diff";
import { useIsNarrow } from "../lib/use-mobile";
import { useScrolls } from "../lib/use-scrolls";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { CodeText } from "./code-block";

/*
 * Two versions of a text line by line: what was added, what was removed, and a few of the lines around it that stayed.
 * The others are folded under "42 satır daha". A sign and a word tell what a colour does. In one column, or with both
 * texts side by side where there is room.
 *
 *   <TextDiff before={old.script} after={script} beforeLabel="Sürüm 4" afterLabel="Sürüm 5" language="bash" />
 *
 * lib/text-diff compares; two photos: common/before-after; the fields of a record: common/audit-log.
 */

/** So many rows are drawn at first, and so many more with each press: a text may have thousands of changes. */
const rowStep = 1000;
/** The width from which on two columns have room for the usual line of code, in rem. */
const twoColumns = 56;

type Side = "before" | "after";
type Kind = "same" | "added" | "removed";
type Fold = Extract<DiffRow, { kind: "fold" }>;
/** What the lines are drawn from: `states` is what each of them begins in, for its colours. */
type Texts = { diff: LineDiff; states: Record<Side, readonly LineState[]>; language: Language };

const looks: Record<Kind, { sign: string; tint: string; ink: string }> = {
  same: { sign: "", tint: "", ink: "" },
  added: { sign: "+", tint: "bg-(--status-success-bg)", ink: "text-(--status-success-fg)" },
  removed: { sign: "−", tint: "bg-(--status-danger-bg)", ink: "text-(--status-danger-fg)" },
};

/** A line with its number: that of one text, or of both; `null` is the place of the text that does not have it. */
const Line = memo(function Line({
  kind,
  before,
  after,
  text,
  language,
  state,
}: {
  kind: Kind;
  before?: number | null;
  after?: number | null;
  text: string;
  language: Language;
  state?: LineState;
}) {
  const say = useKitWords();
  const { sign, tint, ink } = looks[kind];
  const number =
    "w-[calc(var(--digits)*1ch+1rem)] shrink-0 select-none pr-2 text-right text-(--code-gutter) tabular";
  return (
    <div className={cn("flex min-h-6 min-w-0 flex-1", tint)}>
      {[before, after].map((line, i) =>
        line === undefined ? null : (
          <span key={i ? "after" : "before"} aria-hidden className={number}>
            {line}
          </span>
        ),
      )}
      <span className={cn("w-5 shrink-0 select-none text-center", ink)}>
        <span aria-hidden>{sign}</span>
        {kind === "same" ? null : (
          <span className="sr-only">
            {kind === "added"
              ? say("Eklendi, satır {0}:", after ?? "")
              : say("Silindi, satır {0}:", before ?? "")}
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1 whitespace-pre-wrap pr-3 [overflow-wrap:anywhere] [tab-size:4]">
        {text ? <CodeText text={text} language={language} state={state} /> : "\n"}
      </span>
    </div>
  );
});

/** The focus goes to a row or a button inside of the frame, which cuts what is drawn around it. */
const focusInside = "outline-none focus-visible:shadow-(--focus-shadow-inset)";

/** One line with the numbers of both texts, or what stands in each text side by side. */
function Row({
  row,
  texts: { diff, states, language },
  isNarrow,
  ...props
}: Omit<ComponentProps<"div">, "children" | "className"> & {
  row: Exclude<DiffRow, Fold>;
  texts: Texts;
  isNarrow: boolean;
}) {
  const number = (side: Side) => {
    const index = row[side];
    return index === undefined ? null : index + 1;
  };
  const line = (side: Side, numbers: Partial<Record<Side, number | null>>) => {
    const index = row[side];
    return index === undefined ? null : (
      <Line
        kind={row.kind === "same" ? "same" : side === "after" ? "added" : "removed"}
        text={diff[side][index] ?? ""}
        language={language}
        state={states[side][index]}
        {...numbers}
      />
    );
  };
  if (isNarrow)
    return (
      <div data-slot="text-diff-row" className={cn("flex", focusInside)} {...props}>
        {line(row.before === undefined ? "after" : "before", {
          before: number("before"),
          after: number("after"),
        })}
      </div>
    );
  return (
    <div data-slot="text-diff-row" className={cn("grid grid-cols-2", focusInside)} {...props}>
      {(["before", "after"] as const).map((side) => (
        <div
          key={side}
          data-side={side}
          // A line that stayed is read once.
          aria-hidden={(side === "after" && row.kind === "same") || undefined}
          className={cn(
            "flex",
            side === "after" && "border-l",
            row[side] === undefined && "bg-(--surface-muted)/50",
          )}
        >
          {line(side, { [side]: number(side) })}
        </div>
      ))}
    </div>
  );
}

/** Lines that are not drawn, under their number. */
function FoldButton({ lines, ...props }: Omit<ComponentProps<"button">, "children"> & { lines: number }) {
  const say = useKitWords();
  return (
    <button
      type="button"
      data-slot="text-diff-fold"
      className={cn(
        "flex min-h-10 w-full cursor-pointer select-none items-center gap-2 border-y bg-(--surface-muted) px-3 text-left font-sans text-muted-foreground first:border-t-0 last:border-b-0 hover:bg-(--surface-hover) hover:text-foreground md:pointer-fine:min-h-8",
        focusInside,
      )}
      {...props}
    >
      <UnfoldVerticalIcon aria-hidden className="size-3.5 shrink-0" />
      {say("{0} satır daha", formatNumber(lines))}
    </button>
  );
}

/** What one of the texts is, with the sign that its lines carry. */
function Label({ kind, children }: { kind: Kind; children: ReactNode }) {
  const { sign, tint, ink } = looks[kind];
  return (
    <span className="flex min-w-0 items-center gap-2 font-medium">
      <span
        aria-hidden
        className={cn("grid size-4 shrink-0 place-items-center rounded-xs font-mono", tint, ink)}
      >
        {sign}
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}

/** Two versions of a text line by line, with what changed between them. */
export function TextDiff({
  before,
  after,
  beforeLabel,
  afterLabel,
  language = "plain",
  context = 3,
  columns,
  maxHeight,
  className,
  style,
  ...props
}: Omit<ComponentProps<"figure">, "children"> & {
  /** The older text. */
  before: string;
  /** The newer one. */
  after: string;
  /** What the texts are, such as "Sürüm 4" and "Sürüm 5"; "Önce" and "Sonra" by default. */
  beforeLabel?: ReactNode;
  afterLabel?: ReactNode;
  /** The colours of its letters; "plain" has none. */
  language?: Language;
  /** How many equal lines stay in sight above and below a change; `Infinity` folds none. */
  context?: number;
  /** One column, or the texts side by side. Without it the width of the box decides. */
  columns?: 1 | 2;
  /** CSS max-height of the lines, which scroll then, such as "24rem". */
  maxHeight?: string;
}) {
  const say = useKitWords();
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const scroller = useScrolls();
  const isNarrow = useIsNarrow(root, twoColumns, columns && columns === 1);
  const diff = useMemo(() => diffLines(before, after), [before, after]);
  const texts = useMemo<Texts>(() => {
    const states = (side: Side) => lineStates(diff[side], language).states;
    return { diff, states: { before: states("before"), after: states("after") }, language };
  }, [diff, language]);

  // What its reader opened belongs to these two texts, and `first` is the row that takes the focus of the button.
  const closed = { diff, opened: new Map<number, number>(), limit: rowStep, first: -1 };
  const [last, setShown] = useState(closed);
  const shown = last.diff === diff ? last : closed;
  const { opened, limit, first } = shown;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each press of a button makes another one.
  useEffect(() => {
    if (first >= 0) (list.current?.children[first] as HTMLElement | undefined)?.focus();
  }, [shown]);
  const showMore = (index: number, lines: number, fold?: Fold) => {
    const more = Math.min(lines, rowStep);
    setShown({
      diff,
      opened: fold ? new Map(opened).set(fold.part, (opened.get(fold.part) ?? 0) + more) : opened,
      limit: limit + more,
      first: index,
    });
  };

  // A selection in one of two columns takes the text of that column alone.
  const [side, setSide] = useState<Side>();

  const rows = diffRows(diff.parts, { context, columns: isNarrow ? 1 : 2, opened });
  const rest = rows.slice(limit).reduce((sum, row) => sum + (row.kind === "fold" ? row.lines : 1), 0);
  const isSame = !diff.added && !diff.removed;
  const endName = (end: LineEnd) => (end === "mixed" ? say("karışık") : end);
  const notes = [
    isSame && (diff.ends ? say("Satırlar aynı.") : say("İki metin aynı.")),
    diff.ends &&
      say("Satır sonları farklı: önce {0}, sonra {1}.", endName(diff.ends.before), endName(diff.ends.after)),
  ].filter(Boolean);

  return (
    <figure
      ref={root}
      data-slot="text-diff"
      className={cn("relative min-w-0 overflow-hidden rounded-lg border bg-(--code-bg)", className)}
      style={
        {
          "--digits": Math.max(2, String(Math.max(diff.before.length, diff.after.length)).length),
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      <figcaption
        className={cn(
          "border-b text-xs",
          isNarrow ? "flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2" : "grid grid-cols-2",
        )}
      >
        <span className={isNarrow ? "contents" : "flex items-center px-3 py-2"}>
          <Label kind="removed">{beforeLabel ?? say("Önce")}</Label>
        </span>
        <span
          className={isNarrow ? "contents" : "flex flex-wrap items-center gap-x-4 gap-y-1 border-l px-3 py-2"}
        >
          <Label kind="added">{afterLabel ?? say("Sonra")}</Label>
          {isSame ? null : (
            <span className={cn("text-muted-foreground", !isNarrow && "ml-auto")}>
              {[
                diff.added && say("{0} satır eklendi", formatNumber(diff.added)),
                diff.removed && say("{0} satır silindi", formatNumber(diff.removed)),
              ]
                .filter(Boolean)
                .join(", ")}
            </span>
          )}
        </span>
      </figcaption>
      {notes.length ? (
        <p
          className={cn(
            "flex items-start gap-2 px-3 py-2 text-muted-foreground text-xs",
            !isSame && "border-b",
          )}
        >
          <InfoIcon aria-hidden className="mt-px size-3.5 shrink-0" />
          <span>{notes.join(" ")}</span>
        </p>
      ) : null}
      {isSame ? null : (
        // Focusable while it scrolls, so a keyboard can scroll it (WCAG 2.1.1).
        <div
          ref={scroller.ref}
          tabIndex={scroller.scrolls ? 0 : undefined}
          className={cn("relative overflow-y-auto", focusInside)}
          style={maxHeight ? { maxHeight } : undefined}
        >
          <div
            ref={list}
            onPointerDown={(e) => {
              const pressed = (e.target as HTMLElement).closest<HTMLElement>("[data-side]")?.dataset.side;
              if (e.button !== 0 || !pressed || pressed === side) return;
              // What is selected in the other column reaches over this one: the browser would drag its text.
              getSelection()?.removeAllRanges();
              setSide(pressed as Side);
            }}
            className={cn(
              "font-mono text-xs leading-6",
              side === "before" && "[&_[data-side=after]]:select-none",
              side === "after" && "[&_[data-side=before]]:select-none",
            )}
          >
            {rows
              .slice(0, limit)
              .map((row, index) =>
                row.kind === "fold" ? (
                  <FoldButton
                    key={`fold ${row.part}`}
                    lines={row.lines}
                    onClick={() => showMore(index, row.lines, row)}
                  />
                ) : (
                  <Row
                    key={`${row.before ?? ""}:${row.after ?? ""}`}
                    row={row}
                    texts={texts}
                    isNarrow={isNarrow}
                    tabIndex={index === first ? -1 : undefined}
                  />
                ),
              )}
            {rest ? <FoldButton lines={rest} onClick={() => showMore(limit, rowStep)} /> : null}
          </div>
        </div>
      )}
    </figure>
  );
}
