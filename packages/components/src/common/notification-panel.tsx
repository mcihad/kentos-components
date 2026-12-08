import {
  BellIcon,
  BellOffIcon,
  CheckCheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type ComponentProps, type ComponentType, type ReactNode, useId, useMemo, useState } from "react";
import { addDays, formatDay, isSameDay, startOfDay } from "../lib/date";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { BadgeAnchor } from "../ui/badge";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Skeleton } from "../ui/skeleton";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";
import { RelativeTime, useNow } from "./relative-time";
import { EmptyState } from "./states";

/*
 * Notifications: a bell with an unread count that opens the list (a popover
 * on desktop, a titled bottom sheet on phones), and the list itself for a
 * full page. Rows are grouped by day ("Bugün", "Dün", then the date), show a
 * tone icon, the title (bold while unread), a two-line body, the relative
 * time and an unread dot; they act through onItemClick or a router link
 * (renderLink). Applications own the data: mark items read in their own
 * state or API from the callbacks.
 *
 *   <NotificationPanel
 *     items={notifications}
 *     onItemClick={(n) => open(n.id)}
 *     onMarkAllRead={markAllRead}
 *     footer={<Button variant="link" asChild><a href="/bildirimler">Tümünü gör</a></Button>}
 *   />
 *
 *   <NotificationList items={notifications} onItemClick={open} />
 */

type Icon = ComponentType<{ className?: string }>;

/** How a notification looks: the status colours of its icon tile. */
export type NotificationTone = "info" | "success" | "warning" | "danger" | "neutral";

/** One notification: plain values, no application types. */
export type NotificationItem = {
  id: string;
  title: string;
  /** One or two sentences; clamped to two lines. */
  body?: string;
  time: Date;
  /** Unread unless true. */
  read?: boolean;
  /** Colours the icon tile (default "neutral"). */
  tone?: NotificationTone;
  /** Replaces the tone's default icon. */
  icon?: Icon;
};

/** What `renderLink` receives: spread it on the link element (a router link). */
export type NotificationLinkProps = {
  className: string;
  children: ReactNode;
  onClick: () => void;
};

