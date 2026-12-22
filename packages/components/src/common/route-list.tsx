import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  MinusIcon,
  NavigationIcon,
  PhoneIcon,
  Undo2Icon,
} from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { formatTime } from "../lib/format";
import { formatPhone, phoneE164 } from "../lib/phone";
import {
  currentStop,
  directionsUrl,
  formatDistance,
  moveStop,
  type RouteStop,
  type RouteStopStatus,
  type RouteSummary,
  routeSummary,
} from "../lib/route";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Progress } from "../ui/progress";
import { ActionMenu } from "./action-menu";

/*
 * A day's route in the field (çöp toplama, sayaç okuma, evde bakım): the
 * stops in order on a line, the one to go to open with its buttons (yol
 * tarifi, ara, tamamlandı, atla), the finished ones folded at the top. Any
 * other stop opens with a tap, for roads that change.
 *
 *   <RouteList stops={stops} onStatusChange={(stop, status, reason) => …}
 *     skipReasons={["Adres kapalı", "Araç giremedi"]} onReorder={setStops} />
 */

/** A stop with what the list can show in it. */
export type RouteListStop = RouteStop & {
  /** Beside the title: a `Badge` ("Acil", "240 L"). */
  badge?: ReactNode;
  /** Under the address while the stop is open: notes, a form, a photo button. */
  details?: ReactNode;
};

/** The texts of `RouteList`. */
export type RouteListLabels = {
  list: string;
  progress: (summary: RouteSummary) => string;
  finished: string;
  distanceLeft: (distance: string) => string;
  status: Record<"done" | "skipped", string>;
  current: string;
  directions: string;
  call: string;
  done: string;
  skip: string;
  skipTitle: string;
  undo: (title: string) => string;
  finishedStops: (done: number, skipped: number) => string;
  reorder: string;
  reorderDone: string;
  earlier: (title: string) => string;
  later: (title: string) => string;
  moved: (title: string, place: number) => string;
  empty: string;
};

const defaultLabels: RouteListLabels = {
  list: "Duraklar",
  progress: (s) => `${s.done + s.skipped} / ${s.total} durak`,
  finished: "Rota tamamlandı",
  distanceLeft: (distance) => `${distance} kaldı`,
  status: { done: "Tamamlandı", skipped: "Atlandı" },
  current: "Sıradaki durak",
  directions: "Yol tarifi",
  call: "Ara",
  done: "Tamamlandı",
  skip: "Atla",
  skipTitle: "Neden atlanıyor?",
  undo: (title) => `${title}: geri al`,
  finishedStops: (done, skipped) =>
    [done ? `${done} tamamlandı` : "", skipped ? `${skipped} atlandı` : ""].filter(Boolean).join(", "),
  reorder: "Sırayı düzenle",
  reorderDone: "Bitti",
  earlier: (title) => `${title}: öne al`,
  later: (title) => `${title}: sonraya al`,
  moved: (title, place) => `${title} ${place}. sıraya taşındı`,
  empty: "Bu rotada durak yok.",
};

/**
 * A route's stops as a line of rows. The current stop (the first pending
 * one) is open with large buttons; done and skipped stops fold into one row
 * and can be taken back. `onReorder` adds "Sırayı düzenle" with up and down
 * buttons.
 */
