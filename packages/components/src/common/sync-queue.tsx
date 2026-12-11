import {
  ClockIcon,
  CloudAlertIcon,
  CloudCheckIcon,
  CloudIcon,
  CloudOffIcon,
  CloudUploadIcon,
  RotateCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import { type ComponentProps, type ComponentType, type ReactNode, useEffect, useRef, useState } from "react";
import { formatBytes } from "../lib/format";
import { type SyncItem, type SyncStatus, type SyncSummary, sortSyncItems, syncSummary } from "../lib/sync";
import { useIsMobile } from "../lib/use-mobile";
import { useOnline } from "../lib/use-online";
import { cn } from "../lib/utils";
import { BadgeAnchor } from "../ui/badge";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Progress } from "../ui/progress";
import { ConfirmDialog } from "./dialogs";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "./drawer";
import { RelativeTime } from "./relative-time";
import { Spinner } from "./spinner";

/*
 * Records saved in the field without a connection: what still waits to be
 * sent, what failed and why, and the button that sends it all. The list
 * (`SyncQueue`) is for a page or a panel; `SyncQueueButton` is the cloud in
 * the app bar that counts the records and opens the list (a popover, a
 * bottom sheet on phones). The application stores and sends the records.
 *
 *   <SyncQueueButton items={queue} onSendAll={sendAll} onRetry={send} onRemove={remove} />
 */

/** A record of the queue, with an icon for its kind. */
export type SyncQueueItem = SyncItem & { icon?: ComponentType<{ className?: string }> };

/** The texts of `SyncQueue` and `SyncQueueButton`. */
export type SyncQueueLabels = {
  title: string;
  /** The line that says how the queue stands; also the button's name. */
  headline: (summary: SyncSummary, online: boolean) => string;
  /** Second line of the headline while offline. */
  offlineHint: string;
  lastSent: string;
  status: Record<SyncStatus, string>;
  sendAll: string;
  sending: string;
  retry: (title: string) => string;
  remove: (title: string) => string;
  dismiss: (title: string) => string;
  removeTitle: string;
  removeText: (title: string) => string;
  removeConfirm: string;
  removing: string;
  empty: string;
  close: string;
};

const defaultLabels: SyncQueueLabels = {
  title: "Gönderilecek kayıtlar",
  headline: (s, online) => {
    if (!s.pending) return s.sent ? "Tüm kayıtlar gönderildi" : "Gönderilecek kayıt yok";
    if (!online) return `${s.pending} kayıt bu cihazda bekliyor`;
    if (s.sending) return `Gönderiliyor, ${s.pending} kayıt kaldı`;
    if (s.failed) return `${s.failed} kayıt gönderilemedi`;
    return `${s.waiting} kayıt gönderilmeyi bekliyor`;
  },
  offlineHint: "İnternet yok. Bağlantı gelince gönderebilirsiniz.",
  lastSent: "Son gönderim",
  status: {
    waiting: "Bekliyor",
    sending: "Gönderiliyor",
    failed: "Gönderilemedi",
    sent: "Gönderildi",
  },
  sendAll: "Şimdi gönder",
  sending: "Gönderiliyor…",
  retry: (title) => `${title}: yeniden gönder`,
  remove: (title) => `${title}: sil`,
  dismiss: (title) => `${title}: listeden kaldır`,
  removeTitle: "Gönderilmemiş kayıt silinsin mi?",
  removeText: (title) => `“${title}” henüz gönderilmedi. Silerseniz geri getirilemez.`,
  removeConfirm: "Kaydı sil",
  removing: "Siliniyor…",
  empty: "Çevrimdışı kaydettikleriniz burada görünür.",
  close: "Kapat",
};

type Tone = { icon: ComponentType<{ className?: string }>; tile: string };

const tones: Record<SyncStatus | "offline", Tone> = {
  offline: {
    icon: CloudOffIcon,
    tile: "border-(--status-warning-border) bg-(--status-warning-bg) text-(--status-warning-fg)",
  },
  waiting: {
    icon: CloudIcon,
    tile: "border-(--status-neutral-border) bg-(--status-neutral-bg) text-(--status-neutral-fg)",
  },
  sending: {
    icon: CloudUploadIcon,
    tile: "border-(--status-info-border) bg-(--status-info-bg) text-(--status-info-fg)",
  },
  failed: {
    icon: CloudAlertIcon,
    tile: "border-(--status-danger-border) bg-(--status-danger-bg) text-(--status-danger-fg)",
  },
  sent: {
    icon: CloudCheckIcon,
    tile: "border-(--status-success-border) bg-(--status-success-bg) text-(--status-success-fg)",
  },
};

function toneOf(summary: SyncSummary, online: boolean): Tone {
  return tones[summary.pending && !online ? "offline" : summary.state];
}

