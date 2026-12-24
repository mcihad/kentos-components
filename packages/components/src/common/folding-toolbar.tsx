import { EllipsisIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Toolbar, ToolbarNames, ToolbarPanel } from "./toolbar";

/** Controls of a toolbar that belong together. */
export interface ToolbarPart {
  id: string;
  /** What they are for: for screen readers, and over them once they have folded. */
  label: string;
  content: ReactNode;
  /** Which part goes first where there is no room: the highest number. One without a number stays. */
  folds?: number;
  /**
   * Once folded its buttons say their names beside their icons, for what nobody guesses from a picture. In the row an icon has its
   * neighbours and its tooltip; behind the button it stands alone, and there is room.
   */
  named?: boolean;
}

/** Between two parts: the space before the line, the line, and the space after it. */
const GAP = 9;
/** The button behind which the folded parts are. */
const MORE = 40;

/**
 * The parts that have to go so that the others fit, by their ids. A part whose width nobody knows yet counts for nothing:
 * it is drawn once and measured.
 */
export function foldedParts(
  parts: readonly Pick<ToolbarPart, "id" | "folds">[],
  widths: ReadonlyMap<string, number>,
  room: number,
): string[] {
  const drawn = parts.filter(({ id }) => widths.get(id) !== 0);
  const wide = (list: typeof drawn) => list.reduce((sum, { id }) => sum + (widths.get(id) ?? 0) + GAP, -GAP);
  if (room <= 0 || wide(drawn) <= room) return [];
  const folded: string[] = [];
  const order = drawn
    .filter(({ folds }) => folds !== undefined)
    .sort((a, b) => (b.folds ?? 0) - (a.folds ?? 0));
  let left = drawn;
  for (const { id } of order) {
    folded.push(id);
    left = left.filter((part) => part.id !== id);
    if (wide(left) + GAP + MORE <= room) break;
  }
  return folded;
}

/**
 * A toolbar whose controls change with what is in hand, on one line however much there is to offer: the parts that do not
 * fit fold behind one button at its end, the least needed first. For a row of the same few buttons use `Toolbar`.
 */
export function FoldingToolbar({
  parts,
  moreLabel,
  className,
  ...props
}: Omit<ComponentProps<typeof Toolbar>, "children" | "framed"> & {
  parts: readonly ToolbarPart[];
  /** The name of the button that holds what did not fit. */
  moreLabel?: string;
}) {
  const say = useKitWords();
  const root = useRef<HTMLDivElement>(null);
  const widths = useRef(new Map<string, number>());
  const [room, setRoom] = useState(0);
  const [folded, setFolded] = useState<readonly string[]>([]);

  useLayoutEffect(() => {
    const bar = root.current;
    if (!bar) return;
    const look = () => setRoom(bar.clientWidth);
    look();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(look);
    watch.observe(bar);
    return () => watch.disconnect();
  }, []);

  // Before anything is painted: whatever is drawn is measured, and what does not fit goes. A part keeps the width it had
  // while it is folded, so that it comes back when there is room for it.
  useLayoutEffect(() => {
    for (const part of root.current?.querySelectorAll<HTMLElement>(":scope > [data-toolbar-part]") ?? [])
      widths.current.set(part.dataset.toolbarPart ?? "", part.getBoundingClientRect().width);
    const next = foldedParts(parts, widths.current, room);
    setFolded((now) => (now.length === next.length && now.every((id, at) => id === next[at]) ? now : next));
  });

  const more = parts.filter(({ id }) => folded.includes(id));
  return (
    <Toolbar
      ref={root}
      framed={false}
      // It cuts off what is too wide, so the focus ring of what stands in it is inside.
      className={cn(
        "min-w-0 flex-1 shrink gap-0 overflow-x-clip [--focus-shadow-bordered:var(--focus-shadow-inset)] [--focus-shadow:var(--focus-shadow-inset)]",
        className,
      )}
      {...props}
    >
      {parts.map(({ id, label, content }) =>
        folded.includes(id) ? null : (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics to a toolbar.
          <div
            key={id}
            role="group"
            aria-label={label}
            data-toolbar-part={id}
            // The line between two parts belongs to the later one, so that a part without controls leaves none behind.
            className="relative flex h-full shrink-0 items-center gap-0.5 empty:hidden [&:not(:empty)~&]:ml-2.25 [&:not(:empty)~&]:before:absolute [&:not(:empty)~&]:before:inset-y-1.5 [&:not(:empty)~&]:before:-left-1.25 [&:not(:empty)~&]:before:w-px [&:not(:empty)~&]:before:bg-border"
          >
            {content}
          </div>
        ),
      )}
      {more.length > 0 ? (
        <span className="ml-auto flex h-full items-center pl-1">
          <ToolbarPanel
            icon={EllipsisIcon}
            label={moreLabel ?? say("Diğer araçlar")}
            align="end"
            contentClassName="grid max-w-[min(28rem,calc(100vw-2rem))] gap-3 p-3"
          >
            {more.map(({ id, label, content, named = false }) => (
              <div key={id} className="grid justify-items-start gap-1.5 empty:hidden">
                <span className="text-muted-foreground text-xs">{label}</span>
                {/* A row that wraps has no height of its own for its controls to fill: they have that of the bar. */}
                <Toolbar
                  aria-label={label}
                  framed={false}
                  className="h-auto flex-wrap gap-0.5 *:h-[max(var(--control-h-sm),2.25rem)] md:h-auto md:*:h-(--control-h-sm)"
                >
                  <ToolbarNames.Provider value={named}>{content}</ToolbarNames.Provider>
                </Toolbar>
              </div>
            ))}
          </ToolbarPanel>
        </span>
      ) : null}
    </Toolbar>
  );
}