/** One day of notifications, newest first. */
export type NotificationGroup = {
  /** The local day as "2026-12-08"; "invalid" for items without a valid time. */
  key: string;
  kind: "today" | "yesterday" | "date";
  /** Local midnight of the day (an invalid date for the "invalid" group). */
  day: Date;
  items: NotificationItem[];
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Groups notifications by local calendar day, newest day first and newest
 * item first within a day. A time later than today (a clock a little ahead)
 * counts as today; items without a valid time come last.
 */
export function groupNotificationsByDay(
  items: readonly NotificationItem[],
  now: Date | number = Date.now(),
): NotificationGroup[] {
  const today = startOfDay(new Date(now));
  const yesterday = addDays(today, -1);
  const stamp = (item: NotificationItem) => {
    const t = item.time.getTime();
    return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
  };
  const sorted = [...items].sort((a, b) => {
    const x = stamp(a);
    const y = stamp(b);
    return x === y ? 0 : y > x ? 1 : -1;
  });

  const groups: NotificationGroup[] = [];
  const byKey = new Map<string, NotificationGroup>();
  for (const item of sorted) {
    let day = startOfDay(item.time);
    const valid = !Number.isNaN(day.getTime());
    if (valid && day.getTime() > today.getTime()) day = today;
    const key = valid ? `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}` : "invalid";
    let group = byKey.get(key);
    if (!group) {
      const kind =
        valid && isSameDay(day, today) ? "today" : valid && isSameDay(day, yesterday) ? "yesterday" : "date";
      group = { key, kind, day, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

/** How many of the notifications are unread (`read` is not true). */
export function countUnreadNotifications(items: readonly NotificationItem[]): number {
  let count = 0;
  for (const item of items) if (!item.read) count++;
  return count;
}

const toneIcons: Record<NotificationTone, Icon> = {
  info: InfoIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  danger: CircleAlertIcon,
  neutral: BellIcon,
};

const toneTiles: Record<NotificationTone, string> = {
  info: "border-(--status-info-border) bg-(--status-info-bg) text-(--status-info-fg)",
  success: "border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)",
  warning: "border-(--status-warning-border) bg-(--status-warning-bg) text-(--status-warning-fg)",
  danger: "border-(--status-danger-border) bg-(--status-danger-bg) text-(--status-danger-fg)",
  neutral: "border-(--status-neutral-border) bg-(--status-neutral-bg) text-(--status-neutral-fg)",
};

// A row is at least 56px tall, so it is a touch target on phones too. The
// focus ring is inset: the list clips its rows.
const rowClass =
  "flex min-h-14 w-full min-w-0 items-start gap-3 px-4 py-3 text-left outline-none [overflow-wrap:anywhere]";
const rowActionClass =
  "cursor-pointer transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:bg-(--surface-hover) focus-visible:shadow-[inset_0_0_0_2px_var(--focus-ring)] active:bg-(--surface-active)";

function NotificationRow({
  item,
  unreadLabel,
  onItemClick,
  renderLink,
}: {
  item: NotificationItem;
  unreadLabel: string;
  onItemClick?: (item: NotificationItem) => void;
  renderLink?: (item: NotificationItem, props: NotificationLinkProps) => ReactNode;
}) {
  const tone = item.tone ?? "neutral";
  const ItemIcon = item.icon ?? toneIcons[tone];
  const unread = !item.read;
  const actionable = Boolean(onItemClick || renderLink);
  const className = cn(rowClass, actionable && rowActionClass, unread && "bg-brand-subtle/40");
  const content = (
    <>
      <span
        aria-hidden
        data-slot="notification-icon"
        className={cn("grid size-9 shrink-0 place-items-center rounded-lg border", toneTiles[tone])}
      >
        <ItemIcon className="size-4.5" />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-baseline justify-between gap-2">
          <span
            data-slot="notification-title"
            className={cn(
              "min-w-0 text-sm",
              unread ? "font-semibold text-strong" : "font-normal text-foreground",
            )}
          >
            {item.title}
          </span>
          <RelativeTime date={item.time} tooltip={false} className="shrink-0 text-muted-foreground text-xs" />
        </span>
        {item.body ? (
          <span data-slot="notification-body" className="line-clamp-2 text-muted-foreground text-sm">
            {item.body}
          </span>
        ) : null}
      </span>
      {/* Always reserved, so marking a row read does not shift its text. */}
      <span className="mt-1.5 size-2 shrink-0">
        {unread ? (
          <>
            <span aria-hidden data-slot="notification-dot" className="block size-2 rounded-full bg-primary" />
            <span className="sr-only">{unreadLabel}</span>
          </>
        ) : null}
      </span>
    </>
  );

  let row: ReactNode;
  if (renderLink) {
    row = renderLink(item, { className, children: content, onClick: () => onItemClick?.(item) });
  } else if (onItemClick) {
    row = (
      <button type="button" className={className} onClick={() => onItemClick(item)}>
        {content}
      </button>
    );
  } else {
    row = <div className={className}>{content}</div>;
  }
  return (
    <li data-slot="notification-item" data-unread={unread || undefined} data-tone={tone}>
      {row}
    </li>
  );
}

const skeletonRows = ["a", "b", "c", "d", "e", "f", "g", "h"];

export type NotificationListProps = Omit<ComponentProps<"div">, "children"> & {
  items: readonly NotificationItem[];
  /** Called when a row is chosen (also for rows rendered by `renderLink`). */
  onItemClick?: (item: NotificationItem) => void;
  /** Renders a row as a router link: spread the given props on the link. */
  renderLink?: (item: NotificationItem, props: NotificationLinkProps) => ReactNode;
  /** Shows row-shaped skeletons instead of the items. */
  loading?: boolean;
  /** How many skeleton rows while loading (at most 8). */
  skeletonCount?: number;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  loadingLabel?: string;
  /** Screen-reader text of the unread dot. */
  unreadLabel?: string;
  todayLabel?: string;
  yesterdayLabel?: string;
};

/**
 * The notifications grouped by day, for a full page or any container (the
 * panel uses it). Loading shows skeleton rows; no items show an empty state.
 */
export function NotificationList({
  items,
  onItemClick,
  renderLink,
  loading = false,
  skeletonCount = 4,
  emptyTitle = "Bildirim yok",
  emptyDescription = "Yeni bildirimler burada görünür.",
  loadingLabel = "Bildirimler yükleniyor",
  unreadLabel = "okunmadı",
  todayLabel = "Bugün",
  yesterdayLabel = "Dün",
  className,
  ...props
}: NotificationListProps) {
  const id = useId();
  // Day labels only change at midnight: group again then, not on every tick.
  const today = startOfDay(new Date(useNow())).getTime();
  const groups = useMemo(() => groupNotificationsByDay(items, today), [items, today]);

  if (loading) {
    return (
      <div
        data-slot="notification-list"
        role="status"
        aria-busy="true"
        className={cn("divide-y", className)}
        {...props}
      >
        <span className="sr-only">{loadingLabel}</span>
        {skeletonRows.slice(0, Math.max(1, skeletonCount)).map((row) => (
          <div key={row} aria-hidden className="flex min-h-14 items-start gap-3 px-4 py-3">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="grid min-w-0 flex-1 gap-2 pt-0.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div data-slot="notification-list" className={className} {...props}>
        <EmptyState icon={BellOffIcon} title={emptyTitle}>
          {emptyDescription}
        </EmptyState>
      </div>
    );
  }

  return (
    <div data-slot="notification-list" className={className} {...props}>
      {groups.map((group) => {
        const label =
          group.kind === "today"
            ? todayLabel
            : group.kind === "yesterday"
              ? yesterdayLabel
              : Number.isNaN(group.day.getTime())
                ? "—"
                : formatDay(group.day);
        return (
          <section
            key={group.key}
            data-slot="notification-group"
            aria-labelledby={`${id}-${group.key}`}
            className="border-t first:border-t-0"
          >
            <h3
              id={`${id}-${group.key}`}
              className="border-b bg-(--surface-sunken) px-4 py-1.5 font-medium text-muted-foreground text-xs"
            >
              {label}
            </h3>
            <ul className="divide-y">
              {group.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  unreadLabel={unreadLabel}
                  onItemClick={onItemClick}
                  renderLink={renderLink}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * A bell button with the unread count that opens the notifications: a
 * popover on desktop, a titled bottom sheet on phones. Put it in the app
 * bar's actions.
 */
export function NotificationPanel({
  items,
  unreadCount,
  loading = false,
  onItemClick,
  renderLink,
  onMarkAllRead,
  footer,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  closeOnSelect = true,
  title = "Bildirimler",
  triggerLabel = "Bildirimler",
  markAllReadLabel = "Tümünü okundu say",
  closeLabel = "Kapat",
  unreadSummary = (count) => (count > 0 ? `${count} okunmamış` : "Hepsi okundu"),
  listProps,
  mobile,
  className,
  ...props
}: Omit<ComponentProps<"button">, "title" | "children"> & {
  items: readonly NotificationItem[];
  /** The number on the bell; derived from `items` unless given (paged feeds). */
  unreadCount?: number;
  loading?: boolean;
  onItemClick?: (item: NotificationItem) => void;
  renderLink?: (item: NotificationItem, props: NotificationLinkProps) => ReactNode;
  /** Shows the "Tümünü okundu say" action; called when it is pressed. */
  onMarkAllRead?: () => void;
  /** Below the list: a "Tümünü gör" link, a settings button. */
  footer?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Closes the panel when a row is chosen (default true). */
  closeOnSelect?: boolean;
  /** Heading of the panel (and the sheet's accessible title). */
  title?: string;
  /** Accessible name of the bell. */
  triggerLabel?: string;
  markAllReadLabel?: string;
  closeLabel?: string;
  /** Text for a number of unread notifications: the sheet's status line and the bell's name. */
  unreadSummary?: (count: number) => string;
  /** Texts of the list inside: `emptyTitle`, `todayLabel`, … */
  listProps?: Omit<NotificationListProps, "items" | "loading" | "onItemClick" | "renderLink">;
  /** Forces the phone (true) or desktop (false) layout. */
  mobile?: boolean;
}) {
  const sheet = useIsMobile(mobile);
  const titleId = useId();
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = openProp ?? innerOpen;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };

  const unread = unreadCount ?? countUnreadNotifications(items);
  const select = (item: NotificationItem) => {
    onItemClick?.(item);
    if (closeOnSelect) setOpen(false);
  };

  const bell = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-slot="notification-panel-trigger"
      aria-label={unread > 0 ? `${triggerLabel}, ${unreadSummary(unread)}` : triggerLabel}
      className={className}
      {...props}
    >
      <BellIcon />
    </Button>
  );
  const list = (
    <NotificationList
      {...listProps}
      items={items}
      loading={loading}
      onItemClick={onItemClick || renderLink ? select : undefined}
      renderLink={renderLink}
    />
  );
  const markAll = onMarkAllRead ? (
    <Button type="button" variant="ghost" size="sm" disabled={unread === 0} onClick={onMarkAllRead}>
      <CheckCheckIcon />
      {markAllReadLabel}
    </Button>
  ) : null;

  if (sheet) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <BadgeAnchor count={unread}>
          <DrawerTrigger asChild>{bell}</DrawerTrigger>
        </BadgeAnchor>
        <DrawerContent side="bottom" size="auto" closeLabel={closeLabel} aria-describedby={undefined}>
          <DrawerHeader data-slot="notification-panel-header">
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div
            data-slot="notification-panel-actions"
            className="flex min-h-12 shrink-0 items-center justify-between gap-2 border-b px-5 py-1.5"
          >
            <span className="text-muted-foreground text-sm">{unreadSummary(unread)}</span>
            {markAll}
          </div>
          <DrawerBody className="p-0">{list}</DrawerBody>
          {footer ? (
            <DrawerFooter data-slot="notification-panel-footer" className="sm:justify-center">
              {footer}
            </DrawerFooter>
          ) : null}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <BadgeAnchor count={unread}>
        <PopoverTrigger asChild>{bell}</PopoverTrigger>
      </BadgeAnchor>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={8}
        aria-labelledby={titleId}
        className="flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-96 flex-col overflow-hidden p-0 shadow-(--shadow-lg)"
      >
        <div
          data-slot="notification-panel-header"
          className="flex shrink-0 items-center justify-between gap-2 border-b py-2 pr-2 pl-4"
        >
          <h2 id={titleId} className="font-semibold text-md text-strong">
            {title}
          </h2>
          {markAll}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{list}</div>
        {footer ? (
          <div
            data-slot="notification-panel-footer"
            className="flex shrink-0 justify-center border-t px-4 py-2"
          >
            {footer}
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