export type SyncQueueProps = Omit<ComponentProps<"div">, "children"> & {
  items: readonly SyncQueueItem[];
  /** Whether there is a connection; the browser's own state by default. */
  online?: boolean;
  /** Shows "Şimdi gönder": sends everything that waits or failed. */
  onSendAll?: () => void;
  /** Shows the retry button of a failed record. */
  onRetry?: (item: SyncQueueItem) => void;
  /** Shows the delete button; a record not sent yet asks first. A promise keeps the dialog waiting. */
  onRemove?: (item: SyncQueueItem) => unknown | Promise<unknown>;
  /** Makes the rows open their record. */
  onOpen?: (item: SyncQueueItem) => void;
  /** When a record was last sent. */
  lastSentAt?: Date;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<SyncQueueLabels>;
};

/**
 * The queue as a list: a headline with the send button, then the failed
 * records, those being sent, the waiting and the sent ones. Deleting a
 * record that was not sent asks first, for it exists only on the device.
 */
export function SyncQueue({
  items,
  online: onlineProp,
  onSendAll,
  onRetry,
  onRemove,
  onOpen,
  lastSentAt,
  labels,
  className,
  ...props
}: SyncQueueProps) {
  const texts = { ...defaultLabels, ...labels };
  const browserOnline = useOnline();
  const online = onlineProp ?? browserOnline;
  const summary = syncSummary(items);
  const Head = toneOf(summary, online);
  const [removing, setRemoving] = useState<SyncQueueItem | null>(null);
  // Keeps the name in the dialog while it closes.
  const [lastRemoving, setLastRemoving] = useState<SyncQueueItem | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // A removed row takes the focus with it: give it to the list.
  const refocus = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the rows change
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    if (document.activeElement === document.body) root.current?.focus({ preventScroll: true });
  }, [items]);

  const remove = (item: SyncQueueItem) => {
    if (item.status === "sent") {
      refocus.current = true;
      void onRemove?.(item);
    } else {
      setRemoving(item);
      setLastRemoving(item);
    }
  };

  return (
    <div
      ref={root}
      tabIndex={-1}
      data-slot="sync-queue"
      data-state={summary.state}
      className={cn("grid outline-none", className)}
      {...props}
    >
      <div className="flex flex-wrap items-center gap-3 p-4">
        <span
          aria-hidden
          className={cn("grid size-10 shrink-0 place-items-center rounded-lg border", Head.tile)}
        >
          <Head.icon className="size-5" />
        </span>
        <div className="grid min-w-40 flex-1 gap-0.5">
          <p role="status" className="font-medium text-sm text-strong">
            {texts.headline(summary, online)}
          </p>
          <p className="text-muted-foreground text-xs">
            {items.length === 0 ? (
              texts.empty
            ) : summary.pending && !online ? (
              texts.offlineHint
            ) : (
              <>
                {summary.bytes > 0 ? <span className="tabular">{formatBytes(summary.bytes)}</span> : null}
                {summary.bytes > 0 && lastSentAt ? " · " : null}
                {lastSentAt ? (
                  <>
                    {texts.lastSent} <RelativeTime date={lastSentAt} tooltip={false} />
                  </>
                ) : null}
              </>
            )}
          </p>
        </div>
        {onSendAll && summary.pending > 0 ? (
          <Button
            type="button"
            className="max-sm:w-full"
            disabled={!online || summary.waiting + summary.failed === 0}
            loading={online && summary.sending > 0}
            loadingText={texts.sending}
            onClick={onSendAll}
          >
            <CloudUploadIcon />
            {texts.sendAll}
          </Button>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul aria-label={texts.title} className="divide-y border-t">
          {sortSyncItems(items).map((item) => (
            <SyncRow
              key={item.id}
              item={item}
              online={online}
              texts={texts}
              onRetry={onRetry ? () => onRetry(item) : undefined}
              onRemove={onRemove ? () => remove(item) : undefined}
              onOpen={onOpen ? () => onOpen(item) : undefined}
            />
          ))}
        </ul>
      ) : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        tone="danger"
        title={texts.removeTitle}
        description={texts.removeText(lastRemoving?.title ?? "")}
        confirmLabel={texts.removeConfirm}
        pendingLabel={texts.removing}
        onConfirm={async () => {
          if (!removing) return;
          refocus.current = true;
          await onRemove?.(removing);
        }}
      />
    </div>
  );
}

