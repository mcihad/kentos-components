import { XIcon } from "lucide-react";
import { type ComponentProps, type ComponentType, type ReactNode, useId, useRef } from "react";
import { useScrollbarWidth } from "../lib/scrollbar";
import { cn } from "../lib/utils";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { TabsBadge } from "../ui/tabs";
import { OverflowTip } from "./overflow-tip";

/*
 * What a page says beside the MapView that fills it: the numbers of an answer
 * that the map draws, or a thing that somebody looks at for longer than the
 * card on the map lets them. It looks like the page of a record that became
 * narrow: at the top what it is about, with its icon, and below it cards on the
 * ground of the page. At the right of the map and as high, whatever it says,
 * and under it on a phone, where it scrolls before it takes half of the screen
 * from the map, and where the card of a chosen shape lies over it.
 *
 *   <PageWrapper fills bodyClassName="flex flex-col md:flex-row">
 *     <MapView className="h-auto min-h-0 flex-1 rounded-none border-0" … />
 *     <MapPanel label="Kapatılacak vanalar" icon={RouteIcon} title="Hat Ø150 PE" onClose={close}>
 *       <MapPanelSection title="Kapatılacak vanalar" count={2} trailing="Uzaklık">
 *         <RecordList flush dense>
 *           <RecordRow leading={<MapSign mark="number" label="1" />} title="Vana Ø150" trailing="12 m" />
 *           …
 *         </RecordList>
 *       </MapPanelSection>
 *     </MapPanel>
 *   </PageWrapper>
 */

/** A panel beside the map of a whole page, under it on a phone: what it is about with a close button, and a body that scrolls. */
export function MapPanel({
  label,
  icon: Icon,
  title,
  description,
  loading = false,
  controls,
  onClose,
  closeLabel: ownCloseLabel,
  className,
  children,
  ...props
}: Omit<ComponentProps<"aside">, "title"> & {
  /** What the panel is for, for screen readers: its title names the thing that it is about now. */
  label: string;
  /** The kind of the thing, in a tile before its name, as on its page. */
  icon?: ComponentType<{ className?: string }>;
  /** In one line, such as the name of the thing or the way to it. */
  title: ReactNode;
  /** A quiet line under the title. */
  description?: ReactNode;
  /** The name of the thing is on its way: its place stands, and until then only screen readers hear the title. */
  loading?: boolean;
  /** What changes the whole content, such as a `Segmented`: it stays while the body scrolls. */
  controls?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
}) {
  const say = useKitWords();
  const closeLabel = ownCloseLabel ?? say("Kapat");
  const head = useRef<HTMLDivElement>(null);
  useScrollbarWidth();
  return (
    <aside
      data-slot="map-panel"
      aria-label={label}
      className={cn(
        "flex shrink-0 flex-col bg-background max-md:max-h-[45dvh] max-md:border-t md:w-90 xl:w-100",
        // Its cards end where the page ends above it, with a scroll bar beside them and without one.
        "[--panel-end:var(--card-p)] [--panel-start:var(--card-p)] md:[--panel-end:var(--gutter)] md:[--panel-start:var(--gutter)]",
        // A long text would make the row higher, and the map beside it, which then ends below the window.
        "md:contain-size",
        className,
      )}
      {...props}
    >
      <div
        data-slot="map-panel-header"
        className="grid shrink-0 gap-3 pt-(--card-p) pr-(--panel-end) pb-3 pl-(--panel-start)"
      >
        <div ref={head} className="flex items-center gap-2.5">
          {Icon ? (
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-md border border-(--border-default) bg-(--surface-card) text-brand-ink shadow-(--shadow-xs)"
            >
              <Icon className="size-4.5" />
            </span>
          ) : null}
          <div className="relative min-w-0 flex-1">
            <h2 className={loading ? "sr-only" : "truncate font-semibold text-base text-strong leading-snug"}>
              {title}
            </h2>
            {loading ? (
              <>
                <Skeleton className="my-0.5 h-4.5 w-40 max-w-full" />
                <Skeleton className="my-0.5 h-3.5 w-48 max-w-full" />
              </>
            ) : description ? (
              <p className="truncate text-muted-foreground text-xs">{description}</p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={onClose}
            className="-mr-1.5 shrink-0"
          >
            <XIcon aria-hidden />
          </Button>
          <OverflowTip box={head} item="h2, h2 + p" tap />
        </div>
        {controls}
      </div>
      <div
        data-slot="map-panel-body"
        // Its last row scrolls out from under the floating button of a phone, where the page has one.
        className="relative flex min-h-0 flex-1 flex-col gap-(--section-gap) overflow-y-auto overscroll-contain pr-[max(0px,calc(var(--panel-end)-var(--scrollbar-w,0px)))] pl-(--panel-start) [scrollbar-gutter:stable] pb-[var(--page-fab-room,calc(var(--card-p)+env(safe-area-inset-bottom)))] *:shrink-0"
      >
        {children}
      </div>
    </aside>
  );
}

/** A part of a `MapPanel` as a card: a title in one line, and from edge to edge what stands below it, such as a dense `RecordList`. */
export function MapPanelSection({
  title,
  count,
  chip,
  trailing,
  className,
  children,
  ...props
}: Omit<ComponentProps<"section">, "title"> & {
  title: ReactNode;
  /** How many there are, after the title. */
  count?: number;
  /** A chip that belongs to the title, such as the law behind it. An `inline` one is only its icon: a panel is narrow, and the title comes first. */
  chip?: ReactNode;
  /** A word at the end of the line that says what the numbers at the ends of the rows are: "Uzaklık". */
  trailing?: ReactNode;
}) {
  const id = useId();
  return (
    <Card asChild className={className}>
      <section data-slot="map-panel-section" aria-labelledby={id} {...props}>
        <CardHeader divider className="flex items-center gap-2 py-2.5">
          <CardTitle id={id} className="min-w-0 truncate">
            {title}
          </CardTitle>
          {count === undefined ? null : <TabsBadge>{count}</TabsBadge>}
          {chip ? <span className="@container/chip flex w-5 shrink-0 items-center">{chip}</span> : null}
          {trailing ? (
            <span className="ml-auto shrink-0 text-muted-foreground text-xs">{trailing}</span>
          ) : null}
        </CardHeader>
        <CardContent flush>{children}</CardContent>
      </section>
    </Card>
  );
}
