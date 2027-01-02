import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePortalContainer } from "../lib/fullscreen";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

/*
 * The whole of a text that its place cuts with "…", in a tooltip. One of these serves a whole table
 * or list: it listens on the box around the texts, so a text needs nothing but `truncate`.
 *
 *   const box = useRef<HTMLUListElement>(null);
 *
 *   <ul ref={box}>
 *     {files.map((file) => <li key={file.id} className="truncate">{file.name}</li>)}
 *   </ul>
 *   <OverflowTip box={box} item="li" />
 */

type Box = { left: number; top: number; width: number; height: number };
type Tip = { item: HTMLElement; text: string; at: Box };

/** A pointer that only passes over the texts opens nothing. */
const openAfter = 400;
/** Time to cross from the text to its tooltip, in which another text does not take its place. */
const moveAfter = 120;

const controls = "a, button, input, select, textarea, label, summary, [role='button']";

/**
 * Whether the target stands in a part of the item that has its own tooltip for its cut text, such as a tag in a cell
 * (common/tag-badge): the item's would be a second one beside it.
 */
function hasOwnTip(target: Element, item: Element): boolean {
  const own = target.closest("[data-own-tip]");
  return own !== null && own !== item && item.contains(own);
}

// biome-ignore lint/performance/useDomNodeTextContent: a name and the badge beside it come apart only as they are drawn.
const textOf = (item: HTMLElement) => item.innerText.replace(/\s+/g, " ").trim();

/** Whether the item, or a part of it, ends in "…": a text of one line, or one of a few lines (`line-clamp`). */
function isCut(item: HTMLElement): boolean {
  return [item, ...item.querySelectorAll<HTMLElement>("*")].some((part) => {
    const isWider = part.scrollWidth > part.clientWidth;
    const isHigher = part.scrollHeight > part.clientHeight;
    if ((!isWider && !isHigher) || hasOwnTip(part, item)) return false;
    const style = getComputedStyle(part);
    return (
      (isWider && style.textOverflow === "ellipsis") || (isHigher && /^\d+$/.test(style.webkitLineClamp))
    );
  });
}

