import {
  ActivityIcon,
  AppWindowIcon,
  ArchiveRestoreIcon,
  ArrowRightIcon,
  AtSignIcon,
  BracesIcon,
  ChevronDownIcon,
  ClockIcon,
  CpuIcon,
  FingerprintIcon,
  GitCompareArrowsIcon,
  GlobeIcon,
  HistoryIcon,
  IdCardIcon,
  KeyRoundIcon,
  LockIcon,
  type LucideIcon,
  MailIcon,
  MessageSquareQuoteIcon,
  MinusIcon,
  MonitorSmartphoneIcon,
  PencilIcon,
  PlusIcon,
  SearchXIcon,
  TagIcon,
  Trash2Icon,
  TriangleAlertIcon,
  Undo2Icon,
} from "lucide-react";
import {
  type ComponentProps,
  lazy,
  type ReactNode,
  Suspense,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  type AuditActor,
  type AuditChange,
  type AuditChangeKind,
  type AuditEntry,
  type AuditRevertBlock,
  type AuditRevertPlan,
  type AuditStatus,
  auditChangeKind,
  auditDelta,
  auditStatus,
  diffWords,
  filterAudit,
  filterAuditChanges,
  formatAuditValue,
  groupAuditByDay,
  revertBlock,
  revertPlan,
  type TextSegment,
} from "../lib/audit";
import { formatDateTime, formatNumber, formatTime } from "../lib/format";
import { cn } from "../lib/utils";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { Skeleton } from "../ui/skeleton";
import { Textarea } from "../ui/textarea";
import { CopyButton } from "./copy-button";
import { Field } from "./field";
import { FilterChipGroup, FilterChipItem } from "./filter-chip";
import { SearchInput } from "./input-group";
import { JsonViewer } from "./json-viewer";
import { RelativeTime } from "./relative-time";
import { Segmented } from "./segmented";
import { EmptyState, ErrorState } from "./states";
import { UserAvatar } from "./user-avatar";

// Loaded when a revert is first asked for, like the dialogs of dialog-host: nothing
// imports ./dialogs statically, so they split into a chunk of their own.
const ConfirmDialog = lazy(() => import("./dialogs").then((m) => ({ default: m.ConfirmDialog })));

/*
 * The history of a record or of a system: AuditList lists who changed what,
 * by day; AuditViewer shows one record in full, field by field. Both can
 * revert a change: they show what reverting would do and what was changed
 * again since, then call onRevert. They never change the records themselves;
 * the application reverts, records that as a new entry and passes both back.
 *
 *   <AuditList entries={entries} value={id} onValueChange={setId} onRevert={revert} />
 *   <AuditViewer entry={selected} history={entries} onRevert={revert} onSelect={setId} />
 */

const defaultLabels = {
  actions: {
    create: "Oluşturma",
    update: "Güncelleme",
    delete: "Silme",
    restore: "Geri yükleme",
    revert: "Geri alma",
  } as Record<string, string>,
  statuses: { applied: "Uygulandı", reverted: "Geri alındı", failed: "Başarısız" } as Record<
    AuditStatus,
    string
  >,
  blocks: {
    reverted: "Bu değişiklik zaten geri alınmış.",
    failed: "Uygulanamayan bir işlem geri alınmaz.",
    blocked: "Bu işlem geri alınamaz.",
    unsupported: "Bu tür işlemler geri alınmaz.",
    empty: "Geri alınacak bir alan değişikliği yok.",
  } as Record<AuditRevertBlock, string>,
  effects: {
    values: "Aşağıdaki alanlar önceki değerlerine döner.",
    delete: "Bu işlemle oluşan kayıt silinir.",
    restore: "Silinen kayıt geri yüklenir.",
  } as Record<AuditRevertPlan["effect"], string>,
  system: "Sistem",
  search: "Kimlik, kayıt, kişi ya da alan ara",
  filter: "İşleme göre filtrele",
  empty: "Henüz değişiklik kaydı yok",
  noMatch: "Eşleşen kayıt yok",
  select: "Ayrıntıları görmek için bir kayıt seçin",
  loadMore: "Daha eski kayıtlar",
  today: "Bugün",
  yesterday: "Dün",
  before: "Önce",
  after: "Sonra",
  added: "Eklendi",
  removed: "Kaldırıldı",
  changed: "Değişti",
  allKinds: "Tümü",
  kindFilter: "Değişiklik türüne göre filtrele",
  searchFields: "Alan ya da değer ara",
  noFields: "Eşleşen alan yok",
  field: "Alan",
  value: "Değer",
  otherFields: "Diğer alanlar",
  showMore: "Daha fazla göster",
  moreFields: "alan daha",
  emptyValue: "(boş)",
  yes: "Evet",
  no: "Hayır",
  changes: "Değişiklikler",
  noChanges: "Bu kayıtta alan değişikliği yok.",
  reason: "Gerekçe",
  details: "Ayrıntılar",
  actor: "İşlemi yapan",
  metadata: "Ek bilgiler",
  raw: "Ham kayıt",
  recordId: "Kayıt kimliği",
  time: "Zaman",
  entityId: "Varlık kimliği",
  version: "Sürüm",
  email: "E-posta",
  sendMail: "E-posta gönder",
  actorId: "Kullanıcı kimliği",
  channel: "Kanal",
  ip: "IP adresi",
  userAgent: "Tarayıcı / cihaz",
  requestId: "İstek kimliği",
  sessionId: "Oturum",
  copy: "Kopyala",
  failedTitle: "İşlem uygulanamadı",
  revertedTitle: "Bu değişiklik geri alındı",
  revertsTitle: "Bu kayıt bir değişikliği geri alır",
  open: "Kaydı aç",
  revert: "Geri al",
  revertTitle: "Değişikliği geri al",
  revertReason: "Gerekçe (isteğe bağlı)",
  revertReasonRequired: "Gerekçe",
  revertNote: "Geri alma ayrı bir kayıt olarak tutulur; gerekirse o da geri alınabilir.",
  conflicts: "Sonradan yapılan işlemler var",
  conflictNow: "şimdiki değer",
  conflictRecord: "Kayıt sonradan yeniden işlendi",
  conflictAccept: "Sonraki değişikliklerin de kaybolacağını anladım",
  reverting: "Geri alınıyor…",
  cancel: "Vazgeç",
  done: "Değişiklik geri alındı",
};

/** Every text of the audit components. */
export type AuditLabels = typeof defaultLabels;
/** Texts to replace; the named groups (actions, statuses…) merge key by key. */
export type AuditLabelOverrides = {
  [K in keyof AuditLabels]?: AuditLabels[K] extends string ? string : Partial<AuditLabels[K]>;
};

