import { BrainIcon, ChevronDownIcon } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { formatDuration } from "../lib/format";
import { cn } from "../lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";

/**
 * A model's thinking steps above its answer, folded under one line: open
 * while it thinks ("Düşünüyor…"), folded when it is done ("42 sn düşündü").
 * The reader can open or close it at any time.
 */
export function Reasoning({
  streaming = false,
  durationSeconds,
  open: openProp,
  defaultOpen,
  onOpenChange,
  thinkingLabel = "Düşünüyor…",
  doneLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Collapsible>, "asChild"> & {
  /** Thinking is still going on: opens it and animates the line. */
  streaming?: boolean;
  /** How long it thought; shown once done. */
  durationSeconds?: number;
  thinkingLabel?: string;
  /** The line once done; by default the duration ("42 sn düşündü") or "Düşünme adımları". */
  doneLabel?: string;
}) {
  const [inner, setInner] = useState(defaultOpen ?? streaming);
  const open = openProp ?? inner;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInner(next);
    onOpenChange?.(next);
  };
  // Follow the thinking: open when it starts, fold when it ends.
  const was = useRef(streaming);
  useEffect(() => {
    if (was.current === streaming) return;
    was.current = streaming;
    if (openProp === undefined) setInner(streaming);
  }, [streaming, openProp]);

  const done =
    doneLabel ??
    (durationSeconds !== undefined
      ? `${formatDuration(Math.max(1, Math.round(durationSeconds)) * 1000)} düşündü`
      : "Düşünme adımları");

  return (
    <Collapsible
      data-slot="reasoning"
      data-streaming={streaming || undefined}
      open={open}
      onOpenChange={setOpen}
      className={cn("grid gap-1", className)}
      {...props}
    >
      <CollapsibleTrigger className="group -ms-2 inline-flex h-[max(var(--control-h-sm),2.25rem)] w-fit items-center gap-1.5 rounded-md px-2 text-muted-foreground text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:h-(--control-h-sm)">
        <BrainIcon aria-hidden className="size-4 shrink-0" />
        <span className={cn(streaming && "motion-safe:animate-pulse")}>
          {streaming ? thinkingLabel : done}
        </span>
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 transition-transform duration-(--duration-fast) group-data-[state=open]:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent
        data-slot="reasoning-content"
        className="whitespace-pre-wrap border-(--border-subtle) border-s-2 ps-3 text-muted-foreground text-sm leading-6"
      >
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