export function RouteList<T extends RouteListStop>({
  stops,
  onStatusChange,
  onReorder,
  skipReasons,
  directions = directionsUrl,
  disabled = false,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  stops: readonly T[];
  /** A stop was done, skipped (with the picked reason) or taken back ("pending"). Left out, the list only shows. */
  onStatusChange?: (stop: T, status: RouteStopStatus, reason?: string) => void;
  /** Shows "Sırayı düzenle"; gets the whole route in its new order. */
  onReorder?: (stops: T[]) => void;
  /** Reasons "Atla" asks to pick from; left out, it skips at once. */
  skipReasons?: readonly string[];
  /** The link behind "Yol tarifi": `directionsUrl` by default, false for none. */
  directions?: false | ((stop: T) => string | undefined);
  disabled?: boolean;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<RouteListLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [said, setSaid] = useState("");
  // Where the focus goes once the rows have changed: the pressed button is gone or has moved.
  const focusNext = useRef<(() => void) | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the rows change
  useEffect(() => {
    focusNext.current?.();
    focusNext.current = null;
  }, [stops]);

  const summary = routeSummary(stops);
  const current = currentStop(stops);
  const pending = stops.filter((s) => s.status === "pending");
  const finished = summary.done + summary.skipped;
  // A stop opened by hand closes when it is finished; the current one opens by itself.
  const openId = pending.some((s) => s.id === opened) ? opened : current?.id;

  const setStatus = (stop: T, status: RouteStopStatus, reason?: string) => {
    focusNext.current = () => {
      const next =
        root.current?.querySelector<HTMLElement>("[data-open] [data-slot=route-stop-title]") ??
        root.current?.querySelector<HTMLElement>("[data-slot=route-list-progress]");
      next?.focus();
    };
    setOpened(null);
    onStatusChange?.(stop, status, reason);
  };

  const move = (stop: T, by: -1 | 1) => {
    const next = moveStop(stops, stop.id, by);
    if (next === stops) return;
    const place = next.filter((s) => s.status === "pending").findIndex((s) => s.id === stop.id) + 1;
    focusNext.current = () => {
      const buttons = root.current?.querySelectorAll<HTMLButtonElement>(
        `[data-stop="${CSS.escape(stop.id)}"] button[data-move]`,
      );
      const same = [...(buttons ?? [])].find((b) => b.dataset.move === String(by));
      (same?.disabled ? [...(buttons ?? [])].find((b) => !b.disabled) : same)?.focus();
    };
    setSaid(texts.moved(stop.title, place));
    onReorder?.([...next]);
  };

  if (stops.length === 0) {
    return (
      <div data-slot="route-list" className={cn("text-muted-foreground text-sm", className)} {...props}>
        {texts.empty}
      </div>
    );
  }

  return (
    <div ref={root} data-slot="route-list" className={cn("@container grid gap-4", className)} {...props}>
      <div className="grid gap-2">
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p
            role="status"
            tabIndex={-1}
            data-slot="route-list-progress"
            className="flex flex-wrap items-baseline gap-x-2 rounded-sm font-semibold text-md text-strong tabular outline-none focus-visible:shadow-(--focus-shadow)"
          >
            {current ? texts.progress(summary) : texts.finished}
            {current && summary.distance > 0 ? (
              <span className="font-normal text-muted-foreground text-sm">
                {texts.distanceLeft(formatDistance(summary.distance))}
              </span>
            ) : null}
          </p>
          {onReorder && (sorting || pending.length > 1) ? (
            <Button
              type="button"
              variant={sorting ? "secondary" : "ghost"}
              size="sm"
              disabled={disabled}
              onClick={() => setSorting(!sorting)}
            >
              {sorting ? texts.reorderDone : texts.reorder}
            </Button>
          ) : null}
        </div>
        <Progress value={finished} max={summary.total} aria-label={texts.progress(summary)} />
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>

      <div className="rounded-lg border bg-card">
        {finished > 0 ? (
          <button
            type="button"
            aria-expanded={unfolded}
            aria-controls={listId}
            onClick={() => setUnfolded(!unfolded)}
            className="flex min-h-11 w-full items-center gap-3 rounded-t-lg border-b px-4 py-2 text-start text-muted-foreground text-sm outline-none last:border-b-0 hover:bg-(--surface-hover) focus-visible:shadow-[inset_0_0_0_2px_var(--focus-ring)]"
          >
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-full border border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)"
            >
              <CheckIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">{texts.finishedStops(summary.done, summary.skipped)}</span>
            <ChevronDownIcon
              aria-hidden
              className={cn(
                "size-4 shrink-0 transition-transform duration-(--duration-fast)",
                unfolded && "rotate-180",
              )}
            />
          </button>
        ) : null}
        <ol id={listId} aria-label={texts.list} className="px-4 py-3 empty:hidden">
          {stops.map((stop, i) => {
            if (stop.status !== "pending") {
              return unfolded ? (
                <FinishedStop
                  key={stop.id}
                  stop={stop}
                  texts={texts}
                  onUndo={onStatusChange && !disabled ? () => setStatus(stop, "pending") : undefined}
                />
              ) : null;
            }
            const place = pending.indexOf(stop);
            return (
              <PendingStop
                key={stop.id}
                stop={stop}
                number={i + 1}
                current={stop === current}
                open={!sorting && stop.id === openId}
                onToggle={() => setOpened(stop.id === opened ? null : stop.id)}
                onStatus={onStatusChange ? (status, reason) => setStatus(stop, status, reason) : undefined}
                skipReasons={skipReasons}
                href={directions ? directions(stop) : undefined}
                disabled={disabled}
                texts={texts}
                sorting={
                  sorting ? (
                    <span className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        data-move="-1"
                        disabled={place === 0}
                        aria-label={texts.earlier(stop.title)}
                        onClick={() => move(stop, -1)}
                      >
                        <ArrowUpIcon />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        data-move="1"
                        disabled={place === pending.length - 1}
                        aria-label={texts.later(stop.title)}
                        onClick={() => move(stop, 1)}
                      >
                        <ArrowDownIcon />
                      </Button>
                    </span>
                  ) : null
                }
              />
            );
          })}
        </ol>
      </div>
    </div>
  );
}