function useLabels(overrides: AuditLabelOverrides | undefined): AuditLabels {
  return useMemo(() => {
    if (!overrides) return defaultLabels;
    return {
      ...defaultLabels,
      ...overrides,
      actions: { ...defaultLabels.actions, ...overrides.actions },
      statuses: { ...defaultLabels.statuses, ...overrides.statuses },
      blocks: { ...defaultLabels.blocks, ...overrides.blocks },
      effects: { ...defaultLabels.effects, ...overrides.effects },
    } as AuditLabels;
  }, [overrides]);
}

/** What the application is asked to do. */
export type AuditRevertRequest = {
  /** Why, as typed in the dialog. */
  reason?: string;
  /** The values to return to, and the conflicts the user accepted. */
  plan: AuditRevertPlan;
};
type Revert = (entry: AuditEntry, request: AuditRevertRequest) => unknown | Promise<unknown>;

type Look = {
  icon: LucideIcon;
  badge: "success" | "info" | "danger" | "brand" | "warning" | "neutral";
  tile: string;
};

const looks: Record<string, Look> = {
  create: {
    icon: PlusIcon,
    badge: "success",
    tile: "border-(--status-success-border) bg-(--status-success-bg) text-status-success-fg",
  },
  update: {
    icon: PencilIcon,
    badge: "info",
    tile: "border-(--status-info-border) bg-(--status-info-bg) text-status-info-fg",
  },
  delete: {
    icon: Trash2Icon,
    badge: "danger",
    tile: "border-(--status-danger-border) bg-(--status-danger-bg) text-status-danger-fg",
  },
  restore: {
    icon: ArchiveRestoreIcon,
    badge: "brand",
    tile: "border-(--border-brand)/30 bg-brand-subtle text-brand-ink",
  },
  revert: {
    icon: Undo2Icon,
    badge: "warning",
    tile: "border-(--status-warning-border) bg-(--status-warning-bg) text-status-warning-fg",
  },
};
const otherLook: Look = {
  icon: ActivityIcon,
  badge: "neutral",
  tile: "border-(--status-neutral-border) bg-(--status-neutral-bg) text-status-neutral-fg",
};
const lookOf = (action: string) => (Object.hasOwn(looks, action) ? (looks[action] ?? otherLook) : otherLook);
const actionName = (action: string, labels: AuditLabels) =>
  Object.hasOwn(labels.actions, action) ? (labels.actions[action] ?? action) : action;

const isBlank = (value: unknown) => value === null || value === undefined || value === "";
const fieldName = (change: AuditChange) => change.label ?? change.field;

function valueText(change: AuditChange | undefined, value: unknown, labels: AuditLabels, timeZone?: string) {
  return formatAuditValue(value, change, {
    timeZone,
    empty: labels.emptyValue,
    yes: labels.yes,
    no: labels.no,
  });
}

function ActorAvatar({ actor, className }: { actor: AuditActor | null; className?: string }) {
  if (actor) return <UserAvatar name={actor.name} src={actor.src} className={className} />;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full border bg-(--surface-muted) text-muted-foreground",
        className,
      )}
    >
      <CpuIcon className="size-1/2" />
    </span>
  );
}

function StatusMark({ status, labels }: { status: AuditStatus; labels: AuditLabels }) {
  const Icon = status === "failed" ? TriangleAlertIcon : status === "reverted" ? Undo2Icon : null;
  return (
    <Badge variant={status === "failed" ? "danger" : status === "reverted" ? "warning" : "success"} size="sm">
      {Icon ? <Icon /> : null}
      {labels.statuses[status]}
    </Badge>
  );
}

// ── Revert ──────────────────────────────────────────────────────────────

