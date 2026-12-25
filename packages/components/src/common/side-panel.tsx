import { XIcon } from "lucide-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { stopSubmitAtEdge } from "../lib/layers";
import { isTypingTarget } from "../lib/shortcut";
import { type SavedSizeAccess, useSavedSize } from "../lib/size-memory";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./resizable";

/*
 * A panel that opens inside a part of the page, at its right, and narrows
 * what stands beside it, with a splitter between them: the advanced filter
 * of a table in a dialog. `SidePanelArea` is that part; a `SidePanel` anywhere
 * inside it, such as one next to its button in a toolbar, is drawn at the
 * area's right while it is open. A panel over the whole page is a `Drawer`.
 * With `sizeStorageKey` the area remembers where its user put the splitter
 * and, with `useSidePanelOpen`, whether the panel was left open.
 *
 *   <SidePanelArea className="min-h-0 flex-1">
 *     <Table toolbar={<Filter />} />     // Filter renders its button and <SidePanel open …>
 *   </SidePanelArea>
 */

type Area = {
  /** Where the open panel is drawn, once the area made room for it. */
  host: HTMLElement | null;
  /** Makes room for a panel until the returned function runs. */
  claim: () => () => void;
  /** What the area remembers of its panel. */
  saved: SavedSizeAccess;
  /** Whether somebody opened or closed the panel since the area appeared; until then it stands as it was left. */
  touched: RefObject<boolean>;
};

const AreaContext = createContext<Area | null>(null);

/** Whether a `SidePanelArea` is around the component, so its panel can stand inside instead of over the page. */
export function useInSidePanelArea(): boolean {
  return useContext(AreaContext) !== null;
}

/**
 * Whether its user opened or closed the panel, and the function that opens and closes it; undefined until they do, so the
 * component that holds the panel decides. In a `SidePanelArea` that remembers sizes it starts as it was left the last time,
 * except on a phone, where a sheet over everything stands in for the panel: it neither opens by itself nor is remembered.
 */
export function useSidePanelOpen(): [boolean | undefined, (open: boolean) => void] {
  const area = useContext(AreaContext);
  const saved = useIsMobile() ? undefined : area?.saved;
  const touched = area?.touched;
  const [open, setOpen] = useState(() => saved?.read().panelOpen);
  const change = useCallback(
    (next: boolean) => {
      if (touched) touched.current = true;
      setOpen(next);
      saved?.save({ panelOpen: next });
    },
    [saved, touched],
  );
  return [open, change];
}

/** The least and the greatest share of the panel, in percent. */
const least = 25;
const most = 70;