/** Where the text of the item stands on the screen, without the part that the box has scrolled away. */
function placeOf(item: HTMLElement, box: HTMLElement): Box {
  const rect = item.getBoundingClientRect();
  const view = box.getBoundingClientRect();
  const style = getComputedStyle(item);
  const px = (value: string) => Number.parseFloat(value) || 0;
  const left = Math.max(rect.left + px(style.paddingLeft), view.left);
  const right = Math.min(rect.right - px(style.paddingRight), view.right);
  const top = rect.top + px(style.paddingTop);
  const bottom = rect.bottom - px(style.paddingBottom);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/**
 * Shows the whole text of what is cut with "…" inside a box, in one tooltip for all of it: while a
 * mouse rests on it, while its link or the button around it has the keyboard's focus and, with `tap`, after a tap.
 */
export function OverflowTip({
  box,
  item,
  tap = false,
}: {
  /** The element around the texts. */
  box: RefObject<HTMLElement | null>;
  /** CSS selector of one text in the box: "td", "li". The tooltip stands at it and shows all of its text. */
  item: string;
  /** A finger's tap shows the text too: for items whose tap does nothing else. */
  tap?: boolean;
}) {
  const [tip, setTip] = useState<Tip | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const hand = useRef({ keep: () => {}, leave: () => {}, close: () => {} });

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    let timer = 0;
    // What the pointer or the focus is on, and what the tooltip shows.
    let over: HTMLElement | null = null;
    let shown: HTMLElement | null = null;
    // The last press: a finger or a mouse, and what the tooltip showed then.
    let press: { type: string; on: HTMLElement | null } = { type: "mouse", on: null };

    const find = (target: EventTarget | null): HTMLElement | null => {
      const found = target instanceof Element ? target.closest<HTMLElement>(item) : null;
      return found && node.contains(found) && !hasOwnTip(target as Element, found) ? found : null;
    };
    const wait = (run: () => void, ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run, ms);
    };
    const show = (next: HTMLElement) => {
      window.clearTimeout(timer);
      shown = next;
      setTip({ item: next, text: textOf(next), at: placeOf(next, node) });
    };
    const close = () => {
      window.clearTimeout(timer);
      shown = null;
      setTip(null);
    };
    const enter = (next: HTMLElement | null) => {
      if (next === over) return;
      over = next;
      window.clearTimeout(timer);
      if (next !== null && next === shown) return;
      if (next && isCut(next)) wait(() => show(next), shown ? moveAfter : openAfter);
      else if (shown) wait(close, moveAfter);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "touch") enter(find(event.target));
    };
    const inBubble = (target: EventTarget | null) =>
      target instanceof Node && !!bubble.current?.contains(target);
    const onLeave = (event: PointerEvent | FocusEvent) => {
      // On its way into the tooltip the pointer leaves the box after React has told of its arrival.
      if (!inBubble(event.relatedTarget)) enter(null);
    };
    /** A button around a text has the focus itself, and not its text. */
    const inside = (target: Element) =>
      target.matches(controls)
        ? [...target.querySelectorAll<HTMLElement>(item)].find(
            (text) => !hasOwnTip(text, target) && isCut(text),
          )
        : undefined;
    const onFocusIn = (event: FocusEvent) => {
      const { target } = event;
      if (target instanceof Element && target.matches(":focus-visible"))
        enter(find(target) ?? inside(target) ?? null);
    };
    const onClick = (event: MouseEvent) => {
      if (!tap || press.type !== "touch") return;
      if (event.target instanceof Element && event.target.closest(controls)) return;
      const next = find(event.target);
      // A second tap closes what the first one opened.
      if (next && next !== press.on && isCut(next)) show(next);
    };
    const onPress = (event: PointerEvent) => {
      if (inBubble(event.target)) return;
      press = { type: event.pointerType, on: shown };
      close();
    };
    const onScroll = (event: Event) => {
      if (inBubble(event.target)) return;
      over = null;
      close();
    };

    hand.current = {
      keep: () => {
        window.clearTimeout(timer);
        over = shown;
      },
      leave: () => enter(null),
      close,
    };
    node.addEventListener("pointerover", onPointer);
    // After a scroll the pointer may be on the same text as before, without entering it again.
    node.addEventListener("pointermove", onPointer);
    node.addEventListener("pointerleave", onLeave);
    node.addEventListener("focusin", onFocusIn);
    node.addEventListener("focusout", onLeave);
    node.addEventListener("click", onClick);
    document.addEventListener("pointerdown", onPress, true);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.clearTimeout(timer);
      node.removeEventListener("pointerover", onPointer);
      node.removeEventListener("pointermove", onPointer);
      node.removeEventListener("pointerleave", onLeave);
      node.removeEventListener("focusin", onFocusIn);
      node.removeEventListener("focusout", onLeave);
      node.removeEventListener("click", onClick);
      document.removeEventListener("pointerdown", onPress, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [box, item, tap]);

  // Other rows may have come under the pointer.
  useEffect(() => {
    if (tip && (!tip.item.isConnected || textOf(tip.item) !== tip.text)) hand.current.close();
  });

  if (!tip) return null;
  return (
    <Bubble
      tip={tip}
      ref={bubble}
      onClose={() => hand.current.close()}
      onPointerEnter={() => hand.current.keep()}
      onPointerLeave={() => hand.current.leave()}
    />
  );
}

function Bubble({
  tip,
  ref,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: {
  tip: Tip;
  ref: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const container = usePortalContainer();
  return createPortal(
    <TooltipProvider>
      {/* The box and the tooltip follow the pointer themselves. */}
      <Tooltip open disableHoverableContent onOpenChange={(open) => !open && onClose()}>
        <TooltipTrigger asChild>
          {/* Stands where the text is, for the tooltip to stand at. */}
          <span aria-hidden className="pointer-events-none fixed" style={tip.at} />
        </TooltipTrigger>
        <TooltipContent
          ref={ref}
          data-slot="overflow-tip"
          side="top"
          align="start"
          // Its text starts where the cut one does.
          alignOffset={-10}
          collisionPadding={8}
          className="max-w-[min(28rem,calc(100vw-1rem))] text-wrap text-left font-normal leading-relaxed"
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          <div className="relative max-h-[min(16rem,40svh)] overflow-y-auto [overflow-wrap:anywhere]">
            {tip.text}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>,
    container ?? document.body,
  );
}
