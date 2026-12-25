import { ArrowDownIcon } from "lucide-react";
import { type ComponentProps, useCallback } from "react";
import { useScrolls } from "../lib/use-scrolls";
import { useStickToBottom } from "../lib/use-stick-to-bottom";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";

/**
 * The scrolling column of a chat: follows the newest message while an answer
 * streams, stops following when the reader scrolls up, and offers a button
 * back to the end. Give it a height (a flex column with `min-h-0`, or
 * `h-*`); put `ChatMessage`s inside and the `PromptInput` under it.
 */
export function ChatThread({
  label = "Konuşma",
  jumpLabel = "En son mesaja git",
  contentClassName,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  /** The conversation's accessible name. */
  label?: string;
  jumpLabel?: string;
  /** Classes for the inner column (width, gaps, padding). */
  contentClassName?: string;
}) {
  const scroll = useScrolls();
  const stick = useStickToBottom();
  const { ref: scrollRef } = scroll;
  const { ref: stickRef, scrollToBottom } = stick;
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      scrollRef(el);
      stickRef(el);
    },
    [scrollRef, stickRef],
  );
  return (
    <div data-slot="chat-thread" className={cn("relative min-h-0", className)} {...props}>
      <div
        ref={ref}
        role="log"
        aria-label={label}
        tabIndex={scroll.scrolls ? 0 : undefined}
        className="relative h-full overflow-y-auto overscroll-contain outline-none focus-visible:shadow-(--focus-shadow-inset)"
      >
        <div
          data-slot="chat-thread-content"
          className={cn("mx-auto grid w-full max-w-3xl gap-6 px-4 py-4 md:px-6", contentClassName)}
        >
          {children}
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={jumpLabel}
        tabIndex={stick.atBottom ? -1 : undefined}
        aria-hidden={stick.atBottom || undefined}
        onClick={() => scrollToBottom("smooth")}
        className={cn(
          "absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-card shadow-(--shadow-lg) transition-opacity duration-(--duration-base)",
          stick.atBottom && "pointer-events-none opacity-0",
        )}
      >
        <ArrowDownIcon aria-hidden />
      </Button>
    </div>
  );
}
