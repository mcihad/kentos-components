import {
  BanIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  ClockIcon,
  Loader2Icon,
  type LucideIcon,
  ShieldQuestionIcon,
  WrenchIcon,
} from "lucide-react";
import { type ComponentProps, type ComponentType, type ReactNode, useState } from "react";
import { formatDuration } from "../lib/format";
import { cn } from "../lib/utils";
import { Badge, type BadgeVariant } from "../ui/badge";
import { Button } from "../ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { JsonViewer } from "./json-viewer";

/** Where a tool call stands; `approval` waits for the user to allow it. */
export type ToolCallStatus = "pending" | "running" | "approval" | "done" | "error" | "rejected";

/** The texts of `ToolCall`. */
export type ToolCallLabels = {
  status: Record<ToolCallStatus, string>;
  input: string;
  output: string;
  approvalText: string;
  approve: string;
  reject: string;
};

const defaultLabels: ToolCallLabels = {
  status: {
    pending: "Sırada",
    running: "Çalışıyor",
    approval: "Onay bekliyor",
    done: "Tamamlandı",
    error: "Başarısız",
    rejected: "Reddedildi",
  },
  input: "Girdi",
  output: "Çıktı",
  approvalText: "Asistan bu işlemi yapmak için onayınızı bekliyor.",
  approve: "Onayla",
  reject: "Reddet",
};

const tone: Record<ToolCallStatus, BadgeVariant> = {
  pending: "neutral",
  running: "info",
  approval: "warning",
  done: "success",
  error: "danger",
  rejected: "neutral",
};

/** The spinning icon of a running call (decorative: the badge's text says it). */
function RunningIcon({ className }: { className?: string }) {
  return <Loader2Icon aria-hidden className={cn("animate-spin will-change-transform", className)} />;
}

const statusIcon: Record<ToolCallStatus, ComponentType<{ className?: string }>> = {
  pending: ClockIcon,
  running: RunningIcon,
  approval: ShieldQuestionIcon,
  done: CheckIcon,
  error: CircleAlertIcon,
  rejected: BanIcon,
};

function Value({ value }: { value: unknown }) {
  if (typeof value === "string") {
    return (
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-(--surface-sunken) p-2.5 font-mono text-xs leading-5 [overflow-wrap:anywhere]">
        {value}
      </pre>
    );
  }
  return (
    <JsonViewer
      value={value}
      toolbar={false}
      defaultExpandDepth={2}
      className="max-h-64 overflow-auto rounded-md bg-(--surface-sunken) p-1.5"
    />
  );
}

/**
 * A tool an assistant called while answering (a search, a query, a form it
 * fills): its name and status in one line, its input and output folded
 * under it. With `status="approval"` it asks the user to allow the action
 * before it runs.
 */
export function ToolCall({
  name,
  description,
  status,
  icon: Icon = WrenchIcon,
  input,
  output,
  error,
  durationMs,
  onApprove,
  onReject,
  defaultOpen,
  labels: labelsProp,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** What the tool does, as the user would name it ("Ruhsat kayıtlarında arama"). */
  name: string;
  /** A short detail after the name: the query, the record. */
  description?: ReactNode;
  status: ToolCallStatus;
  icon?: LucideIcon;
  /** Arguments: text, or a value drawn with `JsonViewer`. */
  input?: unknown;
  /** Result: text, or a value drawn with `JsonViewer`. */
  output?: unknown;
  /** Why it failed. */
  error?: ReactNode;
  durationMs?: number;
  onApprove?: () => void;
  onReject?: () => void;
  /** Open at first; by default only a failed call is. */
  defaultOpen?: boolean;
  labels?: Partial<Omit<ToolCallLabels, "status">> & { status?: Partial<ToolCallLabels["status"]> };
}) {
  const labels = {
    ...defaultLabels,
    ...labelsProp,
    status: { ...defaultLabels.status, ...labelsProp?.status },
  };
  const [open, setOpen] = useState(defaultOpen ?? status === "error");
  const StatusIcon = statusIcon[status];
  const hasDetail = input !== undefined || output !== undefined || Boolean(error);

  return (
    <Collapsible
      data-slot="tool-call"
      data-status={status}
      open={hasDetail && open}
      onOpenChange={setOpen}
      className={cn("overflow-hidden rounded-lg border bg-card", className)}
      {...props}
    >
      <CollapsibleTrigger
        disabled={!hasDetail}
        className="group flex min-h-[max(var(--control-h-md),2.5rem)] w-full items-center gap-2.5 px-3 py-2 text-start outline-none transition-colors duration-(--duration-fast) focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset enabled:hover:bg-(--surface-hover) md:min-h-(--control-h-md)"
      >
        <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        {/* Phones: the status sits under the name, so the name keeps the width. */}
        <span className="grid min-w-0 flex-1 gap-1 leading-tight md:flex md:items-baseline md:gap-2">
          <span className="line-clamp-2 font-medium text-sm text-strong md:truncate">{name}</span>
          <span className="flex min-w-0 items-center gap-2 md:contents">
            <Badge variant={tone[status]} icon={StatusIcon} size="sm" className="shrink-0 md:hidden">
              {labels.status[status]}
            </Badge>
            {description ? (
              <span className="truncate text-muted-foreground text-xs">{description}</span>
            ) : null}
          </span>
        </span>
        {durationMs !== undefined && status === "done" ? (
          <span className="hidden text-muted-foreground text-xs tabular md:inline">
            {formatDuration(durationMs)}
          </span>
        ) : null}
        <Badge variant={tone[status]} icon={StatusIcon} className="hidden shrink-0 md:inline-flex">
          {labels.status[status]}
        </Badge>
        {hasDetail ? (
          <ChevronDownIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--duration-fast) group-data-[state=open]:rotate-180"
          />
        ) : null}
      </CollapsibleTrigger>
      {status === "approval" ? (
        <div
          data-slot="tool-call-approval"
          className="grid gap-3 border-t bg-(--status-warning-bg) px-3 py-3 md:flex md:items-center"
        >
          <p className="min-w-0 flex-1 text-(--status-warning-fg) text-sm">{labels.approvalText}</p>
          {onApprove || onReject ? (
            <div className="grid grid-cols-2 gap-2 md:flex">
              {onReject ? (
                <Button type="button" variant="outline" size="sm" onClick={onReject}>
                  {labels.reject}
                </Button>
              ) : null}
              {onApprove ? (
                <Button type="button" size="sm" onClick={onApprove}>
                  {labels.approve}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <CollapsibleContent data-slot="tool-call-detail" className="grid gap-3 border-t px-3 py-3">
        {input !== undefined ? (
          <section className="grid gap-1.5">
            <h4 className="font-medium text-muted-foreground text-xs">{labels.input}</h4>
            <Value value={input} />
          </section>
        ) : null}
        {output !== undefined ? (
          <section className="grid gap-1.5">
            <h4 className="font-medium text-muted-foreground text-xs">{labels.output}</h4>
            <Value value={output} />
          </section>
        ) : null}
        {error ? (
          <p className="flex items-start gap-1.5 text-(--status-danger-fg) text-sm">
            <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0">{error}</span>
          </p>
        ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