function useRevert() {
  const [asked, setAsked] = useState<{ entry: AuditEntry; round: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  return {
    asked,
    open,
    reset: () => {
      setOpen(false);
      setAsked(null);
    },
    ask: (entry: AuditEntry, from: HTMLElement) => {
      setOpener(from);
      setAsked((last) => ({ entry, round: (last?.round ?? 0) + 1 }));
      setOpen(true);
    },
    change: (next: boolean) => {
      setOpen(next);
      if (next || !opener) return;
      // Back to where the user was; after a revert the button is gone, so to
      // its row or panel. Waits for the dialog to let go of the focus.
      const home = opener.closest<HTMLElement>("[data-audit-home]");
      window.setTimeout(() => {
        const usable = opener.isConnected && !(opener as HTMLButtonElement).disabled;
        const panel = home?.matches("[tabindex]") ? home : home?.querySelector<HTMLElement>("button");
        (usable ? opener : panel)?.focus();
      }, 50);
    },
  };
}

// Rows the dialog spells out before it only counts them.
const dialogRows = 50;
const dialogConflicts = 5;

function RevertDialog({
  entry,
  history,
  open,
  onOpenChange,
  onRevert,
  requireReason,
  labels,
  timeZone,
}: {
  entry: AuditEntry;
  history: readonly AuditEntry[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRevert: Revert;
  requireReason: boolean;
  labels: AuditLabels;
  timeZone?: string;
}) {
  // Planned once, when asked: the records move on while the dialog closes.
  const [plan] = useState(() => revertPlan(entry, history));
  const [reason, setReason] = useState("");
  const [accepted, setAccepted] = useState(false);
  const reasonId = useId();
  const acceptId = useId();
  // How a conflicting field is shown; masked if either record calls it sensitive.
  const specOf = (field: string, later: AuditEntry): AuditChange | undefined => {
    const own = plan.changes.find((c) => c.change.field === field)?.change;
    const theirs = later.changes?.find((c) => c.field === field);
    const spec = own ?? theirs;
    return spec && { ...spec, sensitive: own?.sensitive || theirs?.sensitive };
  };

  return (
    <Suspense fallback={null}>
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        icon={false}
        tone={plan.effect === "delete" ? "danger" : "neutral"}
        title={labels.revertTitle}
        description={labels.effects[plan.effect]}
        confirmLabel={labels.revert}
        pendingLabel={labels.reverting}
        cancelLabel={labels.cancel}
        confirmDisabled={(requireReason && !reason.trim()) || (plan.conflicts.length > 0 && !accepted)}
        onConfirm={() => {
          const result = onRevert(entry, { reason: reason.trim() || undefined, plan });
          if (result instanceof Promise) return result.then(() => void toast.success(labels.done));
          toast.success(labels.done);
          return result;
        }}
      >
        <div className="relative -mx-1 grid max-h-[60dvh] min-w-0 gap-3 overflow-y-auto px-1 text-left">
          <p className="rounded-lg border bg-(--surface-muted)/60 px-3 py-2 text-sm [overflow-wrap:anywhere]">
            {entry.entity.typeLabel ? (
              <span className="text-muted-foreground">{entry.entity.typeLabel} · </span>
            ) : null}
            <span className="font-medium">{entry.entity.label ?? entry.entity.id}</span>
            <span className="ml-2 whitespace-nowrap font-mono text-muted-foreground text-xs">{entry.id}</span>
          </p>
          {plan.changes.length ? (
            // Scrolls by itself, so the reason below stays in sight.
            <div className="relative max-h-[26dvh] shrink-0 overflow-y-auto rounded-lg border">
              <ul className="divide-y">
                {plan.changes.slice(0, dialogRows).map(({ change, from, to }) => (
                  <li
                    key={change.field}
                    className="grid gap-x-3 gap-y-0.5 px-3 py-1.5 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-baseline"
                  >
                    <span className="truncate text-muted-foreground">{fieldName(change)}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      {plan.effect === "restore" ? null : (
                        <del className="relative min-w-0 truncate text-muted-foreground">
                          <span className="sr-only">{labels.before}: </span>
                          {valueText(change, from, labels, timeZone)}
                        </del>
                      )}
                      {plan.effect === "values" ? (
                        <ArrowRightIcon aria-hidden className="size-3 shrink-0 text-muted-foreground" />
                      ) : null}
                      {plan.effect === "delete" ? null : (
                        <ins className="relative min-w-0 truncate font-medium text-strong no-underline">
                          <span className="sr-only">{labels.after}: </span>
                          {valueText(change, to, labels, timeZone)}
                        </ins>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              {plan.changes.length > dialogRows ? (
                <p className="border-t px-3 py-1.5 text-muted-foreground text-xs">
                  +{formatNumber(plan.changes.length - dialogRows)} {labels.moreFields}
                </p>
              ) : null}
            </div>
          ) : null}
          {plan.conflicts.length ? (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>{labels.conflicts}</AlertTitle>
              <AlertDescription>
                <ul className="grid gap-1">
                  {plan.conflicts.slice(0, dialogConflicts).map((conflict) => {
                    const change = conflict.field ? specOf(conflict.field, conflict.entry) : undefined;
                    return (
                      <li key={`${conflict.field}-${conflict.entry.id}`} className="[overflow-wrap:anywhere]">
                        {change
                          ? `${fieldName(change)}: ${labels.conflictNow} ${valueText(change, conflict.value, labels, timeZone)}`
                          : labels.conflictRecord}{" "}
                        <span className="whitespace-nowrap">
                          ({conflict.entry.id} · {conflict.entry.actor?.name ?? labels.system})
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {plan.conflicts.length > dialogConflicts ? (
                  <p>
                    +{formatNumber(plan.conflicts.length - dialogConflicts)} {labels.moreFields}
                  </p>
                ) : null}
                <label
                  htmlFor={acceptId}
                  className="mt-1 flex min-h-10 items-center gap-2.5 font-medium md:min-h-[max(var(--control-h-sm),2rem)]"
                >
                  <Checkbox
                    id={acceptId}
                    checked={accepted}
                    onCheckedChange={(v) => setAccepted(v === true)}
                  />
                  {labels.conflictAccept}
                </label>
              </AlertDescription>
            </Alert>
          ) : null}
          <Field
            label={requireReason ? labels.revertReasonRequired : labels.revertReason}
            required={requireReason}
            htmlFor={reasonId}
          >
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required={requireReason}
              minRows={2}
              maxRows={6}
            />
          </Field>
          <p className="text-muted-foreground text-xs">{labels.revertNote}</p>
        </div>
      </ConfirmDialog>
    </Suspense>
  );
}

// ── List ────────────────────────────────────────────────────────────────

function ChangeSummary({
  changes,
  labels,
  timeZone,
}: {
  changes: AuditChange[];
  labels: AuditLabels;
  timeZone?: string;
}) {
  const state = changes.find((change) => change.kind === "status");
  const others = changes.filter((change) => change !== state);
  if (!changes.length) return null;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs">
      {state ? (
        <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
          <Badge variant="neutral" size="sm">
            {valueText(state, state.before, labels, timeZone)}
          </Badge>
          <ArrowRightIcon aria-hidden className="size-3 shrink-0" />
          <span className="sr-only">{labels.after}:</span>
          <Badge variant="brand" size="sm">
            {valueText(state, state.after, labels, timeZone)}
          </Badge>
        </span>
      ) : null}
      {others.length ? (
        <span className="min-w-0 truncate">
          {others.slice(0, 2).map(fieldName).join(", ")}
          {others.length > 2 ? ` +${others.length - 2}` : ""}
        </span>
      ) : null}
    </span>
  );
}

function Row({
  entry,
  selected,
  onSelect,
  onRevert,
  labels,
  timeZone,
}: {
  entry: AuditEntry;
  selected: boolean;
  onSelect?: (id: string) => void;
  onRevert?: (entry: AuditEntry, from: HTMLElement) => void;
  labels: AuditLabels;
  timeZone?: string;
}) {
  const look = lookOf(entry.action);
  const Icon = look.icon;
  const status = auditStatus(entry);
  const canRevert = onRevert !== undefined && revertBlock(entry) === null;
  // Without a selection handler there is nothing to press.
  const Body = onSelect ? "button" : "div";
  return (
    <li
      data-audit-home=""
      // Where the focus returns after a revert when the row is not a button.
      tabIndex={onSelect ? undefined : -1}
      // The rail joining the day's records runs through the avatars.
      className="group/row relative before:absolute before:inset-y-0 before:left-[2.125rem] before:z-[1] before:w-px before:bg-(--border-default) first:before:top-[1.875rem] last:before:bottom-auto last:before:h-[1.875rem] only:before:hidden"
    >
      <Body
        type={onSelect ? "button" : undefined}
        aria-current={selected ? "true" : undefined}
        onClick={onSelect ? () => onSelect(entry.id) : undefined}
        className={cn(
          "relative flex w-full items-start gap-3 px-4 py-3 text-left before:absolute before:inset-y-0 before:left-0 before:w-0.5 aria-[current=true]:bg-(--surface-brand-subtle) aria-[current=true]:before:bg-primary",
          onSelect &&
            "outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset)",
        )}
      >
        <span className="relative z-[2] shrink-0">
          <ActorAvatar actor={entry.actor} className="size-9" />
          <span aria-hidden className="-right-1.5 -bottom-1 absolute rounded-full bg-card">
            <span className={cn("grid size-5 place-items-center rounded-full border", look.tile)}>
              <Icon className="size-3" />
            </span>
          </span>
        </span>
        <span className="grid min-w-0 flex-1 grid-cols-1 gap-1.5">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate font-semibold text-sm text-strong">
              {entry.actor?.name ?? labels.system}
            </span>
            <time
              dateTime={entry.at.toISOString()}
              title={formatDateTime(entry.at, { timeZone })}
              className="ml-auto shrink-0 text-muted-foreground text-xs tabular"
            >
              {formatTime(entry.at, { timeZone })}
            </time>
          </span>
          {/* With large text the record's name moves under the badge instead of shrinking away. */}
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <Badge variant={look.badge} size="sm">
              <Icon />
              {actionName(entry.action, labels)}
            </Badge>
            <span className="min-w-0 truncate">
              {entry.entity.typeLabel ? (
                <span className="text-muted-foreground">{entry.entity.typeLabel} · </span>
              ) : null}
              <span
                className={cn("font-medium", status === "reverted" && "text-muted-foreground line-through")}
              >
                {entry.entity.label ?? entry.entity.id}
              </span>
            </span>
          </span>
          <ChangeSummary changes={entry.changes ?? []} labels={labels} timeZone={timeZone} />
          <span
            className={cn(
              "flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs",
              canRevert && "pr-24",
            )}
          >
            <span className="truncate font-mono">{entry.id}</span>
            {entry.entity.label ? <span className="truncate font-mono">{entry.entity.id}</span> : null}
            {status === "applied" ? null : <StatusMark status={status} labels={labels} />}
          </span>
        </span>
      </Body>
      {canRevert ? (
        // On the middle of the last line, whatever the button's height, so that it stays clear of the line above.
        <span className="absolute right-3 bottom-3 z-[3] flex h-6 items-center">
          <Button
            variant="outline"
            size="sm"
            aria-label={`${labels.revert}: ${entry.id}`}
            onClick={(e) => onRevert(entry, e.currentTarget)}
            // Always there for touch; a pointer reveals it on its row.
            className="pointer-fine:opacity-0 pointer-fine:focus-visible:opacity-100 pointer-fine:group-hover/row:opacity-100 pointer-fine:group-has-[[aria-current=true]]/row:opacity-100"
          >
            <Undo2Icon />
            {labels.revert}
          </Button>
        </span>
      ) : null}
    </li>
  );
}

/**
 * Audit records by day, newest first, with search and action filters. With
 * onRevert, records that can be reverted offer it.
 */
export function AuditList({
  entries,
  value,
  onValueChange,
  onRevert,
  requireReason = false,
  toolbar = true,
  loading = false,
  error,
  onRetry,
  hasMore = false,
  onLoadMore,
  now,
  timeZone,
  labels: overrides,
  className,
  ...props
}: Omit<ComponentProps<"section">, "children"> & {
  entries: readonly AuditEntry[];
  /** Id of the selected record. */
  value?: string | null;
  onValueChange?: (id: string) => void;
  /** Reverts a record; a promise keeps the dialog open until it settles. */
  onRevert?: Revert;
  requireReason?: boolean;
  /** Search and action filters. */
  toolbar?: boolean;
  loading?: boolean;
  /** What failed to load. */
  error?: string;
  onRetry?: () => void;
  hasMore?: boolean;
  onLoadMore?: () => void;
  /** The moment "Bugün" is counted from; now by default. */
  now?: Date;
  timeZone?: string;
  labels?: AuditLabelOverrides;
}) {
  const labels = useLabels(overrides);
  const [query, setQuery] = useState("");
  const [actions, setActions] = useState<string[]>([]);
  const revert = useRevert();
  // Typing stays quick in long histories: the list follows a beat later.
  const sought = useDeferredValue(query);
  const kinds = useMemo(() => {
    const count = new Map<string, number>();
    for (const entry of entries) count.set(entry.action, (count.get(entry.action) ?? 0) + 1);
    return [...count];
  }, [entries]);
  // A chosen action that left the records no longer filters.
  const chosen = actions.filter((action) => kinds.some(([kind]) => kind === action));
  const wanted = chosen.join("\n");
  const shown = useMemo(
    () => filterAudit(entries, { query: sought, actions: wanted ? wanted.split("\n") : [] }),
    [entries, sought, wanted],
  );
  const days = groupAuditByDay(shown, { timeZone, now, today: labels.today, yesterday: labels.yesterday });

  let content: ReactNode;
  if (loading)
    content = (
      <div aria-busy className="grid gap-5 p-4">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex gap-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  else if (error) content = <ErrorState message={error} onRetry={onRetry} />;
  else if (!shown.length)
    content = (
      <EmptyState
        icon={entries.length ? SearchXIcon : HistoryIcon}
        title={entries.length ? labels.noMatch : labels.empty}
      />
    );
  else
    content = days.map((day) => (
      <div key={day.key}>
        <h3 className="sticky top-0 z-10 flex items-center gap-2 border-b bg-(--surface-sunken) px-4 py-1.5 font-medium text-muted-foreground text-xs">
          {day.label}
          <span className="rounded-full bg-(--surface-muted) px-1.5 py-px tabular">{day.entries.length}</span>
        </h3>
        <ol className="border-b">
          {day.entries.map((entry) => (
            <Row
              key={entry.id}
              entry={entry}
              selected={entry.id === value}
              onSelect={onValueChange}
              onRevert={onRevert ? revert.ask : undefined}
              labels={labels}
              timeZone={timeZone}
            />
          ))}
        </ol>
      </div>
    ));

  return (
    <section data-slot="audit-list" className={cn("flex min-h-0 min-w-0 flex-col", className)} {...props}>
      {toolbar ? (
        <div className="grid shrink-0 gap-2 border-b p-3">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            placeholder={labels.search}
            aria-label={labels.search}
          />
          {kinds.length > 1 ? (
            <FilterChipGroup
              type="multiple"
              value={chosen}
              onValueChange={setActions}
              aria-label={labels.filter}
              className="scrollbar-none relative -mx-3 flex-nowrap overflow-x-auto px-3 py-0.5 *:shrink-0"
            >
              {kinds.map(([action, count]) => (
                <FilterChipItem key={action} value={action} icon={lookOf(action).icon} count={count}>
                  {actionName(action, labels)}
                </FilterChipItem>
              ))}
            </FilterChipGroup>
          ) : null}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {content}
        {hasMore && !loading && !error ? (
          <div className="flex justify-center p-3">
            <Button variant="ghost" size="sm" onClick={onLoadMore}>
              <ChevronDownIcon />
              {labels.loadMore}
            </Button>
          </div>
        ) : null}
      </div>
      {onRevert && revert.asked ? (
        <RevertDialog
          key={revert.asked.round}
          entry={revert.asked.entry}
          history={entries}
          open={revert.open}
          onOpenChange={revert.change}
          onRevert={onRevert}
          requireReason={requireReason}
          labels={labels}
          timeZone={timeZone}
        />
      ) : null}
    </section>
  );
}

// ── Viewer ──────────────────────────────────────────────────────────────

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid min-w-0 gap-2.5">
      <h3 className="flex items-center gap-2 font-semibold text-2xs text-muted-foreground uppercase tracking-(--tracking-caps)">
        {title}
        {aside}
      </h3>
      {children}
    </section>
  );
}

/** One line of the record's facts. */
type Fact = { icon: LucideIcon; label: string; value: ReactNode; copy?: string; mono?: boolean };

// Label and value on one line, the value moving under only when it cannot fit.
function Facts({ facts, copy, className }: { facts: Fact[]; copy: string; className?: string }) {
  return (
    <dl className={cn("min-w-0 divide-y overflow-hidden rounded-xl border", className)}>
      {facts.map(({ icon: Icon, label, value, copy: text, mono }) => (
        <div
          key={label}
          className={cn(
            "flex min-h-11 flex-wrap items-center gap-x-3 py-1 pl-3 text-sm",
            text ? "pr-1.5" : "pr-3",
          )}
        >
          <dt className="flex min-w-0 max-w-full items-center gap-2.5 text-muted-foreground [overflow-wrap:anywhere]">
            <Icon aria-hidden className="size-4 shrink-0" />
            {label}
          </dt>
          <dd className="ml-auto flex min-w-0 max-w-full items-center justify-end gap-1 text-right">
            <span
              className={cn(
                "min-w-0 font-medium text-strong [overflow-wrap:anywhere]",
                mono && "font-mono text-xs",
              )}
            >
              {value}
            </span>
            {text ? <CopyButton value={text} label={`${label}: ${copy}`} /> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// A link only for one plain address: anything else could add recipients or
// fields to the message, and a broken character would stop the rendering.
function mailLink(email: string | undefined): string | undefined {
  if (!email || !/^[^\s@,;<>\p{Cs}]+@[^\s@,;<>\p{Cs}]+$/u.test(email)) return undefined;
  return `mailto:${email.split("@").map(encodeURIComponent).join("@")}`;
}

// Who did it, with a way to reach them.
function Person({ actor, labels }: { actor: AuditActor; labels: AuditLabels }) {
  const mail = mailLink(actor.email);
  const facts: Fact[] = [];
  if (actor.email)
    facts.push({ icon: AtSignIcon, label: labels.email, value: actor.email, copy: actor.email });
  if (actor.id)
    facts.push({ icon: IdCardIcon, label: labels.actorId, value: actor.id, copy: actor.id, mono: true });
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border">
      <div className="flex min-w-0 items-center gap-3 bg-(--surface-muted)/60 px-3 py-3">
        <ActorAvatar actor={actor} className="size-11" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-md text-strong [overflow-wrap:anywhere]">{actor.name}</p>
          {actor.role ? (
            <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">{actor.role}</p>
          ) : null}
        </div>
        {mail ? (
          <Button asChild variant="outline" size="icon" className="shrink-0 bg-card">
            <a href={mail} aria-label={`${labels.sendMail}: ${actor.name}`}>
              <MailIcon />
            </a>
          </Button>
        ) : null}
      </div>
      {facts.length ? (
        <Facts facts={facts} copy={labels.copy} className="rounded-none border-0 border-t" />
      ) : null}
    </div>
  );
}

function IdChip({ label, value, copy }: { label: string; value: string; copy: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1 rounded-lg border bg-(--surface-muted)/60 py-1 pr-1 pl-3 text-xs @md:inline-flex @md:max-w-full @md:py-0.5 @md:pl-2.5">
      <span className="grid min-w-0 flex-1 @md:flex @md:items-center @md:gap-1.5">
        <span className="truncate text-muted-foreground">{label}</span>
        <code className="break-all font-mono text-strong @md:truncate">{value}</code>
      </span>
      <CopyButton value={value} label={`${label}: ${copy}`} />
    </span>
  );
}

function Words({ segments, side }: { segments: TextSegment[]; side: "before" | "after" }) {
  const Mark = side === "before" ? "del" : "ins";
  return segments.map((segment, i) =>
    segment.changed ? (
      <Mark
        // biome-ignore lint/suspicious/noArrayIndexKey: the text is static.
        key={i}
        className={cn(
          "rounded-xs px-0.5",
          side === "before"
            ? "bg-(--status-danger-border)/70"
            : "bg-(--status-success-border)/80 underline decoration-status-success-fg/60 underline-offset-2",
        )}
      >
        {segment.text}
      </Mark>
    ) : (
      segment.text
    ),
  );
}

// Fields drawn at once; "Daha fazla göster" adds as many again.
const fieldsPerPage = 100;
// Above this many fields in several groups, the groups start closed.
const foldAbove = 60;

const kindMarks: Record<AuditChangeKind, { icon: LucideIcon | null; className: string }> = {
  added: { icon: PlusIcon, className: "bg-(--status-success-bg) text-status-success-fg" },
  removed: { icon: MinusIcon, className: "bg-(--status-danger-bg) text-status-danger-fg" },
  changed: { icon: null, className: "bg-brand-subtle text-brand-ink" },
};

function KindMark({ kind, label }: { kind: AuditChangeKind; label: string }) {
  const { icon: Icon, className } = kindMarks[kind];
  return (
    <span className={cn("grid size-4 shrink-0 place-items-center rounded-xs", className)}>
      {Icon ? (
        <Icon aria-hidden className="size-3" />
      ) : (
        <span className="size-1.5 rounded-full bg-current forced-colors:bg-[CanvasText]" />
      )}
      <span className="sr-only">{label}:</span>
    </span>
  );
}

type Columns = "both" | "before" | "after";

const tableColumns = {
  both: "@lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.15fr)_1rem]",
  one: "@lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_1rem]",
};

function FieldRow({
  change,
  columns,
  open,
  onToggle,
  labels,
  timeZone,
}: {
  change: AuditChange;
  columns: Columns;
  open: boolean;
  onToggle: () => void;
  labels: AuditLabels;
  timeZone?: string;
}) {
  const kind = auditChangeKind(change);
  const delta = auditDelta(change);
  const cell = (which: "before" | "after") => {
    const raw = change[which];
    const text = valueText(change, raw, labels, timeZone);
    return (
      <span className={cn("flex min-w-0 items-center gap-1.5", columns === "both" && "@max-lg:max-w-[45%]")}>
        <span className="sr-only">{labels[which]}:</span>
        {change.kind === "status" && !isBlank(raw) ? (
          <Badge variant={which === "after" ? "brand" : "neutral"} size="sm" className="max-w-full">
            <span className="truncate leading-normal">{text}</span>
          </Badge>
        ) : (
          <span
            className={cn(
              "truncate",
              which === "after" && !isBlank(raw) ? "font-medium text-strong" : "text-muted-foreground",
              (change.kind === "number" || change.kind === "money") && "tabular",
            )}
          >
            {text}
          </span>
        )}
        {which === "after" && delta !== null ? (
          <span className="shrink-0 rounded-xs bg-(--surface-muted) px-1 text-2xs text-muted-foreground tabular @max-xl:hidden">
            {delta > 0 ? "+" : "−"}
            {valueText(change, Math.abs(delta), labels, timeZone)}
          </span>
        ) : null}
      </span>
    );
  };
  return (
    // content-visibility: rows off screen cost nothing to lay out.
    <li className="border-b [contain-intrinsic-size:auto_2.25rem] [content-visibility:auto] last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "grid min-h-11 w-full grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-3 gap-y-0.5 py-1.5 pr-2 pl-3 text-left text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--table-row-hover) focus-visible:shadow-(--focus-shadow-inset) aria-expanded:bg-(--surface-muted)/60 @lg:min-h-9",
          columns === "both" ? tableColumns.both : tableColumns.one,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <KindMark kind={kind} label={labels[kind]} />
          <span className="truncate text-foreground">{fieldName(change)}</span>
        </span>
        {/* Narrow: the values share a second line; wide: they are columns. */}
        <span className="col-start-1 flex min-w-0 items-center gap-1.5 pl-6 @lg:contents">
          {columns === "after" ? null : cell("before")}
          {columns === "both" ? (
            <ArrowRightIcon aria-hidden className="size-3 shrink-0 text-muted-foreground @lg:hidden" />
          ) : null}
          {columns === "before" ? null : cell("after")}
        </span>
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "col-start-2 row-start-1 size-4 text-muted-foreground transition-transform duration-(--duration-fast) @lg:col-start-auto @lg:row-start-auto",
            !open && "-rotate-90",
          )}
        />
      </button>
      {open ? <FieldDetail change={change} columns={columns} labels={labels} timeZone={timeZone} /> : null}
    </li>
  );
}

// One field in full: whole values, changed words, structured values, copies.
function FieldDetail({
  change,
  columns,
  labels,
  timeZone,
}: {
  change: AuditChange;
  columns: Columns;
  labels: AuditLabels;
  timeZone?: string;
}) {
  const { before, after } = change;
  const words =
    !change.sensitive &&
    typeof before === "string" &&
    typeof after === "string" &&
    before &&
    after &&
    /\s/.test(`${before}${after}`)
      ? diffWords(before, after)
      : null;
  const sides = columns === "both" ? (["before", "after"] as const) : ([columns] as const);
  return (
    <div className="grid gap-2 border-t bg-(--surface-muted)/40 px-3 py-2.5">
      <p className="flex min-w-0 items-center gap-1 text-muted-foreground text-xs">
        <code className="truncate font-mono">{change.field}</code>
        <CopyButton value={change.field} label={`${labels.field}: ${labels.copy}`} />
      </p>
      <div className={cn("grid gap-2", sides.length === 2 && "@lg:grid-cols-2")}>
        {sides.map((which) => {
          const raw = change[which];
          const text = valueText(change, raw, labels, timeZone);
          return (
            <div key={which} className="min-w-0 rounded-md border bg-card px-3 py-2">
              <div className="flex min-h-6 items-center justify-between gap-2">
                <p
                  className={cn(
                    "font-semibold text-2xs uppercase tracking-(--tracking-caps)",
                    which === "before" ? "text-status-danger-fg" : "text-status-success-fg",
                  )}
                >
                  {labels[which]}
                </p>
                {change.sensitive || isBlank(raw) ? null : (
                  <CopyButton value={text} label={`${labels[which]}: ${labels.copy}`} />
                )}
              </div>
              {change.kind === "json" && !change.sensitive ? (
                <JsonViewer
                  value={raw ?? null}
                  toolbar={false}
                  defaultExpandDepth={2}
                  label={labels[which]}
                />
              ) : (
                <div className="relative max-h-48 overflow-y-auto whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                  {words ? <Words segments={words[which]} side={which} /> : text}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/*
 * The changed fields as a dense table, built for records with hundreds of
 * columns: one line each until opened, search and a kind filter, groups that
 * fold and rows drawn in pages.
 */
function ChangeTable({
  changes,
  labels,
  timeZone,
}: {
  changes: AuditChange[];
  labels: AuditLabels;
  timeZone?: string;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<AuditChangeKind | "all">("all");
  const sought = useDeferredValue(query);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  const [limit, setLimit] = useState(fieldsPerPage);

  const counts = useMemo(() => {
    const count: Record<AuditChangeKind, number> = { added: 0, changed: 0, removed: 0 };
    for (const change of changes) count[auditChangeKind(change)]++;
    return count;
  }, [changes]);
  const kinds = (["changed", "added", "removed"] as const).filter((k) => counts[k] > 0);
  // A created or deleted record has one side only; a second column would be empty.
  const columns: Columns =
    counts.added === changes.length ? "after" : counts.removed === changes.length ? "before" : "both";
  const shown = useMemo(
    () =>
      filterAuditChanges(changes, { query: sought, kind: kind === "all" ? undefined : kind }, { timeZone }),
    [changes, sought, kind, timeZone],
  );
  const groups = useMemo(() => {
    const map = new Map<string, AuditChange[]>();
    for (const change of shown) {
      const name = change.group ?? "";
      const list = map.get(name);
      if (list) list.push(change);
      else map.set(name, [change]);
    }
    return [...map];
  }, [shown]);
  const grouped = changes.some((change) => change.group);
  const searching = sought.trim() !== "" || kind !== "all";
  const isOpen = (name: string) => searching || (folds[name] ?? !(grouped && changes.length > foldAbove));

  const toggle = (field: string) => {
    const next = new Set(opened);
    if (!next.delete(field)) next.add(field);
    setOpened(next);
  };

  // Rows still to be drawn, shared by the groups in order.
  let room = limit;
  let hidden = 0;
  const rows = (list: AuditChange[]) => {
    const drawn = list.slice(0, Math.max(0, room));
    room -= drawn.length;
    hidden += list.length - drawn.length;
    return (
      <ul>
        {drawn.map((change) => (
          <FieldRow
            key={change.field}
            change={change}
            columns={columns}
            open={opened.has(change.field)}
            onToggle={() => toggle(change.field)}
            labels={labels}
            timeZone={timeZone}
          />
        ))}
      </ul>
    );
  };

  const body = groups.map(([name, list]) => {
    if (!grouped) return <div key={name}>{rows(list)}</div>;
    const open = isOpen(name);
    return (
      <div key={name} className="border-b last:border-b-0">
        <button
          type="button"
          aria-expanded={open}
          disabled={searching}
          onClick={() => setFolds({ ...folds, [name]: !open })}
          className={cn(
            "flex min-h-11 w-full items-center gap-2 bg-(--surface-muted)/50 px-3 text-left font-semibold text-sm text-strong outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset) @lg:min-h-9",
            open && "border-b",
          )}
        >
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast)",
              !open && "-rotate-90",
            )}
          />
          <span className="min-w-0 flex-1 truncate">{name || labels.otherFields}</span>
          <span className="rounded-full bg-(--surface-muted) px-1.5 py-px font-medium text-muted-foreground text-xs tabular">
            {formatNumber(list.length)}
          </span>
        </button>
        {open ? rows(list) : null}
      </div>
    );
  });

  const narrow = (next: () => void) => {
    next();
    setLimit(fieldsPerPage);
  };

  return (
    <div className="grid min-w-0 gap-2">
      {changes.length > 8 ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SearchInput
            value={query}
            onValueChange={(next) => narrow(() => setQuery(next))}
            placeholder={labels.searchFields}
            aria-label={labels.searchFields}
            className="min-w-48 flex-1"
          />
          {kinds.length > 1 ? (
            <Segmented
              label={labels.kindFilter}
              value={kind}
              onValueChange={(next) => narrow(() => setKind(next))}
              className="max-w-full shrink-0"
              options={[
                { value: "all" as const, label: labels.allKinds, count: formatNumber(changes.length) },
                ...kinds.map((k) => ({ value: k, label: labels[k], count: formatNumber(counts[k]) })),
              ]}
            />
          ) : null}
        </div>
      ) : null}
      {/* overflow-clip, not hidden: the column titles stay in view while scrolling. */}
      <div className="overflow-clip rounded-lg border">
        <div
          aria-hidden
          className={cn(
            "sticky top-0 z-10 hidden gap-x-3 border-(--table-head-rule) border-b bg-(--table-header-bg) py-1.5 pr-2 pl-3 font-semibold text-(--table-head-fg) text-xs @lg:grid",
            columns === "both" ? tableColumns.both : tableColumns.one,
          )}
        >
          {/* Indented as far as the names, past their marks. */}
          <span className="pl-6">{labels.field}</span>
          {columns === "both" ? (
            <>
              <span>{labels.before}</span>
              <span>{labels.after}</span>
            </>
          ) : (
            <span>{labels.value}</span>
          )}
        </div>
        {shown.length ? (
          body
        ) : (
          <p className="px-3 py-6 text-center text-muted-foreground text-sm">{labels.noFields}</p>
        )}
        {hidden > 0 ? (
          <button
            type="button"
            onClick={() => setLimit(limit + fieldsPerPage)}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t font-medium text-brand-ink text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset) @lg:min-h-9"
          >
            {labels.showMore}
            <span className="text-muted-foreground tabular">({formatNumber(hidden)})</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

// The record as data, with sensitive values masked and dates as ISO text.
function rawRecord(entry: AuditEntry): unknown {
  const changes = entry.changes?.map((change) =>
    change.sensitive ? { ...change, before: "••••••", after: "••••••" } : change,
  );
  return JSON.parse(
    JSON.stringify({ ...entry, changes }, (_, value) => (typeof value === "bigint" ? String(value) : value)),
  );
}

/**
 * One audit record in full: who, what, when and from where, and every field
 * before and after. With onRevert a footer offers to revert it, or says why
 * it cannot be.
 */
export function AuditViewer({
  entry,
  history = [],
  onRevert,
  requireReason = false,
  onSelect,
  timeZone,
  labels: overrides,
  className,
  ...props
}: Omit<ComponentProps<"article">, "children" | "onSelect"> & {
  entry: AuditEntry | null;
  /** The other records, to find later changes and linked reverts. */
  history?: readonly AuditEntry[];
  onRevert?: Revert;
  requireReason?: boolean;
  /** Opens a linked record (the revert, or what it reverted). */
  onSelect?: (id: string) => void;
  timeZone?: string;
  labels?: AuditLabelOverrides;
}) {
  const labels = useLabels(overrides);
  const revert = useRevert();
  const titleId = useId();
  // Set when a linked record is opened from here, so the focus follows.
  const followed = useRef(false);
  // The dialog belongs to its record: it closes when another one is shown.
  if (revert.asked && revert.asked.entry.id !== entry?.id) revert.reset();
  useEffect(() => {
    if (!entry?.id || !followed.current) return;
    followed.current = false;
    document.getElementById(titleId)?.closest("article")?.focus();
  }, [entry?.id, titleId]);

  if (!entry)
    return (
      <article
        data-slot="audit-viewer"
        className={cn("grid min-h-0 place-content-center", className)}
        {...props}
      >
        <EmptyState icon={HistoryIcon} title={labels.select} />
      </article>
    );

  const look = lookOf(entry.action);
  const Icon = look.icon;
  const status = auditStatus(entry);
  const block = revertBlock(entry);
  const { entity, actor, source, changes = [] } = entry;
  const linked = (id: string | undefined) => (id ? history.find((other) => other.id === id) : undefined);
  const link = (id: string, tone: "warning" | "info", title: string) => {
    const other = linked(id);
    return (
      <Alert variant={tone} role="note">
        <Undo2Icon />
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>
          <span className="[overflow-wrap:anywhere]">
            <span className="font-mono">{id}</span>
            {other
              ? ` · ${other.actor?.name ?? labels.system} · ${formatDateTime(other.at, { timeZone })}`
              : ""}
            {other?.reason ? ` · ${other.reason}` : ""}
          </span>
          {onSelect && other ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-1 justify-self-start"
              onClick={() => {
                followed.current = true;
                onSelect(id);
              }}
            >
              {labels.open}
              <ArrowRightIcon />
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  };
  const known = (facts: (Fact | false | undefined)[]) =>
    facts.filter((fact): fact is Fact => !!fact && !isBlank(fact.value));
  const details = known([
    { icon: ClockIcon, label: labels.time, value: formatDateTime(entry.at, { timeZone }) },
    entry.version && {
      icon: GitCompareArrowsIcon,
      label: labels.version,
      value: `${entry.version.from ?? "—"} → ${entry.version.to ?? "—"}`,
      mono: true,
    },
    { icon: MonitorSmartphoneIcon, label: labels.channel, value: source?.channel },
    { icon: AppWindowIcon, label: labels.userAgent, value: source?.userAgent },
    { icon: GlobeIcon, label: labels.ip, value: source?.ip, copy: source?.ip, mono: true },
    {
      icon: FingerprintIcon,
      label: labels.requestId,
      value: source?.requestId,
      copy: source?.requestId,
      mono: true,
    },
    {
      icon: KeyRoundIcon,
      label: labels.sessionId,
      value: source?.sessionId,
      copy: source?.sessionId,
      mono: true,
    },
  ]);
  const extra = known(
    Object.entries(entry.metadata ?? {}).map(([key, value]) => ({
      icon: TagIcon,
      label: key,
      value: typeof value === "boolean" ? (value ? labels.yes : labels.no) : String(value),
    })),
  );

  return (
    <article
      data-slot="audit-viewer"
      data-audit-home=""
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn("@container flex min-h-0 min-w-0 flex-col outline-none", className)}
      {...props}
    >
      {/* Keyed: another record starts at its top. */}
      <div key={entry.id} className="relative min-h-0 flex-1 overflow-y-auto">
        <header className="grid gap-3 border-b p-4 @xl:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden
              className={cn("grid size-11 shrink-0 place-items-center rounded-lg border", look.tile)}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-muted-foreground text-xs">
                {entity.typeLabel ?? entity.type} · {actionName(entry.action, labels)}
              </p>
              <h2
                id={titleId}
                className="font-semibold text-lg text-strong leading-snug tracking-tight [overflow-wrap:anywhere]"
              >
                {entity.label ?? entity.id}
              </h2>
              <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-sm">
                <ActorAvatar actor={actor} className="size-5 text-2xs" />
                <span className="truncate font-medium text-foreground">{actor?.name ?? labels.system}</span>
                <RelativeTime date={entry.at} />
              </p>
            </div>
            {/* As in the row: "applied" is every record's ordinary state, so only a departure from it is marked. */}
            {status === "applied" ? null : <StatusMark status={status} labels={labels} />}
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-2 @md:flex @md:flex-wrap">
            <IdChip label={labels.recordId} value={entry.id} copy={labels.copy} />
            <IdChip label={labels.entityId} value={entity.id} copy={labels.copy} />
          </div>
          {status === "failed" ? (
            <Alert variant="destructive" role="note">
              <TriangleAlertIcon />
              <AlertTitle>{labels.failedTitle}</AlertTitle>
              {entry.error ? <AlertDescription>{entry.error}</AlertDescription> : null}
            </Alert>
          ) : null}
          {entry.revertedBy ? link(entry.revertedBy, "warning", labels.revertedTitle) : null}
          {entry.reverts ? link(entry.reverts, "info", labels.revertsTitle) : null}
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 p-4 @xl:p-5">
          {entry.reason ? (
            <section className="flex min-w-0 gap-3 rounded-xl border border-(--border-brand)/20 bg-brand-subtle px-3.5 py-3">
              <MessageSquareQuoteIcon aria-hidden className="mt-0.5 size-4.5 shrink-0 text-brand-ink" />
              <div className="min-w-0">
                <h3 className="font-semibold text-2xs text-brand-ink uppercase tracking-(--tracking-caps)">
                  {labels.reason}
                </h3>
                <blockquote className="mt-0.5 text-sm text-strong leading-relaxed [overflow-wrap:anywhere]">
                  {entry.reason}
                </blockquote>
              </div>
            </section>
          ) : null}
          <Section
            title={labels.changes}
            aside={
              <span className="rounded-full bg-(--surface-muted) px-1.5 py-px tabular">{changes.length}</span>
            }
          >
            {changes.length ? (
              <ChangeTable key={entry.id} changes={changes} labels={labels} timeZone={timeZone} />
            ) : (
              <p className="text-muted-foreground text-sm">{labels.noChanges}</p>
            )}
          </Section>
          {actor ? (
            <Section title={labels.actor}>
              <Person actor={actor} labels={labels} />
            </Section>
          ) : null}
          <Section title={labels.details}>
            <Facts facts={details} copy={labels.copy} />
          </Section>
          {extra.length ? (
            <Section title={labels.metadata}>
              <Facts facts={extra} copy={labels.copy} />
            </Section>
          ) : null}
          <Collapsible className="min-w-0 overflow-hidden rounded-xl border">
            <CollapsibleTrigger className="group/raw flex min-h-12 w-full items-center gap-2.5 px-3 text-left font-medium text-sm text-strong outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow-inset)">
              <BracesIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex-1">{labels.raw}</span>
              <ChevronDownIcon
                aria-hidden
                className="size-4 text-muted-foreground transition-transform duration-(--duration-fast) group-data-[state=closed]/raw:-rotate-90"
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="border-t p-3">
              <JsonViewer value={rawRecord(entry)} label={labels.raw} />
            </CollapsibleContent>
          </Collapsible>
        </div>
      </div>

      {onRevert ? (
        <footer className="flex shrink-0 items-center justify-end gap-3 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] @xl:px-5">
          {/* Said in words: a disabled button explains nothing on touch. */}
          {block ? (
            <p className="flex min-w-0 flex-1 items-center gap-2 text-muted-foreground text-xs">
              <LockIcon aria-hidden className="size-4 shrink-0" />
              {block === "blocked"
                ? (entry.revertBlockedReason ?? labels.blocks.blocked)
                : labels.blocks[block]}
            </p>
          ) : null}
          <Button
            variant="outline"
            disabled={block !== null}
            onClick={(e) => revert.ask(entry, e.currentTarget)}
            // Under the thumb across a phone; beside the reason when it cannot be pressed.
            className={block ? "shrink-0" : "w-full @md:w-auto"}
          >
            <Undo2Icon />
            {labels.revert}
          </Button>
        </footer>
      ) : null}
      {onRevert && revert.asked ? (
        <RevertDialog
          key={revert.asked.round}
          entry={revert.asked.entry}
          history={history}
          open={revert.open}
          onOpenChange={revert.change}
          onRevert={onRevert}
          requireReason={requireReason}
          labels={labels}
          timeZone={timeZone}
        />
      ) : null}
    </article>
  );
}
