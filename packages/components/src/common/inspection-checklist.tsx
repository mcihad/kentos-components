import { CheckIcon, CircleAlertIcon, MessageSquarePlusIcon, MinusIcon, XIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  answerInspection,
  type InspectionAnswer,
  type InspectionAnswers,
  type InspectionItem,
  type InspectionProblem,
  type InspectionResult,
  type InspectionSummary,
  inspectionProblem,
  inspectionSections,
  inspectionSummary,
} from "../lib/inspection";
import type { CapturedPhoto } from "../lib/photo";
import { cn } from "../lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { ImageGallery } from "./image-viewer";
import { PhotoCapture } from "./photo-capture";

/*
 * A field inspection filled in on the phone: items under their headings,
 * each answered "Uygun", "Uygun değil" or "Kapsam dışı" with one tap. A
 * failure opens a note and the camera under it. The progress and the finish
 * button stay at the bottom of the screen on phones; finishing with
 * something missing marks it and goes to the first one.
 *
 *   <InspectionChecklist items={items} value={answers} onValueChange={setAnswers}
 *     onComplete={(summary) => save(answers, summary)} />
 */

/** An item with what the list can show beside it. */
export type InspectionChecklistItem = InspectionItem & {
  /** The rule behind the item, e.g. a `LegalChip`. */
  reference?: ReactNode;
};

/** The texts of `InspectionChecklist`. */
export type InspectionChecklistLabels = {
  result: Record<InspectionResult, string>;
  unanswered: string;
  critical: string;
  optional: string;
  note: string;
  notePlaceholder: string;
  photos: string;
  addDetail: string;
  problem: Record<InspectionProblem, string>;
  progress: (answered: number, total: number) => string;
  count: (result: InspectionResult, count: number) => string;
  criticalCount: (count: number) => string;
  missing: (count: number) => string;
  complete: string;
  photo: (index: number) => string;
  empty: string;
};

const defaultLabels: InspectionChecklistLabels = {
  result: { pass: "Uygun", fail: "Uygun değil", na: "Kapsam dışı" },
  unanswered: "Yanıtlanmadı",
  critical: "Kritik",
  optional: "İsteğe bağlı",
  note: "Not",
  notePlaceholder: "Ne gördünüz?",
  photos: "Fotoğraflar",
  addDetail: "Not veya fotoğraf ekle",
  problem: {
    unanswered: "Bu maddeyi yanıtlayın.",
    note: "Neden uygun olmadığını yazın.",
    photo: "En az bir fotoğraf ekleyin.",
  },
  progress: (answered, total) => `${answered} / ${total} madde yanıtlandı`,
  count: (result, n) => `${n} ${{ pass: "uygun", fail: "uygun değil", na: "kapsam dışı" }[result]}`,
  criticalCount: (n) => `${n} kritik`,
  missing: (n) => `${n} maddede eksik var.`,
  complete: "Denetimi tamamla",
  photo: (i) => `${i}. fotoğraf`,
  empty: "Denetlenecek madde yok.",
};

const results: InspectionResult[] = ["pass", "fail", "na"];

const look: Record<
  InspectionResult,
  {
    icon: ComponentType<{ className?: string }>;
    chosen: string;
    bar: string;
    badge: "success" | "danger" | "neutral";
  }
> = {
  pass: {
    icon: CheckIcon,
    chosen: "border-(--status-success-solid) bg-(--status-success-bg) text-(--status-success-fg)",
    bar: "bg-(--status-success-solid)",
    badge: "success",
  },
  fail: {
    icon: XIcon,
    chosen: "border-(--status-danger-solid) bg-(--status-danger-bg) text-(--status-danger-fg)",
    bar: "bg-(--status-danger-solid)",
    badge: "danger",
  },
  na: {
    icon: MinusIcon,
    chosen: "border-(--status-neutral-solid) bg-(--status-neutral-bg) text-(--status-neutral-fg)",
    bar: "bg-(--status-neutral-solid)",
    badge: "neutral",
  },
};

/**
 * An inspection form: one answer per item, a note and photos under the
 * failed ones, progress and the finish button at the bottom. `readOnly`
 * shows a finished inspection with the same layout.
 */
