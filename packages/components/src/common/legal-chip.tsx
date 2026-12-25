import { CopyIcon, ExternalLinkIcon, LightbulbIcon, ScaleIcon, XIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import {
  type ComponentProps,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
  useId,
  useState,
} from "react";
import { usePortalContainer } from "../lib/fullscreen";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ActionSheet, ActionSheetClose, ActionSheetContent } from "./action-sheet";
import { copyText } from "./copy-button";

/*
 * Legal references as chips: which legal text and which articles apply to a
 * record, coloured by how much they matter (a four-bar meter repeats the
 * level, so colour is never the only cue). A click opens the details: the
 * heading, a summary, each article's text and what it means here, a "copy
 * citation" action and a link to the full text. A popover on desktop, a
 * bottom sheet on phones.
 *
 *   <LegalChip
 *     law="2886 sayılı Devlet İhale Kanunu"
 *     label="DİK"
 *     kind="Kanun"
 *     articles={[{ article: "75", title: "Ecrimisil", text: "…", note: "…", severity: "high" }]}
 *     href="https://www.mevzuat.gov.tr/…"
 *   />
 *
 * KvkkChip (common/kvkk-chip) is the same chip for personal-data notices.
 */

/** How much a legal reference matters here: neutral, info, warning or danger colours. */
export type LegalSeverity = "low" | "medium" | "high" | "critical";

/** One article (or paragraph, clause) of a legal text. */
export type LegalArticle = {
  /** As cited: "75", "5/2-ç", "Geçici 3". */
  article: string;
  /** The article's heading. */
  title?: string;
  /** The article's text, or the part that applies. */
  text?: ReactNode;
  /** What it means for this record: what to do or to watch out for. */
  note?: ReactNode;
  severity?: LegalSeverity;
};

const levels: readonly LegalSeverity[] = ["low", "medium", "high", "critical"];

const defaultSeverityLabels: Record<LegalSeverity, string> = {
  low: "Düşük",
  medium: "Orta",
  high: "Yüksek",
  critical: "Kritik",
};

/** The most severe of the given levels; `low` when none is set. */
export function highestSeverity(severities: readonly (LegalSeverity | undefined)[]): LegalSeverity {
  let top = 0;
  for (const s of severities) if (s) top = Math.max(top, levels.indexOf(s));
  return levels[top] ?? "low";
}

// "Geçici 3", "Ek madde 2", "geçici m. 1": an added or temporary article.
const prefixed = /^(geçici|ek)\s+(?:m\.|madde)?\s*(\d.*)$/iu;

/**
 * Article references as cited in Turkish: "m. 75, 80", "Geçici m. 3".
 * With `max`, the first `max` references and "+N" for the rest
 * ("m. 75, 80 +2").
 */
export function formatArticles(
  articles: readonly Pick<LegalArticle, "article">[],
  max = Number.POSITIVE_INFINITY,
): string {
  if (articles.length === 0) return "";
  const shown = articles.slice(0, Math.max(1, max));
  let plainRun = false;
  const parts = shown.map(({ article }) => {
    const ref = article.trim();
    const extra = prefixed.exec(ref);
    const plain = !extra && /^\d/.test(ref);
    // One "m." leads a run of plain numbers: "m. 75, 80".
    const part = extra ? `${extra[1]} m. ${extra[2]}` : plain && !plainRun ? `m. ${ref}` : ref;
    plainRun = plain;
    return part;
  });
  const rest = articles.length - shown.length;
  return `${parts.join(", ")}${rest > 0 ? ` +${rest}` : ""}`;
}

// The status triple of each level, as variables the chip and panel share.
const tone: Record<LegalSeverity, string> = {
  low: "[--tone-bg:var(--status-neutral-bg)] [--tone-border:var(--status-neutral-border)] [--tone-fg:var(--status-neutral-fg)] [--tone-solid:var(--status-neutral-solid)]",
  medium:
    "[--tone-bg:var(--status-info-bg)] [--tone-border:var(--status-info-border)] [--tone-fg:var(--status-info-fg)] [--tone-solid:var(--status-info-solid)]",
  high: "[--tone-bg:var(--status-warning-bg)] [--tone-border:var(--status-warning-border)] [--tone-fg:var(--status-warning-fg)] [--tone-solid:var(--status-warning-solid)]",
  critical:
    "[--tone-bg:var(--status-danger-bg)] [--tone-border:var(--status-danger-border)] [--tone-fg:var(--status-danger-fg)] [--tone-solid:var(--status-danger-solid)]",
};