function SyncRow({
  item,
  online,
  texts,
  onRetry,
  onRemove,
  onOpen,
}: {
  item: SyncQueueItem;
  online: boolean;
  texts: SyncQueueLabels;
  onRetry?: () => void;
  onRemove?: () => void;
  onOpen?: () => void;
}) {
  const { status } = item;
  const Icon = item.icon ?? (status === "waiting" ? ClockIcon : tones[status].icon);
  return (
    <li
      data-slot="sync-item"
      data-status={status}
      className={cn(
        "relative flex items-start gap-3 px-4 py-3",
        onOpen && "transition-colors duration-(--duration-fast) pointer-fine:hover:bg-(--surface-hover)",
      )}
    >
      <span
        aria-hidden
        className={cn("grid size-9 shrink-0 place-items-center rounded-lg border", tones[status].tile)}
      >
        {status === "sending" ? <Spinner aria-hidden /> : <Icon className="size-4.5" />}
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 gap-0.5">
            {onOpen ? (
              <button
                type="button"
                onClick={onOpen}
                // The whole row opens the record.
                className="min-w-0 truncate text-start font-medium text-sm text-strong outline-none before:absolute before:inset-0 before:content-[''] focus-visible:before:shadow-[inset_0_0_0_2px_var(--focus-ring)]"
              >
                {item.title}
              </button>
            ) : (
              <p className="truncate font-medium text-sm text-strong">{item.title}</p>
            )}
            {item.description ? (
              <p className="truncate text-muted-foreground text-xs">{item.description}</p>
            ) : null}
          </div>
          {/* Above the row's own hit area. */}
          <div className="relative -my-1 -me-2 flex shrink-0 items-center">
            {status === "failed" && onRetry ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!online}
                aria-label={texts.retry(item.title)}
                onClick={onRetry}
              >
                <RotateCwIcon />
              </Button>
            ) : null}
            {onRemove && status !== "sending" ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={status === "sent" ? texts.dismiss(item.title) : texts.remove(item.title)}
                onClick={onRemove}
              >
                {status === "sent" ? <XIcon /> : <Trash2Icon />}
              </Button>
            ) : null}
          </div>
        </div>
        <p className="text-muted-foreground text-xs">
          <span
            className={cn(
              status === "failed" && "font-medium text-(--status-danger-fg)",
              status === "sent" && "text-(--status-success-fg)",
            )}
          >
            {texts.status[status]}
          </span>
          {" · "}
          <RelativeTime date={item.createdAt} tooltip={false} />
          {item.size ? <span className="whitespace-nowrap tabular"> · {formatBytes(item.size)}</span> : null}
        </p>
        {status === "failed" && item.error ? (
          <p className="text-(--status-danger-fg) text-xs leading-relaxed">{item.error}</p>
        ) : null}
        {status === "sending" ? (
          <Progress
            value={item.progress ?? null}
            aria-label={`${item.title}: ${texts.status.sending}`}
            className="mt-1.5 h-1.5"
          />
        ) : null}
      </div>
    </li>
  );
}

/**
 * A cloud button for the app bar: its icon says how the queue stands, the
 * count how many records are not sent yet (red when one failed). It opens
 * the queue in a popover, on phones in a bottom sheet.
 */
export function SyncQueueButton({
  items,
  online: onlineProp,
  labels,
  footer,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  mobile,
  className,
  onSendAll,
  onRetry,
  onRemove,
  onOpen,
  lastSentAt,
  ...props
}: Omit<ComponentProps<"button">, "children"> &
  Pick<
    SyncQueueProps,
    "items" | "online" | "labels" | "onSendAll" | "onRetry" | "onRemove" | "onOpen" | "lastSentAt"
  > & {
    /** Below the list: a link to a full page. */
    footer?: ReactNode;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** Forces the phone (true) or desktop (false) layout. */
    mobile?: boolean;
  }) {
  const texts = { ...defaultLabels, ...labels };
  const sheet = useIsMobile(mobile);
  const browserOnline = useOnline();
  const online = onlineProp ?? browserOnline;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = openProp ?? innerOpen;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInnerOpen(next);
    onOpenChange?.(next);
  };
  const summary = syncSummary(items);
  const Icon = toneOf(summary, online).icon;

  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      data-slot="sync-queue-trigger"
      aria-label={texts.headline(summary, online)}
      className={className}
      {...props}
    >
      <Icon />
    </Button>
  );
  const badge = summary.failed ? "destructive" : "default";
  const list = (
    <SyncQueue
      items={items}
      online={online}
      labels={labels}
      onSendAll={onSendAll}
      onRetry={onRetry}
      onRemove={onRemove}
      onOpen={onOpen}
      lastSentAt={lastSentAt}
    />
  );

  if (sheet) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <BadgeAnchor count={summary.pending} variant={badge}>
          <DrawerTrigger asChild>{button}</DrawerTrigger>
        </BadgeAnchor>
        <DrawerContent side="bottom" size="auto" closeLabel={texts.close} aria-describedby={undefined}>
          <DrawerHeader>
            <DrawerTitle>{texts.title}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody className="p-0">
            {list}
            {footer ? <div className="flex justify-center border-t px-4 py-2">{footer}</div> : null}
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <BadgeAnchor count={summary.pending} variant={badge}>
        <PopoverTrigger asChild>{button}</PopoverTrigger>
      </BadgeAnchor>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={8}
        aria-label={texts.title}
        className="flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[26rem] flex-col overflow-hidden p-0 shadow-(--shadow-lg)"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{list}</div>
        {footer ? <div className="flex shrink-0 justify-center border-t px-4 py-2">{footer}</div> : null}
      </PopoverContent>
    </Popover>
  );
}