export function InspectionChecklist({
  items,
  value,
  onValueChange,
  onComplete,
  actions,
  photos = true,
  location = true,
  photoNote,
  readOnly = false,
  disabled = false,
  pending = false,
  sticky = true,
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "defaultValue"> & {
  items: readonly InspectionChecklistItem[];
  value: InspectionAnswers;
  onValueChange?: (value: InspectionAnswers) => void;
  /** Shows "Denetimi tamamla"; called only once nothing is missing. */
  onComplete?: (summary: InspectionSummary) => void;
  /** More buttons beside it ("Taslağı kaydet"). */
  actions?: ReactNode;
  /** Offers photos under the answers. */
  photos?: boolean;
  /** Writes the place on the photos (the browser asks for it). */
  location?: boolean;
  /** A line written on the photos: the record's number. */
  photoNote?: string;
  /** Shows the answers without controls. */
  readOnly?: boolean;
  disabled?: boolean;
  /** The finished inspection is being saved: the button waits. */
  pending?: boolean;
  /** The progress bar stays at the bottom of the screen on phones. */
  sticky?: boolean;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<InspectionChecklistLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const base = useId();
  const rows = useRef(new Map<string, HTMLElement>());
  const [tried, setTried] = useState(false);
  const summary = inspectionSummary(items, value);

  // Photos arrive after an await: patch the newest answers, not the ones the picker opened with.
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const answer = (id: string, change: InspectionAnswer) => {
    latest.current = answerInspection(latest.current, id, change);
    onValueChange?.(latest.current);
  };

  const complete = () => {
    const first = summary.problems[0];
    if (!first) {
      setTried(false);
      onComplete?.(summary);
      return;
    }
    setTried(true);
    const row = rows.current.get(first.id);
    const target = row?.querySelector<HTMLElement>(
      first.problem === "unanswered"
        ? "input[type=radio]"
        : first.problem === "note"
          ? "textarea"
          : "[data-slot=photo-capture] button",
    );
    row?.scrollIntoView({ block: "center" });
    target?.focus({ preventScroll: true });
  };

  if (items.length === 0) {
    return (
      <div
        data-slot="inspection-checklist"
        className={cn("text-muted-foreground text-sm", className)}
        {...props}
      >
        {texts.empty}
      </div>
    );
  }

  let number = 0;
  return (
    <div data-slot="inspection-checklist" className={cn("@container grid gap-5", className)} {...props}>
      {inspectionSections(items).map(([section, list], s) => {
        const headingId = `${base}-section-${s}`;
        const answered = list.filter((i) => value[i.id]?.result).length;
        return (
          <section key={section} aria-labelledby={section ? headingId : undefined} className="grid gap-2">
            {section ? (
              <div className="flex items-baseline justify-between gap-3">
                <h3 id={headingId} className="font-semibold text-sm text-strong">
                  {section}
                </h3>
                <span className="text-muted-foreground text-xs tabular">
                  {answered} / {list.length}
                </span>
              </div>
            ) : null}
            <ol className="divide-y overflow-hidden rounded-lg border bg-card">
              {(list as InspectionChecklistItem[]).map((item) => (
                <InspectionRow
                  key={item.id}
                  ref={(el) => {
                    if (el) rows.current.set(item.id, el);
                    else rows.current.delete(item.id);
                  }}
                  item={item}
                  number={++number}
                  answer={value[item.id]}
                  onAnswer={(change) => answer(item.id, change)}
                  problem={tried ? inspectionProblem(item, value[item.id]) : null}
                  photos={photos}
                  location={location}
                  photoNote={photoNote}
                  readOnly={readOnly}
                  disabled={disabled}
                  texts={texts}
                />
              ))}
            </ol>
          </section>
        );
      })}

      <div
        data-slot="inspection-summary"
        className={cn(
          "grid gap-3 rounded-lg border bg-card p-3 md:p-4 @2xl:flex @2xl:items-center @2xl:justify-between @2xl:gap-6",
          sticky &&
            !readOnly &&
            "max-md:sticky max-md:bottom-[var(--shell-bottom,0px)] max-md:z-10 max-md:mb-[env(safe-area-inset-bottom)] max-md:shadow-(--shadow-lg)",
        )}
      >
        <div className="grid min-w-0 gap-1.5 @2xl:flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="font-medium text-sm text-strong tabular">
              {texts.progress(summary.answered, summary.total)}
            </span>
            <span className="text-muted-foreground text-xs tabular">
              {results
                .filter((r) => summary[r] > 0)
                .map((r) => texts.count(r, summary[r]))
                .join(" · ")}
              {summary.critical > 0 ? (
                <span className="whitespace-nowrap font-medium text-(--status-danger-fg)">
                  {" "}
                  ({texts.criticalCount(summary.critical)})
                </span>
              ) : null}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={texts.progress(summary.answered, summary.total)}
            aria-valuemin={0}
            aria-valuemax={summary.total}
            aria-valuenow={summary.answered}
            className="flex h-2 gap-px overflow-hidden rounded-full bg-(--surface-muted)"
          >
            {results.map((r) =>
              summary[r] > 0 ? (
                <span
                  key={r}
                  className={cn("h-full", look[r].bar)}
                  style={{ width: `${(summary[r] / summary.total) * 100}%` }}
                />
              ) : null,
            )}
          </div>
          <p role="status" className="text-(--status-danger-fg) text-xs empty:hidden">
            {tried && summary.problems.length > 0 ? texts.missing(summary.problems.length) : null}
          </p>
        </div>
        {!readOnly && (actions || onComplete) ? (
          <div className="flex flex-wrap gap-2 *:grow @2xl:*:grow-0">
            {actions}
            {onComplete ? (
              <Button type="button" disabled={disabled} loading={pending} onClick={complete}>
                {texts.complete}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function InspectionRow({
  ref,
  item,
  number,
  answer,
  onAnswer,
  problem,
  photos: withPhotos,
  location,
  photoNote,
  readOnly,
  disabled,
  texts,
}: {
  ref: (el: HTMLLIElement | null) => void;
  item: InspectionChecklistItem;
  number: number;
  answer?: InspectionAnswer;
  onAnswer: (change: InspectionAnswer) => void;
  problem: InspectionProblem | null;
  photos: boolean;
  location: boolean;
  photoNote?: string;
  readOnly: boolean;
  disabled: boolean;
  texts: InspectionChecklistLabels;
}) {
  const id = useId();
  const [opened, setOpened] = useState(false);
  const result = answer?.result;
  const taken = answer?.photos ?? [];
  const note = answer?.note ?? "";
  // A failure always shows its note and photos; another answer once it has some or they are asked for.
  const detail = !readOnly && !!result && (result === "fail" || opened || !!note || taken.length > 0);
  const choices = results.filter((r) => r !== "na" || item.allowNa !== false);
  const problemId = problem ? `${id}-problem` : undefined;

  return (
    <li
      ref={ref}
      data-slot="inspection-item"
      data-result={result}
      data-problem={problem ?? undefined}
      className="grid scroll-mb-40 gap-3 p-4"
    >
      <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1fr)_auto] @2xl:items-start @2xl:gap-6">
        <div className="flex min-w-0 gap-2.5 @2xl:pt-1.5">
          <span aria-hidden className="w-5 shrink-0 text-muted-foreground text-sm leading-6 tabular">
            {number}
          </span>
          <div className="grid min-w-0 flex-1 gap-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span id={`${id}-title`} className="font-medium text-sm text-strong leading-6">
                {item.title}
              </span>
              {item.critical ? (
                <Badge variant="danger" size="sm">
                  {texts.critical}
                </Badge>
              ) : null}
              {item.optional && !readOnly ? (
                <Badge variant="neutral" size="sm">
                  {texts.optional}
                </Badge>
              ) : null}
            </p>
            {item.description ? (
              <p id={`${id}-description`} className="text-muted-foreground text-xs leading-relaxed">
                {item.description}
              </p>
            ) : null}
            {item.reference ? <div className="flex flex-wrap gap-1.5 pt-0.5">{item.reference}</div> : null}
          </div>
        </div>

        {readOnly ? (
          <Badge
            variant={result ? look[result].badge : "outline"}
            icon={result ? look[result].icon : undefined}
            className="ms-7.5 @2xl:ms-0 @2xl:mt-1.5"
          >
            {result ? texts.result[result] : texts.unanswered}
          </Badge>
        ) : (
          <div
            role="radiogroup"
            aria-labelledby={`${id}-title`}
            aria-describedby={
              [item.description ? `${id}-description` : "", problem === "unanswered" ? problemId : ""]
                .filter(Boolean)
                .join(" ") || undefined
            }
            aria-invalid={problem === "unanswered" || undefined}
            aria-required={!item.optional || undefined}
            className={cn("grid gap-2 @2xl:flex", choices.length === 3 ? "grid-cols-3" : "grid-cols-2")}
          >
            {choices.map((choice) => {
              const Icon = look[choice].icon;
              const on = result === choice;
              return (
                <label
                  key={choice}
                  className={cn(
                    // Phone: a tall tile with the icon above its text; wide: a button.
                    "relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border px-1 py-2 text-center text-xs leading-tight transition-colors duration-(--duration-fast) has-[:focus-visible]:shadow-(--focus-shadow) @2xl:min-h-(--control-h-md) @2xl:flex-row @2xl:gap-1.5 @2xl:px-3 @2xl:py-0",
                    on
                      ? cn("font-semibold", look[choice].chosen)
                      : "border-(--border-default) bg-(--neutral-bg) font-medium text-muted-foreground pointer-fine:hover:border-(--border-strong) pointer-fine:hover:text-foreground",
                    problem === "unanswered" && "border-(--input-border-invalid)",
                    disabled && "pointer-events-none opacity-55",
                  )}
                >
                  <input
                    type="radio"
                    name={`${id}-result`}
                    value={choice}
                    checked={on}
                    disabled={disabled}
                    onChange={() => onAnswer({ result: choice })}
                    className="sr-only"
                  />
                  <Icon className="size-5 shrink-0 @2xl:size-4" />
                  {texts.result[choice]}
                </label>
              );
            })}
          </div>
        )}
      </div>

      {problem ? (
        <p id={problemId} className="flex items-center gap-1.5 text-(--status-danger-fg) text-xs @2xl:ps-7.5">
          <CircleAlertIcon aria-hidden className="size-3.5 shrink-0" />
          {texts.problem[problem]}
        </p>
      ) : null}

      {detail ? (
        <div data-slot="inspection-detail" className="grid max-w-xl gap-3 @2xl:ps-7.5">
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-note`} className="font-medium text-sm">
              {texts.note}
            </Label>
            <Textarea
              id={`${id}-note`}
              value={note}
              minRows={2}
              maxRows={8}
              disabled={disabled}
              placeholder={texts.notePlaceholder}
              aria-invalid={problem === "note" || undefined}
              aria-describedby={problem === "note" ? problemId : undefined}
              onChange={(e) => onAnswer({ note: e.target.value })}
            />
          </div>
          {withPhotos ? (
            <PhotoCapture
              compact
              // Photos stored already have no file; PhotoCapture only shows the ones it is given.
              value={taken as readonly CapturedPhoto[]}
              onValueChange={(next) => onAnswer({ photos: next })}
              location={location}
              note={photoNote}
              disabled={disabled}
            />
          ) : null}
        </div>
      ) : null}
      {!readOnly && result && !detail ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          className="-my-1 -ms-2 justify-self-start @2xl:ms-5"
          onClick={() => setOpened(true)}
        >
          <MessageSquarePlusIcon />
          {texts.addDetail}
        </Button>
      ) : null}

      {readOnly && (note || taken.length > 0) ? (
        <div data-slot="inspection-detail" className="grid max-w-xl gap-2 ps-7.5">
          {note ? <p className="whitespace-pre-line text-sm">{note}</p> : null}
          {taken.length > 0 ? (
            <ImageGallery
              role="group"
              aria-label={texts.photos}
              images={taken.map((p, i) => ({ src: p.url, alt: texts.photo(i + 1) }))}
            />
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