const bars = ["h-1", "h-1.5", "h-2", "h-2.5"];

/** Four rising bars, filled up to the level. */
function SeverityMeter({ severity, className }: { severity: LegalSeverity; className?: string }) {
  const level = levels.indexOf(severity);
  return (
    <span
      aria-hidden
      data-slot="legal-severity-meter"
      className={cn("inline-flex h-2.5 shrink-0 items-end gap-px", className)}
    >
      {bars.map((h, i) => (
        <span
          key={h}
          className={cn(
            "w-0.75 rounded-full bg-current forced-colors:bg-[CanvasText]",
            h,
            i > level && "opacity-30",
          )}
        />
      ))}
    </span>
  );
}

// Small caps label above a panel section (kvkk-chip uses the same).
const sectionLabel = "mb-2 font-semibold text-2xs text-muted-foreground uppercase tracking-(--tracking-caps)";

function articleHeading(article: string) {
  const ref = article.trim();
  const extra = prefixed.exec(ref);
  if (extra) return `${extra[1]} madde ${extra[2]}`;
  return /^\d/.test(ref) ? `Madde ${ref}` : ref;
}

function ArticleItem({
  article,
  fallback,
  severityLabels,
}: {
  article: LegalArticle;
  fallback: LegalSeverity;
  severityLabels: Record<LegalSeverity, string>;
}) {
  const severity = article.severity ?? fallback;
  return (
    <li
      data-slot="legal-article"
      data-severity={severity}
      className={cn(
        tone[severity],
        "relative overflow-hidden rounded-lg border border-(--border-subtle) bg-(--surface-card) py-3 pr-3 pl-4",
        "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-(--tone-solid)/70 dark:before:bg-(--tone-fg)/50",
      )}
    >
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 font-semibold text-(--tone-fg) text-2xs uppercase tabular tracking-(--tracking-caps)">
          {articleHeading(article.article)}
        </p>
        {article.severity ? (
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-(--tone-fg) text-2xs">
            <SeverityMeter severity={article.severity} />
            {severityLabels[article.severity]}
          </span>
        ) : null}
      </div>
      {article.title ? (
        <p className="mt-1 text-pretty font-semibold text-sm text-strong leading-snug">{article.title}</p>
      ) : null}
      {article.text ? (
        <div className="mt-1.5 text-pretty text-muted-foreground text-sm leading-relaxed">{article.text}</div>
      ) : null}
      {article.note ? (
        <div className="mt-2.5 flex gap-2 rounded-md bg-(--tone-bg) px-2.5 py-2 text-(--tone-fg) text-sm leading-snug">
          <LightbulbIcon aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <div className="min-w-0">{article.note}</div>
        </div>
      ) : null}
    </li>
  );
}

const closeClass =
  "-mr-2 grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:size-7 [&_svg]:size-4";

// The tint fades from the level's colour into the surface at the top.
const surfaceTint = "bg-[linear-gradient(to_bottom,var(--tone-bg),transparent_7rem)]";

type PanelProps = {
  headingId: string;
  law: string;
  kind: string;
  heading?: ReactNode;
  summary?: ReactNode;
  articles: readonly LegalArticle[];
  articlesLabel: string;
  severity: LegalSeverity;
  severityLabels: Record<LegalSeverity, string>;
  href?: string;
  linkLabel: string;
  copyLabel: string;
  copiedLabel: string;
  close: ReactNode;
  details?: ReactNode;
};

