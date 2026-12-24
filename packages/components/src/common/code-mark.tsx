import { InfoIcon, type LucideIcon, OctagonXIcon, TriangleAlertIcon } from "lucide-react";
import { type ComponentProps, type FocusEvent, type KeyboardEvent, useState } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

/*
 * What there is to say about a line of code: the finding of a checker, a warning before a script runs. `CodeBlock` and
 * `CodeEditor` take a list of them and draw each at the number of its line:
 *
 *   marks={[{ line: 3, tone: "warning", message: "Değişken tırnak içinde değil." }]}
 *
 * The other exports are the parts they are drawn with.
 */

export type CodeMarkTone = "info" | "warning" | "danger";

/** Something to say about a line, by the number that the line shows. */
export type CodeMark = { line: number; tone: CodeMarkTone; message: string };

/** The colour behind a marked line, and that of its edge where it has one. */
export const codeMarkLine: Record<CodeMarkTone, string> = {
  danger: "border-(--status-danger-solid) bg-(--status-danger-bg)",
  warning: "border-(--status-warning-solid) bg-(--status-warning-bg)",
  info: "border-(--status-info-solid) bg-(--status-info-bg)",
};

/** A shape and a word for each tone, so that it is not told by its colour alone; the gravest first. */
const tones: Record<CodeMarkTone, { icon: LucideIcon; label: string; ink: string }> = {
  danger: { icon: OctagonXIcon, label: "Hata", ink: "text-(--status-danger-fg)" },
  warning: { icon: TriangleAlertIcon, label: "Uyarı", ink: "text-(--status-warning-fg)" },
  info: { icon: InfoIcon, label: "Bilgi", ink: "text-(--status-info-fg)" },
};

const gravity = Object.keys(tones) as CodeMarkTone[];

/** The marks of each line from the top down, those of one line with the gravest first. */
export function marksByLine(marks: readonly CodeMark[]): Map<number, CodeMark[]> {
  const sorted = [...marks].sort(
    (a, b) => a.line - b.line || gravity.indexOf(a.tone) - gravity.indexOf(b.tone),
  );
  const lines = new Map<number, CodeMark[]>();
  for (const mark of sorted) lines.set(mark.line, [...(lines.get(mark.line) ?? []), mark]);
  return lines;
}

/**
 * Makes the marks of a box one stop of the Tab key: the arrow keys go from one to the next. Spread `box` on the element
 * around them; the mark of the line `stop` has `tabIndex={0}`, the others `-1`.
 */
export function useMarkStop(lines: readonly number[]) {
  const [last, setLast] = useState<number>();
  const stop = last !== undefined && lines.includes(last) ? last : lines[0];
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const line = e.target.closest<HTMLElement>('[data-slot="code-mark"]')?.dataset.line;
    if (line) setLast(Number(line));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const marks = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-slot="code-mark"]')];
    const at = marks.indexOf(e.target as HTMLElement);
    if (at < 0 || e.ctrlKey || e.altKey || e.metaKey) return;
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: marks.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    marks[to]?.focus();
  };
  return { stop, box: { onFocus, onKeyDown } };
}

/** With the end that a screen reader pauses at. */
const sentence = (text: string) => (/[.!?…]$/.test(text) ? text : `${text}.`);

/** Without the description that its tooltip gives it: the messages are in its name already. */
function MarkButton({ "aria-describedby": _, ...props }: ComponentProps<"button">) {
  return <button type="button" {...props} data-slot="code-mark" />;
}

/** The number of a marked line with the shape of its tone. The messages show on hover, with the focus and after a tap. */
export function CodeLineMark({
  line,
  marks,
  lineNumber = true,
  onPick,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children" | "onClick"> & {
  line: number;
  /** Those of every line (`marksByLine`): a finger reaches this one from the lines beside it that have none. */
  marks: ReadonlyMap<number, readonly CodeMark[]>;
  lineNumber?: boolean;
  /** A click or Enter: the place to go to the line. */
  onPick?: () => void;
}) {
  const say = useKitWords();
  const own = marks.get(line) ?? [];
  const tone = own[0]?.tone ?? "info";
  const { icon: Icon, ink } = tones[tone];
  return (
    <Tooltip openOnTap>
      <TooltipTrigger asChild>
        <MarkButton
          data-line={line}
          aria-label={[
            sentence(say("Satır {0}", line)),
            ...own.map((mark) => `${say(tones[mark.tone].label)}: ${sentence(mark.message)}`),
          ].join(" ")}
          onClick={(e) => {
            // A finger opens the message: there the text would cover it with the keyboard.
            if ((e.nativeEvent as PointerEvent).pointerType !== "touch") onPick?.();
          }}
          className={cn(
            // Not a part of the code: a selection leaves the number out.
            "relative flex select-none items-start border-l-2 pl-0.5 outline-none after:absolute after:inset-0 after:content-[''] focus-visible:shadow-(--focus-shadow-inset)",
            // 40px for a finger, where the lines beside it have no mark of their own.
            !marks.has(line - 1) && "after:top-[min(0px,calc((100%_-_var(--touch-min))/2))]",
            !marks.has(line + 1) && "after:bottom-[min(0px,calc((100%_-_var(--touch-min))/2))]",
            onPick ? "cursor-pointer" : "cursor-default",
            codeMarkLine[tone],
            ink,
            className,
          )}
          {...props}
        >
          {/* Beside the first line of one that is wrapped. */}
          <span className="flex h-[1lh] flex-1 items-center justify-between gap-1">
            <Icon aria-hidden className="size-3.5 shrink-0" />
            {lineNumber ? <span>{line}</span> : null}
          </span>
        </MarkButton>
      </TooltipTrigger>
      <TooltipContent align="start" className="max-w-80 text-wrap text-left font-normal leading-relaxed">
        <ul className="grid gap-1">
          {own.map((mark, index) => {
            const { icon: Sign } = tones[mark.tone];
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: two marks may say the same.
              <li key={index} className="flex items-start gap-1.5">
                <Sign aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere]">{mark.message}</span>
              </li>
            );
          })}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}
