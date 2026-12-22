import { XIcon } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
};

const AreaContext = createContext<Area | null>(null);

/** Whether a `SidePanelArea` is around the component, so its panel can stand inside instead of over the page. */
export function useInSidePanelArea(): boolean {
  return useContext(AreaContext) !== null;
}

/** The part of a page or a dialog whose right side a `SidePanel` takes while it is open. */
export function SidePanelArea({
  defaultSize = 40,
  handleLabel: ownHandleLabel,
  className,
  panelClassName,
  children,
}: {
  /** The share of the panel in percent when it opens. */
  defaultSize?: number;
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
  const area = useMemo<Area>(() => ({ host, claim }), [host, claim]);
  return (
    <AreaContext.Provider value={area}>
      <ResizablePanelGroup
        data-slot="side-panel-area"
        stackOnMobile={false}
        className={cn("min-h-0 min-w-0", className)}
      >
        <ResizablePanel minSize={30} className="min-w-60 overflow-hidden">
          {children}
        </ResizablePanel>
        {claims > 0 ? <ResizableHandle withGrip label={handleLabel} /> : null}
        {claims > 0 ? (
          <ResizablePanel
            defaultSize={defaultSize}
            minSize={25}
            maxSize={70}
            className={cn("min-w-80 overflow-hidden", panelClassName)}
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
  className?: string;
  children: ReactNode;
}) {
  const say = useKitWords();
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const area = useContext(AreaContext);
  if (!area) throw new Error("SidePanel must be inside SidePanelArea");
  const { host, claim } = area;
  useEffect(() => (open ? claim() : undefined), [open, claim]);
  if (!open || !host) return null;
  return createPortal(
    <SidePanelContent
      title={title}
      description={description}
      footer={footer}
      closeLabel={closeLabel}
      className={className}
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
  className,
  onClose,
  children,
}: {
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  closeLabel: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const root = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  // The focus goes to the first field, and back to where it was, such as the button that opened the panel.
  useEffect(() => {
    const panel = root.current;
    const before = document.activeElement;
    body.current?.querySelector<HTMLElement>(focusable)?.focus({ preventScroll: true });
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
        className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-4"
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
