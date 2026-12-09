import {
  CircleAlertIcon,
  CircleCheckIcon,
  HistoryIcon,
  InfoIcon,
  PaperclipIcon,
  TriangleAlertIcon,
} from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { type DayGroup, formatDay, groupByDay, startOfDay } from "../lib/date";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { RelativeTime, useNow } from "./relative-time";
import { EmptyState } from "./states";
import { Timeline, TimelineItem } from "./timeline";
import { UserAvatar } from "./user-avatar";

/*
 * The history of one record: "Başvuru oluşturuldu", "Ahmet Y. belgeyi
 * onayladı", a comment with its attachments. Items are grouped by day
 * ("Bugün", "Dün", then the date), newest first, each as a Timeline item
 * with the actor's avatar and name, a tone icon, the relative time (the exact
 * date on hover and focus), the comment as a quoted card and file chips.
 * A long feed shows `initialCount` items and a "Daha fazla göster (N)"
 * button. The comment form is the application's own: pass it as `composer`.
 *
 *   <ActivityFeed
 *     items={history}
 *     initialCount={6}
 *     onAttachmentClick={(file) => download(file)}
 *     composer={<CommentForm />}
 *   />
 */

type Icon = ComponentType<{ className?: string }>;

/** How an activity looks: the status colour and icon of its marker. */
export type ActivityTone = "info" | "success" | "warning" | "danger";

/** Who did it. */
export type ActivityActor = {
  name: string;
  /** Picture; the initials show without one. */
  src?: string;
};

/** A file chip under an activity. */
export type ActivityAttachment = {
  name: string;
  /** Makes the chip a link (a download, a viewer). */
  href?: string;
};

/** One entry of the history: plain values, no application types. */
export type ActivityItem = {
  id: string;
  /** Leave out for events nobody did ("Başvuru oluşturuldu"). */
  actor?: ActivityActor;
  /** What happened, after the actor's name: "belgeyi onayladı". */
  action: ReactNode;
  time: Date;
  /** Colours the marker and gives it the tone's icon; none shows a plain dot. */
  tone?: ActivityTone;
  /** Replaces the tone's icon in the marker. */
  icon?: Icon;
  /** A comment or note, shown as a quoted card. */
  body?: ReactNode;
  attachments?: readonly ActivityAttachment[];
};

const toneIcons: Record<ActivityTone, Icon> = {
  info: InfoIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  danger: CircleAlertIcon,
};

const chipClass =
  "inline-flex h-[max(var(--control-h-sm),2.5rem)] max-w-full min-w-0 items-center gap-1.5 rounded-md border bg-card px-2.5 text-foreground text-xs outline-none md:h-(--control-h-sm) [&>svg]:size-3.5 [&>svg]:shrink-0 [&>svg]:text-muted-foreground";
const chipActionClass =
  "cursor-pointer transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) active:bg-(--surface-active)";

function Attachment({
  attachment,
  onClick,
}: {
  attachment: ActivityAttachment;
  onClick?: (attachment: ActivityAttachment) => void;
}) {
  const content = (
    <>
      <PaperclipIcon aria-hidden />
      <span className="min-w-0 truncate">{attachment.name}</span>
    </>
  );
  if (attachment.href) {
    return (
      <a data-slot="activity-attachment" href={attachment.href} className={cn(chipClass, chipActionClass)}>
        {content}
      </a>
    );
  }
  if (onClick) {
    return (
      <button
        data-slot="activity-attachment"
        type="button"
        onClick={() => onClick(attachment)}
        className={cn(chipClass, chipActionClass)}
      >
        {content}
      </button>
    );
  }
  return (
    <span data-slot="activity-attachment" className={chipClass}>
      {content}
    </span>
  );
}

