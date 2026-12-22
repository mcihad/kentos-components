import { XIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { placeTourCard, type TourSide } from "../lib/tour";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";

/*
 * Shows a new user around a screen: dims it, lights one thing at a time and
 * says what it is for. A card beside the thing on desktop, at the bottom (or
 * top) of the screen on phones. `useTour` (lib/tour) opens it the first time.
 *
 *   const tour = useTour("basvuru-turu");
 *   <Tour {...tour} steps={[
 *     { title: "Hoş geldiniz", text: "Ekranı bir dakikada tanıyalım." },
 *     { target: "[data-tour=ara]", title: "Arama", text: "Ad, sicil ya da kayıt no ile arayın." },
 *   ]} />
 */

/** One stop of a `Tour`. */
export type TourStep = {
  title: string;
  text: ReactNode;
  /** What it is about: a CSS selector or a function. Without one the card stands in the middle. */
  target?: string | (() => Element | null);
  /** Where the card stands on desktop, if there is room. */
  side?: TourSide;
};

/** Pixels of light around the target. */
const halo = 6;
/** How long a step waits for its target to be drawn, in ms. */
const patience = 1500;

function find(target: TourStep["target"]): Element | null {
  const el = typeof target === "string" ? document.querySelector(target) : (target?.() ?? null);
  // Something hidden (a desktop menu on a phone) is not there.
  return el?.getClientRects().length ? el : null;
}

/** A guided tour of the screen. */
export function Tour({
  steps,
  open,
  onOpenChange,
  onFinish,
  onStepChange,
  nextLabel = "İleri",
  backLabel = "Geri",
  finishLabel = "Bitir",
  closeLabel = "Turu kapat",
  mobile,
}: {
  steps: readonly TourStep[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The last step was finished (not when the tour is closed early). */
  onFinish?: () => void;
  /** A step is about to be shown: open the tab or menu its target is in. */
  onStepChange?: (index: number) => void;
  nextLabel?: string;
  backLabel?: string;
  finishLabel?: string;
  closeLabel?: string;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
}) {
  const container = usePortalContainer();
  const phone = useIsMobile(mobile);
  const [index, setIndex] = useState(0);
  const step = steps[Math.min(index, steps.length - 1)];
  const card = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const changed = useRef(onStepChange);
  changed.current = onStepChange;

  // Every tour starts at the beginning.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setIndex(0);
  }

  useEffect(() => {
    if (open) changed.current?.(index);
  }, [open, index]);

  // Follows the target: written to the DOM, as it moves with every scroll.
  useLayoutEffect(() => {
    if (!open || !step) return;
    let target: Element | null = null;
    let frame = 0;
    let appear = 0;
    const started = performance.now();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const place = () => {
      const box = target?.isConnected ? target.getBoundingClientRect() : null;
      const spot = light.current;
      const panel = card.current;
      if (spot) {
        spot.dataset.lit = box ? "true" : "false";
        if (box) {
          spot.style.translate = `${box.left - halo}px ${box.top - halo}px`;
          spot.style.width = `${box.width + halo * 2}px`;
          spot.style.height = `${box.height + halo * 2}px`;
        }
      }
      if (!panel) return;
      const height = window.innerHeight;
      if (phone) {
        panel.dataset.dock = box && box.top + box.height / 2 > height * 0.55 ? "top" : "bottom";
        panel.style.translate = "";
      } else {
        const size = { width: panel.offsetWidth, height: panel.offsetHeight };
        const screen = { width: document.documentElement.clientWidth, height };
        const { left, top } = placeTourCard(box, size, screen, { side: step.side, gap: halo + 10 });
        panel.dataset.dock = "free";
        panel.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
      }
      // Shown a frame after its first placing: it fades in there and glides from there on, not in from the corner.
      if (!panel.dataset.ready)
        appear = requestAnimationFrame(() => panel.setAttribute("data-ready", "true"));
    };

    const resize = new ResizeObserver(place);
    const look = () => {
      target = find(step.target);
      if (!target && step.target && performance.now() - started < patience) {
        frame = requestAnimationFrame(look);
        return;
      }
      if (target) {
        const box = target.getBoundingClientRect();
        if (box.top < 72 || box.bottom > window.innerHeight - 72)
          target.scrollIntoView({ block: "center", inline: "nearest", behavior: still ? "auto" : "smooth" });
        resize.observe(target);
      }
      place();
    };
    // The card is mounted a moment later, by the portal.
    frame = requestAnimationFrame(() => {
      if (card.current) resize.observe(card.current);
      look();
    });
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(appear);
      resize.disconnect();
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [open, step, phone]);

  if (!step) return null;
  const last = index >= steps.length - 1;
  const next = () => {
    if (!last) {
      setIndex(index + 1);
      return;
    }
    onFinish?.();
    onOpenChange(false);
  };
  const back = () => setIndex(Math.max(0, index - 1));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={container}>
        {/* Keeps presses off the page, and the focus on the card; the light below dims it. */}
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50"
          onMouseDown={(event) => event.preventDefault()}
        />
        <div
          ref={light}
          aria-hidden
          data-slot="tour-light"
          className="pointer-events-none fixed top-0 left-0 z-50 rounded-lg opacity-0 shadow-[0_0_0_200vmax_var(--surface-overlay)] transition-[translate,width,height,opacity] duration-(--duration-base) ease-(--ease-out) data-lit:opacity-100 data-[lit=false]:size-0! data-[lit=true]:outline-2 data-[lit=true]:outline-white/70"
        />
        <DialogPrimitive.Content
          ref={card}
          data-slot="tour"
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            // The card itself: its title is read, and Enter does not skip ahead unread.
            event.preventDefault();
            opener.current = document.activeElement;
            card.current?.focus();
          }}
          // There is no trigger for the dialog to give the focus back to.
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
          }}
          // A press on the page does not end the tour by accident.
          onInteractOutside={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") next();
            else if (event.key === "ArrowLeft") back();
            else return;
            event.preventDefault();
          }}
          className={cn(
            "fixed z-50 grid w-80 max-w-[calc(100vw-1.5rem)] gap-3 rounded-lg border bg-popover p-4 text-popover-foreground opacity-0 shadow-(--shadow-xl) outline-none data-ready:opacity-100",
            "data-ready:transition-[translate,opacity] data-ready:duration-(--duration-base) data-ready:ease-(--ease-out) data-[dock=free]:top-0 data-[dock=free]:left-0",
            "data-[dock=bottom]:inset-x-3 data-[dock=bottom]:bottom-[max(0.75rem,env(safe-area-inset-bottom))] data-[dock=bottom]:w-auto",
            "data-[dock=top]:inset-x-3 data-[dock=top]:top-[max(0.75rem,env(safe-area-inset-top))] data-[dock=top]:w-auto",
          )}
        >
          <div aria-live="polite" className="grid gap-1 pr-9">
            <DialogPrimitive.Title className="font-semibold text-md text-strong">
              {step.title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description asChild>
              <div className="text-muted-foreground text-sm leading-relaxed">{step.text}</div>
            </DialogPrimitive.Description>
          </div>
          <div className="flex items-center gap-2">
            <span className="mr-auto text-muted-foreground text-xs tabular">
              {Math.min(index, steps.length - 1) + 1} / {steps.length}
            </span>
            {index > 0 ? (
              <Button variant="ghost" size="sm" onClick={back}>
                {backLabel}
              </Button>
            ) : null}
            <Button size="sm" onClick={next}>
              {last ? finishLabel : nextLabel}
            </Button>
          </div>
          <DialogPrimitive.Close
            aria-label={closeLabel}
            className="absolute top-2 right-2 grid size-10 place-items-center rounded-md text-muted-foreground outline-none after:absolute after:content-[''] hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:size-8 md:pointer-coarse:after:-inset-1 [&>svg]:size-4"
          >
            <XIcon aria-hidden />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