/** The part of a page or a dialog whose right side a `SidePanel` takes while it is open. */
export function SidePanelArea({
  defaultSize = 40,
  sizeStorageKey,
  handleLabel: ownHandleLabel,
  className,
  panelClassName,
  children,
}: {
  /** The share of the panel in percent when it opens. */
  defaultSize?: number;
  /** Remembers under this key the share the user gave the panel, and with `useSidePanelOpen` whether it was open. */
  sizeStorageKey?: string;
  handleLabel?: string;
  className?: string;
  /** Classes of the panel, such as another least width. */
  panelClassName?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const handleLabel = ownHandleLabel ?? say("Bölmeyi boyutlandır");
  const [claims, setClaims] = useState(0);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const saved = useSavedSize(sizeStorageKey);
  const [share, setShare] = useState(() =>
    Math.min(most, Math.max(least, saved.read().panel ?? defaultSize)),
  );
  const keepShare = ([, next]: number[]) => {
    if (next === undefined) return;
    setShare(next);
    // A double click on the splitter brings the own share of the panel back: nothing to remember.
    saved.save({ panel: Math.abs(next - defaultSize) < 0.01 ? undefined : Math.round(next * 10) / 10 });
  };
  const touched = useRef(false);
  const area = useMemo<Area>(() => ({ host, claim, saved, touched }), [host, claim, saved]);
  return (
    <AreaContext.Provider value={area}>
      <ResizablePanelGroup
        data-slot="side-panel-area"
        stackOnMobile={false}
        startSizes={[100 - share, share]}
        onSizesSettle={keepShare}
        className={cn("min-h-0 min-w-0", className)}
      >
        {/* Least widths that no area is too narrow for: together they are never wider than it. */}
        <ResizablePanel minSize={30} className="min-w-[min(15rem,40%)] overflow-hidden">
          {children}
        </ResizablePanel>
        {claims > 0 ? <ResizableHandle withGrip label={handleLabel} /> : null}
        {claims > 0 ? (
          <ResizablePanel
            defaultSize={defaultSize}
            minSize={least}
            maxSize={most}
            className={cn("min-w-[min(20rem,59%)] overflow-hidden", panelClassName)}
          >
            <div ref={setHost} className="h-full" />
          </ResizablePanel>
        ) : null}
      </ResizablePanelGroup>
    </AreaContext.Provider>
  );
}

const focusable =
  "input:not([type=hidden]):not(:disabled),textarea:not(:disabled),select:not(:disabled),button:not(:disabled)";

/** The panel at the right of its `SidePanelArea`: a title with a close button, a scrolling body and a footer. Escape inside it closes only it. */
export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  footer,
  closeLabel: ownCloseLabel,
  firstField,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** For screen readers: what the panel is for. */
  description?: ReactNode;
  footer?: ReactNode;
  closeLabel?: string;
  /** What gets the focus as the panel opens; without it, or where it gives nothing, its first field. */
  firstField?: () => HTMLElement | null | undefined;
  className?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const area = useContext(AreaContext);
  if (!area) throw new Error("SidePanel must be inside SidePanelArea");
  const { host, claim, saved, touched } = area;
  // Before anything is drawn, so a panel that is open from the start never shows the full width first.
  useLayoutEffect(() => (open ? claim() : undefined), [open, claim]);
  if (!open || !host) return null;
  return createPortal(
    <SidePanelContent
      title={title}
      description={description}
      footer={footer}
      closeLabel={closeLabel}
      firstField={firstField}
      className={className}
      wasLeftOpen={() => !touched.current && saved.read().panelOpen === true}
      onClose={() => onOpenChange(false)}
    >
      {children}
    </SidePanelContent>,
    host,
  );
}

function SidePanelContent({
  title,
  description,
  footer,
  closeLabel,
  firstField,
  className,
  wasLeftOpen,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  closeLabel: string;
  firstField?: () => HTMLElement | null | undefined;
  className?: string;
  /** Whether the panel stands open from the last time, and nobody opened it now. */
  wasLeftOpen: () => boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const opening = useRef({ firstField, wasLeftOpen });

  // The focus goes to the first field, and back to where it was, such as the button that opened the panel. A panel that
  // opens by itself leaves a person who types where they are, such as in the search of the table, and one that was left
  // open the last time leaves everybody where the page or the dialog around it starts.
  useEffect(() => {
    const panel = root.current;
    const before = document.activeElement;
    if (!isTypingTarget(before) && !opening.current.wasLeftOpen()) {
      const target = opening.current.firstField?.() ?? body.current?.querySelector<HTMLElement>(focusable);
      target?.focus({ preventScroll: true });
    }
    return () => {
      const lost = document.activeElement === document.body || panel?.contains(document.activeElement);
      if (lost && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  // Before the dialog around the area hears it: Escape closes the innermost part. A list or a dialog opened from the
  // panel has the focus itself, outside the panel, and closes first.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !root.current?.contains(document.activeElement)) return;
      // A field that has a use for the key itself, such as a CodeEditor, has taken it already or says that it will: both
      // listen on the window, and the one that began to listen first hears of it first.
      if (e.defaultPrevented || document.activeElement?.hasAttribute("data-own-escape")) return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  return (
    <section
      ref={root}
      data-slot="side-panel"
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cn("flex h-full min-h-0 flex-col bg-card", className)}
      onSubmit={stopSubmitAtEdge()}
    >
      <div
        data-slot="side-panel-header"
        className="flex shrink-0 items-center gap-2 border-b py-1.5 pr-1.5 pl-4"
      >
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate font-semibold text-sm text-strong">
          {title}
        </h3>
        {description ? (
          <p id={`${id}-description`} className="sr-only">
            {description}
          </p>
        ) : null}
        <Button type="button" variant="ghost" size="icon-sm" aria-label={closeLabel} onClick={onClose}>
          <XIcon aria-hidden />
        </Button>
      </div>
      <div
        ref={body}
        data-slot="side-panel-body"
        className="relative grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-4"
      >
        {children}
      </div>
      {footer ? (
        <div
          data-slot="side-panel-footer"
          className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 py-2.5"
        >
          {footer}
        </div>
      ) : null}
    </section>
  );
}