function LegalPanel({
  headingId,
  law,
  kind,
  heading,
  summary,
  articles,
  articlesLabel,
  severity,
  severityLabels,
  href,
  linkLabel,
  copyLabel,
  copiedLabel,
  close,
  details,
}: PanelProps) {
  const citation = `${law} ${formatArticles(articles)}`.trim();
  return (
    <div data-slot="legal-panel" className="flex min-h-0 flex-1 flex-col">
      {/* On phones the header also drags the sheet down (ActionSheet). */}
      <header data-sheet-drag="" className="shrink-0 px-4 pt-3 pb-3 md:pt-3.5">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-semibold text-(--tone-fg) text-2xs uppercase tracking-(--tracking-caps)">
            {kind}
          </p>
          <span
            data-slot="legal-severity"
            className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-(--tone-border) bg-(--surface-card) px-2 font-medium text-(--tone-fg) text-xs"
          >
            <SeverityMeter severity={severity} />
            <span className="sr-only">Önem derecesi: </span>
            {severityLabels[severity]}
          </span>
          {close}
        </div>
        <h2
          id={headingId}
          className="mt-1.5 text-balance font-semibold text-md text-strong leading-snug tracking-tight"
        >
          {heading ?? law}
        </h2>
        {heading ? <p className="mt-0.5 text-muted-foreground text-xs">{law}</p> : null}
        {summary ? (
          <div className="mt-2 text-pretty text-muted-foreground text-sm leading-relaxed">{summary}</div>
        ) : null}
      </header>
      <div className="relative grid min-h-0 flex-1 content-start gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-4">
        {details}
        {articles.length > 0 ? (
          <section>
            <h3 className={sectionLabel}>{articlesLabel}</h3>
            <ol className="grid gap-2">
              {articles.map((a, i) => (
                <ArticleItem
                  // biome-ignore lint/suspicious/noArrayIndexKey: a static list; the index keeps a repeated reference unique
                  key={`${i}:${a.article}`}
                  article={a}
                  fallback={severity}
                  severityLabels={severityLabels}
                />
              ))}
            </ol>
          </section>
        ) : null}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t bg-(--surface-card) px-3 py-2.5">
        <Button type="button" variant="ghost" size="sm" onClick={() => copyText(citation, copiedLabel)}>
          <CopyIcon aria-hidden />
          {copyLabel}
        </Button>
        {href ? (
          <Button variant="outline" size="sm" asChild>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {linkLabel}
              <ExternalLinkIcon aria-hidden />
            </a>
          </Button>
        ) : null}
      </footer>
    </div>
  );
}

// Beside a label: a low chip, and only an icon right after the text where there is no room (`tight` in tokens.css), whose
// hit area is a finger's on a phone. form.css takes the margin away where the labels stand at the end of their column.
const inlineClass =
  "-my-1 h-5.5 px-2 text-2xs after:inset-x-0 after:-inset-y-1 tight:my-0 tight:mr-(--label-action-mr,auto) tight:size-5 tight:justify-center tight:border-transparent tight:bg-transparent tight:p-0 tight:text-(--tone-fg) tight:after:-inset-1 tight:hover:border-transparent tight:aria-expanded:border-transparent tight:aria-expanded:bg-(--tone-bg) tight:max-md:after:-inset-2.5";
// Without `inline`: a taller hit area on phones and touch screens without a taller chip (32px + 8, 28px + 12).
const blockClass =
  "h-8 px-2.5 text-xs after:inset-x-0 after:-inset-y-1 md:h-7 md:pointer-coarse:after:-inset-y-1.5 md:pointer-fine:after:hidden";

/** Stops clicks inside the chip and its panel (a portal) from reaching a clickable row. */
const contain = (e: MouseEvent) => e.stopPropagation();

/**
 * A legal reference as a chip coloured by importance; opens the articles'
 * details (popover on desktop, bottom sheet on phones).
 */
