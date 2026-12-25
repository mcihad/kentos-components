import { PlusIcon } from "lucide-react";
import { Slot } from "radix-ui";
import { type ComponentProps, type ComponentType, type RefObject, useEffect, useState } from "react";
import { cn, switchedOff } from "../lib/utils";

/**
 * Floating action button: the main action of a phone screen, in the thumb's
 * reach. Extended FABs carry a label next to the icon. It pops in, shrinks
 * under the finger and slides away while hidden (transform and opacity only).
 * Position it with className (e.g. "fixed right-4 bottom-4"). With asChild
 * it renders its child element instead (a link), which `disabled` switches
 * off too.
 */
export function Fab({
  icon: Icon = PlusIcon,
  label,
  extended = false,
  hidden = false,
  asChild = false,
  disabled,
  className,
  children,
  ...props
}: ComponentProps<"button"> & {
  icon?: ComponentType<{ className?: string }>;
  /** Visible text when extended, otherwise the accessible name. */
  label: string;
  extended?: boolean;
  /** Slides the button out, e.g. while the page scrolls down. */
  hidden?: boolean;
  /** Render the child element (a link) as the button. */
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      type={asChild ? undefined : "button"}
      data-slot="fab"
      data-hidden={hidden || undefined}
      aria-label={extended ? undefined : label}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cn(
        "kentos-fab inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground shadow-(--shadow-lg) outline-none hover:bg-(--brand-bg-hover) focus-visible:shadow-(--focus-shadow) [&_svg]:size-6",
        // Off, it is pale by its colours and not half transparent: it floats over the text of the page.
        "disabled:pointer-events-none disabled:bg-(--surface-active) disabled:text-muted-foreground aria-disabled:bg-(--surface-active) aria-disabled:text-muted-foreground aria-disabled:opacity-100 forced-colors:aria-disabled:text-[GrayText] data-hidden:opacity-0",
        extended ? "pr-5 pl-4 font-semibold text-md" : "w-14",
        asChild && disabled && "pointer-events-none",
        className,
      )}
      {...props}
      {...(asChild ? disabled && switchedOff : { disabled })}
    >
      <Icon />
      <Slot.Slottable>{children}</Slot.Slottable>
      {extended ? label : null}
    </Comp>
  );
}

function scrollParent(el: HTMLElement | null): HTMLElement | Window {
  for (let node = el?.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === "auto" || overflow === "scroll") return node;
  }
  return window;
}

// Scroll positions are fractional on phones: this close to the end is the end.
const END_SLACK = 4;

/**
 * Whether the button is hidden once the page has scrolled from `last` to
 * `y`, `max` being as far as it scrolls: hidden going down past the first
 * 48px, shown going up. With `showAtEnd` it is also shown at the end, where
 * a page that keeps room for it below the content leaves it nothing to
 * cover. null: the move is too small to decide on.
 */
export function hiddenAfterScroll(last: number, y: number, max: number, showAtEnd = false): boolean | null {
  if (showAtEnd && y >= max - END_SLACK) return false;
  const delta = y - last;
  if (Math.abs(delta) < 6) return null;
  return delta > 0 && y > 48;
}

/**
 * True while the user scrolls down (past the first 48px), false as soon as
 * they scroll up: hides a FAB that would cover content being read. Watches
 * the nearest scrolling ancestor of ref, or the window. `showAtEnd` brings
 * it back at the end of the scroll, for a page that keeps room for it there:
 * hidden, that room reads as an empty band under the content. A button that
 * the keyboard is on does not hide.
 */
export function useHideOnScroll(
  ref: RefObject<HTMLElement | null>,
  { showAtEnd = false }: { showAtEnd?: boolean } = {},
): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const target = scrollParent(ref.current);
    const position = () => (target instanceof Window ? window.scrollY : target.scrollTop);
    const furthest = () =>
      target instanceof Window
        ? (document.scrollingElement ?? document.documentElement).scrollHeight - window.innerHeight
        : target.scrollHeight - target.clientHeight;
    let last = position();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = position();
        const next = hiddenAfterScroll(last, y, furthest(), showAtEnd);
        if (next === null) return;
        // The button that the keyboard is on stays, or nothing would show where the keyboard is.
        setHidden(next && !document.activeElement?.matches(".kentos-fab:focus-visible"));
        last = y;
      });
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      target.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, showAtEnd]);
  return hidden;
}
