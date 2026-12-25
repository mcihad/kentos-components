import { CheckIcon, ClockIcon, MinusIcon, ShieldCheckIcon, Undo2Icon, XIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { formatDay } from "../lib/date";
import { formatTime as clock } from "../lib/format";
import { cn } from "../lib/utils";
import { UserAvatar } from "./user-avatar";

/*
 * The paraf and imza order of a document (EBYS): who has approved, whose
 * desk it is on, who returned it and why, and what comes next. A column of
 * steps on phones and in narrow panels; a row from a 48rem wide container
 * (`orientation="auto"`, the default), so it follows the space it is given,
 * not the screen.
 *
 *   <ApprovalFlow
 *     steps={[
 *       { id: "1", role: "Şef", person: { name: "Ayşe Demir" }, kind: "paraf", status: "approved", time },
 *       { id: "2", role: "Müdür", person: { name: "Mehmet Kaya" }, kind: "imza", status: "pending",
 *         actions: <Button size="sm">İmzala</Button> },
 *       { id: "3", role: "Başkan Yardımcısı", kind: "imza", status: "waiting" },
 *     ]}
 *   />
 */

/** Where a step stands. */
export type ApprovalStatus = "approved" | "pending" | "waiting" | "returned" | "rejected" | "skipped";

/** One desk in the chain. */
export type ApprovalStep = {
  id: string;
  /** The title or unit at this step ("Şef", "İmar Müdürlüğü"). */
  role: ReactNode;
  /** Who acts (or acted) here; leave out while the person is not known. */
  person?: { name: string; src?: string };
  /** Acting for someone else: their name, shown as "Vekâleten: …". */
  onBehalfOf?: string;
  /** Paraf (initials) or imza (signature); left out, no kind is shown. */
  kind?: "paraf" | "imza";
  status: ApprovalStatus;
  /** When the step was acted on, or reached the desk while pending. */
  time?: Date;
  /** The signature was electronic or mobile (shown once approved). */
  signature?: "e-imza" | "mobil-imza";
  /** A comment: the reason for a return or rejection, or a remark. */
  note?: ReactNode;
  /** Shown under a pending step: the buttons of the person whose desk it is. */
  actions?: ReactNode;
};

/** The texts of `ApprovalFlow`. */
export type ApprovalFlowLabels = {
  status: Record<ApprovalStatus, string>;
  kind: Record<"paraf" | "imza", string>;
  signature: Record<"e-imza" | "mobil-imza", string>;
  onBehalfOf: (name: string) => string;
  /** The heading of a step's note when it was returned or rejected. */
  reason: string;
};

const defaultLabels: ApprovalFlowLabels = {
  status: {
    approved: "Onayladı",
    pending: "Bekliyor",
    waiting: "Sırada",
    returned: "İade etti",
    rejected: "Reddetti",
    skipped: "Atlandı",
  },
  kind: { paraf: "Paraf", imza: "İmza" },
  signature: { "e-imza": "E-imzalı", "mobil-imza": "Mobil imzalı" },
  onBehalfOf: (name) => `Vekâleten: ${name}`,
  reason: "Gerekçe",
};

const markerTone: Record<ApprovalStatus, string> = {
  approved: "border-(--status-success-solid) bg-(--status-success-solid) text-white",
  pending:
    "border-(--brand-bg) bg-(--surface-card) text-(--text-brand) shadow-[0_0_0_3px_var(--surface-brand-subtle)]",
  waiting: "border-(--border-strong) bg-(--surface-card) text-muted-foreground",
  returned: "border-(--status-warning-solid) bg-(--status-warning-solid) text-white",
  rejected: "border-(--status-danger-solid) bg-(--status-danger-solid) text-white",
  skipped: "border-(--border-strong) border-dashed bg-(--surface-card) text-muted-foreground",
};

const statusText: Record<ApprovalStatus, string> = {
  approved: "text-(--status-success-fg)",
  pending: "text-(--text-brand)",
  waiting: "text-muted-foreground",
  returned: "text-(--status-warning-fg)",
  rejected: "text-(--status-danger-fg)",
  skipped: "text-muted-foreground",
};

const markerIcon: Partial<Record<ApprovalStatus, typeof CheckIcon>> = {
  approved: CheckIcon,
  pending: ClockIcon,
  returned: Undo2Icon,
  rejected: XIcon,
  skipped: MinusIcon,
};

// Literal class names per layout, so Tailwind finds them: "auto" switches at a
// 48rem container, "horizontal" is a row at any width.
const layout = {
  vertical: {
    list: "flex-col",
    item: "pb-5 last:pb-0",
    line: "start-[calc(1rem-1px)] top-9 bottom-1 w-0.5",
    body: "",
  },
  auto: {
    list: "flex-col @3xl:flex-row",
    item: "pb-5 last:pb-0 @3xl:flex-1 @3xl:flex-col @3xl:gap-2 @3xl:pe-4 @3xl:pb-0 @3xl:last:pe-0",
    line: "start-[calc(1rem-1px)] top-9 bottom-1 w-0.5 @3xl:start-10 @3xl:end-1 @3xl:top-[calc(1rem-1px)] @3xl:bottom-auto @3xl:h-0.5 @3xl:w-auto",
    body: "@3xl:pt-0",
  },
  horizontal: {
    list: "relative flex-row overflow-x-auto",
    item: "min-w-44 flex-1 flex-col gap-2 pe-4 last:pe-0",
    line: "start-10 end-1 top-[calc(1rem-1px)] h-0.5",
    body: "pt-0",
  },
} as const;

/**
 * An approval chain as numbered steps: approved (green), the pending desk
 * (brand ring, with its `actions`), waiting, returned (amber), rejected
 * (red) or skipped. Each step shows its role, the person (with "Vekâleten"
 * when acting for someone), the status and time, an e-signature mark and its
 * note.
 */
export function ApprovalFlow({
  steps,
  orientation = "auto",
  label = "Onay zinciri",
  labels,
  formatTime = (date) => `${formatDay(date)} ${clock(date)}`,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  steps: readonly ApprovalStep[];
  /** A column, a row, or (default) a column that becomes a row in a container at least 48rem wide. */
  orientation?: "auto" | "vertical" | "horizontal";
  /** Accessible name of the list. */
  label?: string;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<ApprovalFlowLabels>;
  /** How a step's time is written; "3 Ara 2026 14:20" by default. */
  formatTime?: (date: Date) => string;
}) {
  const texts = { ...defaultLabels, ...labels };
  const css = layout[orientation];
  return (
    <div data-slot="approval-flow" className={cn("@container", className)} {...props}>
      <ol aria-label={label} className={cn("flex", css.list)}>
        {steps.map((step, i) => {
          const Icon = markerIcon[step.status];
          const last = i === steps.length - 1;
          const ended = step.status === "returned" || step.status === "rejected";
          return (
            <li
              key={step.id}
              data-slot="approval-step"
              data-status={step.status}
              aria-current={step.status === "pending" ? "step" : undefined}
              className={cn("relative flex min-w-0 gap-3", css.item)}
            >
              <span
                aria-hidden
                className={cn(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 font-semibold text-sm tabular",
                  markerTone[step.status],
                )}
              >
                {Icon ? (
                  <Icon className="size-4" strokeWidth={step.status === "pending" ? 2.25 : 3} />
                ) : (
                  i + 1
                )}
              </span>
              {!last ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute",
                    css.line,
                    step.status === "approved" ? "bg-(--status-success-solid)" : "bg-(--border-default)",
                  )}
                />
              ) : null}
              <div className={cn("grid min-w-0 flex-1 content-start gap-1 pt-1", css.body)}>
                <p className="font-medium text-sm text-strong leading-snug">
                  {step.role}
                  {step.kind ? (
                    <span className="font-normal text-muted-foreground"> · {texts.kind[step.kind]}</span>
                  ) : null}
                </p>
                {step.person ? (
                  <div className="flex min-w-0 items-center gap-1.5 text-sm">
                    <UserAvatar name={step.person.name} src={step.person.src} size="xs" />
                    <span className="min-w-0 truncate">{step.person.name}</span>
                  </div>
                ) : null}
                {step.onBehalfOf ? (
                  <p className="text-muted-foreground text-xs">{texts.onBehalfOf(step.onBehalfOf)}</p>
                ) : null}
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                  <span className={cn("font-medium", statusText[step.status])}>
                    {texts.status[step.status]}
                  </span>
                  {step.time ? (
                    <time dateTime={step.time.toISOString()} className="text-muted-foreground tabular">
                      {formatTime(step.time)}
                    </time>
                  ) : null}
                </p>
                {step.signature && step.status === "approved" ? (
                  <p className="flex items-center gap-1 text-(--status-success-fg) text-xs">
                    <ShieldCheckIcon aria-hidden className="size-3.5" />
                    {texts.signature[step.signature]}
                  </p>
                ) : null}
                {step.note ? (
                  <div
                    className={cn(
                      "mt-1 rounded-md border-s-2 bg-(--surface-muted) px-2.5 py-1.5 text-xs leading-relaxed",
                      ended ? "border-(--status-warning-solid)" : "border-(--border-strong)",
                      step.status === "rejected" && "border-(--status-danger-solid)",
                    )}
                  >
                    {ended ? <span className="font-medium">{texts.reason}: </span> : null}
                    {step.note}
                  </div>
                ) : null}
                {step.actions && step.status === "pending" ? (
                  <div className="mt-2 flex flex-wrap gap-2">{step.actions}</div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The step whose desk the document is on (the first pending one), if any. */
export function currentApprovalStep(steps: readonly ApprovalStep[]): ApprovalStep | undefined {
  return steps.find((s) => s.status === "pending");
}