function ActivityRow({
  item,
  itemId,
  focusable,
  onAttachmentClick,
}: {
  item: ActivityItem;
  itemId: string;
  /** Takes the focus when the "show more" button hands it over. */
  focusable: boolean;
  onAttachmentClick?: (attachment: ActivityAttachment, item: ActivityItem) => void;
}) {
  const { actor } = item;
  const icon = item.icon ?? (item.tone ? toneIcons[item.tone] : undefined);
  const attachments = item.attachments ?? [];
  return (
    <TimelineItem
      id={itemId}
      tabIndex={focusable ? -1 : undefined}
      data-slot="activity-item"
      data-tone={item.tone}
      icon={icon}
      tone={item.tone ?? "default"}
      className={cn(focusable && "rounded-md outline-none focus-visible:shadow-(--focus-shadow)")}
      title={
        <span className="[overflow-wrap:anywhere]">
          {actor ? (
            <>
              {/* The name follows in text: the avatar's own label would read it twice. */}
              <span aria-hidden className="mr-1.5 inline-block align-middle">
                <UserAvatar name={actor.name} src={actor.src} size="sm" />
              </span>
              <span className="font-semibold">{actor.name}</span>{" "}
              <span className="font-normal text-foreground">{item.action}</span>
            </>
          ) : (
            item.action
          )}
        </span>
      }
      time={
        <RelativeTime
          date={item.time}
          // Focusable so the exact date is there without a mouse.
          tabIndex={0}
          className="rounded-sm outline-none focus-visible:shadow-(--focus-shadow)"
        />
      }
    >
      {item.body ? (
        <blockquote
          data-slot="activity-body"
          className={cn(
            "rounded-lg border border-l-2 border-l-(--border-strong) bg-(--surface-muted)/60 px-3 py-2 text-foreground text-sm [overflow-wrap:anywhere]",
            typeof item.body === "string" && "whitespace-pre-line",
          )}
        >
          {item.body}
        </blockquote>
      ) : null}
      {attachments.length > 0 ? (
        <ul data-slot="activity-attachments" className={cn("flex flex-wrap gap-2", item.body && "mt-2")}>
          {attachments.map((attachment, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: two attachments may share a name.
            <li key={index} className="flex min-w-0 max-w-full">
              <Attachment
                attachment={attachment}
                onClick={onAttachmentClick ? (a) => onAttachmentClick(a, item) : undefined}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </TimelineItem>
  );
}

const skeletonDays = ["a", "b"];

/** Props of `ActivityFeed`. */
export type ActivityFeedProps = Omit<ComponentProps<"div">, "children"> & {
  items: readonly ActivityItem[];
  /** Shows this many items (newest first, across days) and a button for the rest. */
  initialCount?: number;
  /** Shows skeletons shaped like the feed instead of the items. */
  loading?: boolean;
  /** Called when an attachment without `href` is chosen; the chip is a button then. */
  onAttachmentClick?: (attachment: ActivityAttachment, item: ActivityItem) => void;
  /** At the end of the feed: the application's own comment form. */
  composer?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  loadingLabel?: string;
  todayLabel?: string;
  yesterdayLabel?: string;
  /** Text of the button that shows the hidden items. */
  showMoreLabel?: (hidden: number) => string;
};

/**
 * The history of a record by day, with actors, tones, comments and
 * attachments (a `Timeline` underneath). Loading shows skeletons, no items an
 * empty state; the `composer` slot stays in both.
 */
export function ActivityFeed({
  items,
  initialCount,
  loading = false,
  onAttachmentClick,
  composer,
  emptyTitle = "Henüz hareket yok",
  emptyDescription = "Kayıtla ilgili işlemler ve notlar burada görünür.",
  loadingLabel = "Hareketler yükleniyor",
  todayLabel = "Bugün",
  yesterdayLabel = "Dün",
  showMoreLabel = (hidden) => `Daha fazla göster (${hidden})`,
  className,
  ...props
}: ActivityFeedProps) {
  const id = useId();
  // Day labels only change at midnight: group again then, not on every tick.
  const today = startOfDay(new Date(useNow())).getTime();
  const groups = useMemo(() => groupByDay(items, today), [items, today]);
  const [expanded, setExpanded] = useState(false);
  const [focusId, setFocusId] = useState<string>();

  // The button that revealed the rest is gone: the first new item takes the focus.
  useEffect(() => {
    if (focusId) document.getElementById(`${id}-item-${focusId}`)?.focus();
  }, [focusId, id]);

  const limit = !expanded && initialCount !== undefined ? Math.max(0, Math.floor(initialCount)) : null;
  const shownGroups = useMemo(() => (limit === null ? groups : takeItems(groups, limit)), [groups, limit]);
  const hidden = limit === null ? 0 : Math.max(0, items.length - limit);

  let body: ReactNode;
  if (loading) {
    body = (
      <div data-slot="activity-feed-loading" role="status" aria-busy="true" className="grid gap-6">
        <span className="sr-only">{loadingLabel}</span>
        {skeletonDays.map((day) => (
          <div key={day} aria-hidden className="grid gap-4">
            <Skeleton className="h-3.5 w-16" />
            {[0, 1].map((row) => (
              <div key={row} className="flex gap-3">
                <Skeleton className="size-7 shrink-0 rounded-full" />
                <div className="grid min-w-0 flex-1 gap-2 pt-1">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  } else if (groups.length === 0) {
    body = (
      <EmptyState icon={HistoryIcon} title={emptyTitle}>
        {emptyDescription}
      </EmptyState>
    );
  } else {
    // The item the button hands the focus to: the first one past the limit.
    const firstNew = limit === null ? undefined : groups.flatMap((g) => g.items)[limit]?.id;
    body = (
      <div className="grid gap-6">
        {shownGroups.map((group) => {
          const label =
            group.kind === "today"
              ? todayLabel
              : group.kind === "yesterday"
                ? yesterdayLabel
                : Number.isNaN(group.day.getTime())
                  ? "—"
                  : formatDay(group.day);
          return (
            <section key={group.key} data-slot="activity-feed-group" aria-labelledby={`${id}-${group.key}`}>
              <h3
                id={`${id}-${group.key}`}
                className="mb-3 flex items-center gap-3 font-medium text-muted-foreground text-xs after:h-px after:flex-1 after:bg-(--border-default)"
              >
                {label}
              </h3>
              <Timeline>
                {group.items.map((item) => (
                  <ActivityRow
                    key={item.id}
                    item={item}
                    itemId={`${id}-item-${item.id}`}
                    focusable={item.id === focusId}
                    onAttachmentClick={onAttachmentClick}
                  />
                ))}
              </Timeline>
            </section>
          );
        })}
        {hidden > 0 ? (
          <Button
            type="button"
            variant="outline"
            data-slot="activity-feed-more"
            className="w-full sm:w-fit"
            onClick={() => {
              setExpanded(true);
              setFocusId(firstNew);
            }}
          >
            {showMoreLabel(hidden)}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div data-slot="activity-feed" className={cn("grid gap-6", className)} {...props}>
      {body}
      {composer ? (
        <div data-slot="activity-feed-composer" className="border-t pt-4">
          {composer}
        </div>
      ) : null}
    </div>
  );
}

/** The first `count` items of the groups, newest first; a group left without items drops out. */
function takeItems<T>(groups: readonly DayGroup<T>[], count: number): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  let left = count;
  for (const group of groups) {
    if (left <= 0) break;
    out.push(left >= group.items.length ? group : { ...group, items: group.items.slice(0, left) });
    left -= group.items.length;
  }
  return out;
}