// The line between the markers: from under this one to the next.
const rowClass =
  "relative flex gap-3 pb-4 before:absolute before:top-8 before:bottom-1 before:left-[calc(0.875rem-1px)] before:w-0.5 before:rounded-full before:bg-(--border-default) last:pb-0 last:before:hidden";
const markerClass =
  "relative grid size-7 shrink-0 place-items-center rounded-full border font-semibold text-xs tabular";

function FinishedStop({
  stop,
  texts,
  onUndo,
}: {
  stop: RouteListStop;
  texts: RouteListLabels;
  onUndo?: () => void;
}) {
  const done = stop.status === "done";
  return (
    <li data-slot="route-stop" data-status={stop.status} data-stop={stop.id} className={rowClass}>
      <span
        aria-hidden
        className={cn(
          markerClass,
          done
            ? "border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)"
            : "border-(--border-strong) border-dashed bg-card text-muted-foreground",
        )}
      >
        {done ? <CheckIcon className="size-4" /> : <MinusIcon className="size-4" />}
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5 pt-1">
        <p className="text-muted-foreground text-sm leading-snug">{stop.title}</p>
        <p className="flex flex-wrap gap-x-1.5 text-muted-foreground text-xs">
          <span className={done ? "text-(--status-success-fg)" : undefined}>
            {texts.status[done ? "done" : "skipped"]}
          </span>
          {stop.finishedAt ? (
            <time dateTime={stop.finishedAt.toISOString()} className="tabular">
              {formatTime(stop.finishedAt)}
            </time>
          ) : null}
          {stop.note ? <span>· {stop.note}</span> : null}
        </p>
      </div>
      {onUndo ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-my-1 shrink-0"
          aria-label={texts.undo(stop.title)}
          onClick={onUndo}
        >
          <Undo2Icon />
        </Button>
      ) : null}
    </li>
  );
}