export function LegalChip({
  law,
  articles = [],
  label,
  kind = "Mevzuat",
  heading,
  summary,
  severity,
  href,
  maxArticles = 2,
  articlesLabel = "İlgili maddeler",
  severityLabels,
  copyLabel = "Atfı kopyala",
  copiedLabel = "Atıf kopyalandı",
  linkLabel = "Mevzuatı aç",
  closeLabel = "Kapat",
  open,
  defaultOpen = false,
  onOpenChange,
  mobile,
  inline = false,
  icon: Icon = ScaleIcon,
  className,
  details,
  onClick,
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  /** Full name of the legal text, used in the panel and the citation. */
  law: string;
  articles?: readonly LegalArticle[];
  /** Short name on the chip ("DİK", "İmar K."); the full name by default. */
  label?: string;
  /** Small label above the heading: the kind of text ("Kanun", "Yönetmelik"). */
  kind?: string;
  /** Panel heading instead of the law's name (which then shows under it). */
  heading?: ReactNode;
  summary?: ReactNode;
  /** The chip's level; the highest of the articles' levels by default. */
  severity?: LegalSeverity;
  /** Link to the full text. */
  href?: string;
  /** Article references shown on the chip before "+N". */
  maxArticles?: number;
  articlesLabel?: string;
  severityLabels?: Partial<Record<LegalSeverity, string>>;
  copyLabel?: string;
  copiedLabel?: string;
  linkLabel?: string;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Force the bottom sheet (true) or the popover (false). */
  mobile?: boolean;
  /** Beside the label of a field or a value: a low chip, and only an icon on phones and where the label leaves no room. */
  inline?: boolean;
  /** The icon of an `inline` chip without room. */
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Extra panel sections, shown above the articles. */
  details?: ReactNode;
}) {
  const sheet = useIsMobile(mobile);
  const container = usePortalContainer();
  const headingId = useId();
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  };
  const level = severity ?? highestSeverity(articles.map((a) => a.severity));
  const labels = { ...defaultSeverityLabels, ...severityLabels };
  const name = label ?? law;
  const refs = formatArticles(articles, maxArticles);

  const chip = (
    <button
      type="button"
      data-slot="legal-chip"
      data-severity={level}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      onClick={(e) => {
        contain(e);
        onClick?.(e);
        if (sheet && !e.defaultPrevented) setOpen(true);
      }}
      className={cn(
        tone[level],
        "relative inline-flex max-w-full shrink-0 select-none items-center gap-1.5 whitespace-nowrap rounded-full border font-medium outline-none after:absolute",
        "border-(--tone-border) bg-(--tone-bg) text-(--tone-fg) transition-[border-color,box-shadow] duration-(--duration-fast)",
        "hover:border-(--tone-fg)/40 focus-visible:shadow-(--focus-shadow) aria-expanded:border-(--tone-fg)/50",
        level === "critical" &&
          "border-transparent bg-(--danger-bg) text-(--danger-fg) hover:border-transparent aria-expanded:border-transparent",
        inline ? inlineClass : blockClass,
        className,
      )}
      {...props}
    >
      {inline ? <Icon aria-hidden className="hidden size-4 shrink-0 tight:block" /> : null}
      <SeverityMeter severity={level} className={inline ? "tight:hidden" : undefined} />
      <span className={cn("truncate font-semibold", inline && "tight:sr-only")}>{name}</span>
      {refs ? (
        <>
          <span
            aria-hidden
            className={cn("h-3 w-px shrink-0 bg-current opacity-30", inline && "tight:hidden")}
          />
          {/* The leading space keeps "KVKK m. 6" apart in the accessible name; flex layout drops it on screen. */}
          <span className={cn("shrink-0 tabular", inline && "tight:sr-only")}>{` ${refs}`}</span>
        </>
      ) : null}
      {/* The name is the visible text plus the severity, so speech and voice control match the label. */}
      <span className="sr-only">, önem derecesi {labels[level]}</span>
    </button>
  );

  const panel = (close: ReactNode) => (
    <LegalPanel
      headingId={headingId}
      law={law}
      kind={kind}
      heading={heading}
      summary={summary}
      articles={articles}
      articlesLabel={articlesLabel}
      severity={level}
      severityLabels={labels}
      href={href}
      linkLabel={linkLabel}
      copyLabel={copyLabel}
      copiedLabel={copiedLabel}
      close={close}
      details={details}
    />
  );
  const closeIcon = <XIcon aria-hidden />;

  if (sheet) {
    return (
      <>
        {chip}
        <ActionSheet open={isOpen} onOpenChange={setOpen}>
          <ActionSheetContent
            title={typeof heading === "string" ? heading : law}
            hideTitle
            showCancel={false}
            onClick={contain}
            className={cn(tone[level], surfaceTint)}
            bodyClassName="p-0"
          >
            {panel(
              <ActionSheetClose aria-label={closeLabel} className={closeClass}>
                {closeIcon}
              </ActionSheetClose>,
            )}
          </ActionSheetContent>
        </ActionSheet>
      </>
    );
  }
  return (
    <PopoverPrimitive.Root open={isOpen} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>{chip}</PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal container={container}>
        <PopoverPrimitive.Content
          data-slot="legal-popover"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-labelledby={headingId}
          onClick={contain}
          className={cn(
            tone[level],
            surfaceTint,
            "z-50 flex max-h-[min(34rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-1.5rem))] origin-(--radix-popover-content-transform-origin) flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-(--shadow-lg) outline-none",
            "data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          )}
        >
          {panel(
            <PopoverPrimitive.Close aria-label={closeLabel} className={closeClass}>
              {closeIcon}
            </PopoverPrimitive.Close>,
          )}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
