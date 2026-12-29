import { PlusIcon } from "lucide-react";
import { Slot } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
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
  /** Slides the button out, e.g. while the page scrolls down. The keyboard and a screen reader still reach it, and it comes back to them. */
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
      className={cn(
        "kentos-fab inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary text-primary-foreground shadow-(--shadow-lg) outline-none hover:bg-(--brand-bg-hover) focus-visible:shadow-(--focus-shadow) [&_svg]:size-6",
        // Off, it is pale by its colours and not half transparent: it floats over the text of the page.
        "disabled:pointer-events-none disabled:bg-(--surface-active) disabled:text-muted-foreground aria-disabled:bg-(--surface-active) aria-disabled:text-muted-foreground aria-disabled:opacity-100 forced-colors:aria-disabled:text-[GrayText] data-hidden:not-focus-visible:opacity-0",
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
// A page that scrolls less than this does not hide the button: nobody would know why it went.
const SHORTEST_SCROLL = 12;

/**
 * Whether the button is hidden once the page has scrolled from `last` to
 * `y`, `max` being as far as it scrolls: hidden going down past the first
 * 48px and at the end, where it would cover the last row, and shown going up.
 * null: the move is too small to decide on.
 */
export function hiddenAfterScroll(last: number, y: number, max: number): boolean | null {
  if (y > last && y >= max - END_SLACK && max >= SHORTEST_SCROLL) return true;
  const delta = y - last;
  if (Math.abs(delta) < 6) return null;
  return delta > 0 && y > 48;
}

/**
 * True while the user scrolls down (past the first 48px) and at the end of
 * the page, false as soon as they scroll up: hides a FAB that would cover
 * content being read. Watches the nearest scrolling ancestor of ref, or the
 * window. A button that the keyboard is on does not hide.
 */
export function useHideOnScroll(ref: RefObject<HTMLElement | null>): boolean {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const target = scrollParent(ref.current);
    const furthest = () =>
      target instanceof Window
        ? (document.scrollingElement ?? document.documentElement).scrollHeight - window.innerHeight
        : target.scrollHeight - target.clientHeight;
    // A phone lets the page swing past its ends and back, which is no scrolling up.
    const position = () => {
      const y = target instanceof Window ? window.scrollY : target.scrollTop;
      return Math.max(0, Math.min(y, furthest()));
    };
    let last = position();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = position();
        const next = hiddenAfterScroll(last, y, furthest());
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
  }, [ref]);
  return hidden;
}

// How far up the button of a page reaches, with a gap above it as wide as the one below: 16px, its 56px, and 16px. PageWrapper
// writes the same as 5.5rem, and the 24px that a page ends with anyway as 1.5rem.
const REACH = 88;
const PAGE_END = 24;

/**
 * Whether a page keeps room for its floating button below the content, which
 * ends at `end` in a window of the height `view`: only where the button covers
 * the last row and the page scrolls too little to hide it. A long page ends
 * with its last row, and a short one leaves the button free anyway.
 */
export function needsFabRoom(end: number, view: number): boolean {
  return view - end < REACH && end + PAGE_END - view < SHORTEST_SCROLL;
}

/** What of an element has a box: its children, and those of a wrapper that has none (`display: contents`). */
const boxesIn = (element: Element): Element[] =>
  [...element.children].flatMap((child) =>
    getComputedStyle(child).display === "contents" ? boxesIn(child) : [child],
  );

/**
 * Whether the page needs room for the button in the strip that `ref` names,
 * see needsFabRoom. It measures the element before the strip, the body of the
 * page, without the room itself, so the answer does not change back and forth.
 */
export function useFabRoom(ref: RefObject<HTMLElement | null>): boolean {
  const [needed, setNeeded] = useState(false);
  useLayoutEffect(() => {
    const strip = ref.current;
    const body = strip?.previousElementSibling;
    if (!strip || !body) return;
    const target = scrollParent(strip);
    const root = target instanceof Window ? document.documentElement : target;
    const measure = () => {
      const bottoms = boxesIn(body).map((box) => box.getBoundingClientRect().bottom);
      // Where the content begins, inside a border of the box that scrolls.
      const start =
        root.getBoundingClientRect().top + root.clientTop - (target instanceof Window ? 0 : root.scrollTop);
      // The strip rises above a footer and the lower edge of a phone. The height of the root does not change while the
      // browser of a phone folds its bars away.
      const view = root.clientHeight - (Number.parseFloat(getComputedStyle(strip).bottom) || 0);
      setNeeded(needsFabRoom(Math.max(0, ...bottoms.map((bottom) => bottom - start)), view));
    };
    // In the next frame, because the room changes the size of the body that it watches.
    let frame = 0;
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    const watch = () => {
      sizes.disconnect();
      for (const box of [root, body, ...boxesIn(body)]) sizes.observe(box);
    };
    const changes = new MutationObserver(watch);
    changes.observe(body, { childList: true, subtree: true });
    measure();
    watch();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
    };
  }, [ref]);
  return needed;
}