function PendingStop({
  stop,
  number,
  current,
  open,
  onToggle,
  onStatus,
  skipReasons,
  href,
  disabled,
  texts,
  sorting,
}: {
  stop: RouteListStop;
  number: number;
  current: boolean;
  open: boolean;
  onToggle: () => void;
  onStatus?: (status: RouteStopStatus, reason?: string) => void;
  skipReasons?: readonly string[];
  href?: string;
  disabled: boolean;
  texts: RouteListLabels;
  sorting: ReactNode;
}) {
  const panelId = useId();
  const tel = stop.phone ? (phoneE164(stop.phone) ?? stop.phone.replace(/[^\d+]/g, "")) : "";
  const skip = (
    <Button
      type="button"
      variant="ghost"
      disabled={disabled}
      onClick={skipReasons?.length ? undefined : () => onStatus?.("skipped")}
    >
      {texts.skip}
    </Button>
  );

  return (
    <li
      data-slot="route-stop"
      data-status="pending"
      data-stop={stop.id}
      data-open={open || undefined}
      aria-current={current ? "step" : undefined}
      className={rowClass}
    >
      <span
        aria-hidden
        className={cn(
          markerClass,
          current
            ? "border-(--brand-bg) bg-primary text-primary-foreground"
            : "border-(--border-strong) bg-card text-muted-foreground",
        )}
      >
        {number}
      </span>
      <div className="grid min-w-0 flex-1 gap-3">
        <div className="flex min-w-0 items-start gap-2">
          {sorting ? (
            <div className="grid min-h-10 min-w-0 flex-1 content-start gap-0.5 pt-1">
              <StopTitle stop={stop} current={current} texts={texts} />
            </div>
          ) : (
            <button
              type="button"
              data-slot="route-stop-title"
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={onToggle}
              className="grid min-h-10 min-w-0 flex-1 content-start gap-0.5 rounded-md pt-1 text-start outline-none focus-visible:shadow-(--focus-shadow)"
            >
              <StopTitle stop={stop} current={current} texts={texts} />
            </button>
          )}
          {stop.badge ? <span className="shrink-0 pt-1">{stop.badge}</span> : null}
          {sorting}
        </div>

        {open ? (
          <div id={panelId} data-slot="route-stop-panel" className="grid gap-3 pb-2">
            {stop.note ? <p className="text-sm leading-relaxed">{stop.note}</p> : null}
            {stop.details}
            {/* Two links side by side; one under the other with large text. */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(max(6rem,calc(100%/3+1px)),1fr))] gap-2 @lg:flex @lg:flex-wrap">
              {onStatus ? (
                <Button
                  type="button"
                  size="lg"
                  disabled={disabled}
                  className="col-span-full @lg:order-first"
                  onClick={() => onStatus("done")}
                >
                  <CheckIcon />
                  {texts.done}
                </Button>
              ) : null}
              {href ? (
                <Button
                  variant="outline"
                  asChild
                  className={cn("@lg:h-(--control-h-lg)", !tel && "col-span-full")}
                >
                  <a href={href} target="_blank" rel="noreferrer">
                    <NavigationIcon />
                    {texts.directions}
                  </a>
                </Button>
              ) : null}
              {tel ? (
                <Button
                  variant="outline"
                  asChild
                  className={cn("@lg:h-(--control-h-lg)", !href && "col-span-full")}
                >
                  <a href={`tel:${tel}`} title={formatPhone(stop.phone ?? "") || stop.phone}>
                    <PhoneIcon />
                    {texts.call}
                  </a>
                </Button>
              ) : null}
              {onStatus ? (
                <div className="col-span-full grid @lg:ms-auto @lg:[&>button]:h-(--control-h-lg)">
                  {skipReasons?.length ? (
                    <ActionMenu
                      title={texts.skipTitle}
                      entries={skipReasons.map((reason) => ({
                        label: reason,
                        onSelect: () => onStatus("skipped", reason),
                      }))}
                    >
                      {skip}
                    </ActionMenu>
                  ) : (
                    skip
                  )}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}

function StopTitle({
  stop,
  current,
  texts,
}: {
  stop: RouteListStop;
  current: boolean;
  texts: RouteListLabels;
}) {
  const facts = [
    stop.planned ? formatTime(stop.planned) : "",
    stop.distance ? formatDistance(stop.distance) : "",
  ].filter(Boolean);
  return (
    <>
      {current ? <span className="font-medium text-brand-ink text-xs">{texts.current}</span> : null}
      <span className={cn("text-sm text-strong leading-snug", current ? "font-semibold" : "font-medium")}>
        {stop.title}
      </span>
      {stop.address || facts.length > 0 ? (
        <span className="text-muted-foreground text-xs leading-relaxed">
          {facts.length > 0 ? <span className="tabular">{facts.join(" · ")}</span> : null}
          {facts.length > 0 && stop.address ? " · " : null}
          {stop.address}
        </span>
      ) : null}
    </>
  );
}
