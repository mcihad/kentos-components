import { CodeXmlIcon, EyeIcon, FileTextIcon, ListIcon, PencilIcon } from "lucide-react";
import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type MarkdownHeading,
  markdownOutline,
  parseMarkdown,
  readingMinutes,
  revealHeading,
} from "../lib/markdown";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ActionMenu } from "./action-menu";
import { CodeBlock } from "./code-block";
import { CopyButton } from "./copy-button";
import { Markdown } from "./markdown";
import { MarkdownEditor } from "./markdown-editor";
import { Segmented } from "./segmented";

/*
 * A document viewer around Markdown: a header with the title and reading
 * time, a preview / source switch, a copy button and a table of contents that
 * follows the reading position (a side column when there is room, a menu or
 * bottom sheet otherwise). It grows with the page, or scrolls inside
 * `maxHeight` with a reading progress line. With `fill` it takes the room of
 * the flex column around it, such as the body of a window, without a frame.
 *
 *   <MarkdownViewer source={guide} filename="kilavuz.md" maxHeight="70dvh" />
 *
 * With onSourceChange the source view is a MarkdownEditor.
 */

type View = "preview" | "source";

// The distance below the top of the reading area at which a heading counts as
// reached; on a page it also clears the application bar.
const reachedInArea = 48;
const reachedOnPage = 112;

/**
 * The section being read, and the progress line's length written straight to
 * the element, so that scrolling does not redraw the viewer.
 */
function useReading(
  area: { current: HTMLElement | null },
  line: { current: HTMLElement | null },
  headings: readonly MarkdownHeading[],
  idPrefix: string,
  inner: boolean,
  enabled: boolean,
) {
  const [active, setActive] = useState<string>();

  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = area.current;
      if (!box) return;
      const room = box.scrollHeight - box.clientHeight;
      const progress = room > 0 ? Math.min(1, box.scrollTop / room) : 0;
      if (line.current) line.current.style.transform = `scaleX(${progress})`;
      const mark = inner ? box.getBoundingClientRect().top + reachedInArea : reachedOnPage;
      let current: string | undefined = headings[0]?.id;
      for (const { id } of headings) {
        const el = box.querySelector(`#${CSS.escape(idPrefix + id)}`);
        if (el && el.getBoundingClientRect().top <= mark) current = id;
      }
      // The last sections may be too short to ever reach the line.
      if (inner && room > 0 && box.scrollTop >= room - 2) current = headings.at(-1)?.id;
      setActive(current);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [area, line, headings, idPrefix, inner, enabled]);

  return { active, setActive };
}

/** A Markdown document with its title, contents, source view and copy button. */
export function MarkdownViewer({
  source,
  onSourceChange,
  title,
  filename,
  toc = true,
  tocDepth = 3,
  sourceView = true,
  copy = true,
  maxHeight,
  fill = false,
  actions,
  headingOffset,
  idPrefix = "",
  renderLink,
  resolveImage,
  emptyText = "Bu belge boş.",
  className,
  ...props
}: Omit<ComponentProps<"section">, "title" | "children"> &
  Pick<ComponentProps<typeof Markdown>, "headingOffset" | "idPrefix" | "renderLink" | "resolveImage"> & {
    /** The Markdown text. */
    source: string;
    /** Makes the document editable: the source view becomes an editor. */
    onSourceChange?: (source: string) => void;
    /** Header title; the document's first top heading by default. */
    title?: string;
    filename?: string;
    /** Shows the table of contents when there are two headings or more. */
    toc?: boolean;
    /** Deepest heading level listed in the contents. */
    tocDepth?: number;
    /** Shows the preview / source switch. */
    sourceView?: boolean;
    copy?: boolean;
    /** CSS max-height of the reading area, e.g. "70dvh"; otherwise the page scrolls. */
    maxHeight?: string;
    /** Takes all the room of the flex column around it and scrolls inside, without a frame of its own. */
    fill?: boolean;
    /** Extra header buttons. */
    actions?: ReactNode;
    emptyText?: string;
  }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  const outline = useMemo(() => markdownOutline(blocks, tocDepth), [blocks, tocDepth]);
  const tops = outline.filter((h) => h.level === 1);
  const heading = title || tops[0]?.text || "Belge";
  // A single leading "#" is the document's title, not one of its sections.
  const sections = useMemo(() => {
    const titled = outline[0]?.level === 1 && outline.filter((h) => h.level === 1).length === 1;
    return titled ? outline.slice(1) : outline;
  }, [outline]);
  const base = sections.reduce((least, h) => Math.min(least, h.level), 6);
  const minutes = useMemo(() => readingMinutes(blocks), [blocks]);
  const body = useMemo(
    () => (
      <Markdown
        source={blocks}
        headingOffset={headingOffset}
        idPrefix={idPrefix}
        renderLink={renderLink}
        resolveImage={resolveImage}
        className="mx-auto w-full max-w-3xl"
      />
    ),
    [blocks, headingOffset, idPrefix, renderLink, resolveImage],
  );

  const [view, setView] = useState<View>("preview");
  // The editor stays mounted once opened, so switching views keeps its undo history.
  const [edited, setEdited] = useState(false);
  const editable = onSourceChange !== undefined;
  const editing = editable && view === "source";
  const area = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const inner = fill || maxHeight !== undefined;
  const reading = view === "preview" && blocks.length > 0;
  const contents = toc && reading && sections.length > 1;
  const { active, setActive } = useReading(area, line, sections, idPrefix, inner, reading);

  const go = (id: string) => {
    const el = area.current?.querySelector<HTMLElement>(`#${CSS.escape(idPrefix + id)}`);
    if (!el) return;
    setActive(id);
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
    revealHeading(el);
  };

  return (
    <section
      data-slot="markdown-viewer"
      aria-label={heading}
      // overflow-clip, not hidden: the contents column stays sticky on a page.
      className={cn(
        "card @container min-w-0 overflow-clip",
        fill && "flex min-h-0 flex-1 flex-col rounded-none border-0 shadow-none",
        className,
      )}
      {...props}
    >
      <header className="relative flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2.5 @md:px-4">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-md bg-(--surface-brand-subtle) text-brand-ink"
        >
          <FileTextIcon className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1 basis-32">
          <p className="truncate font-semibold text-sm text-strong">{heading}</p>
          <p className="truncate text-muted-foreground text-xs">
            {filename ? <span className="font-mono">{filename} · </span> : null}
            {minutes} dk okuma
          </p>
        </div>
        <div className="ml-auto flex items-center @md:gap-1">
          {actions}
          {contents ? (
            <ActionMenu
              title="İçindekiler"
              entries={sections.map((h) => ({
                label: `${"\u2003".repeat(h.level - base)}${h.text}`,
                // After the menu has closed and returned focus to its button.
                onSelect: () => window.setTimeout(() => go(h.id), 60),
              }))}
              contentClassName="max-h-80 max-w-80"
            >
              <Button variant="ghost" size="icon" aria-label="İçindekiler" className="@3xl:hidden">
                <ListIcon />
              </Button>
            </ActionMenu>
          ) : null}
          {sourceView ? (
            <Segmented
              label="Görünüm"
              value={view}
              onValueChange={(next) => {
                setView(next);
                if (next === "source") setEdited(true);
              }}
              variant="quiet"
              size="sm"
              options={[
                { value: "preview", label: "Önizleme", icon: EyeIcon },
                editable
                  ? { value: "source", label: "Düzenle", icon: PencilIcon }
                  : { value: "source", label: "Kaynak", icon: CodeXmlIcon },
              ]}
            />
          ) : null}
          {copy ? (
            <CopyButton value={source} label="Markdown metnini kopyala" className="size-10 md:size-9" />
          ) : null}
        </div>
        {inner && reading ? (
          <span
            aria-hidden
            ref={line}
            // Not a scale-x-0 class: that is the `scale` property, which would
            // multiply the transform written while scrolling to nothing.
            className="-bottom-px absolute inset-x-0 h-0.5 origin-left bg-primary"
            style={{ transform: "scaleX(0)" }}
          />
        ) : null}
      </header>

      {editing ? null : (
        <div
          ref={area}
          data-markdown-scroll={inner ? "" : undefined}
          style={maxHeight === undefined ? undefined : { maxHeight }}
          // The page carries on scrolling once the document ends.
          className={cn(
            "relative",
            inner && "overflow-y-auto",
            // The contents beside the text measure their height by it (`cqh`).
            fill && "min-h-0 flex-1 [container-type:size]",
          )}
        >
          {view === "source" ? (
            <CodeBlock code={source} wrap copy={false} className="rounded-none border-0" />
          ) : blocks.length === 0 ? (
            <p className="px-4 py-12 text-center text-muted-foreground text-sm">{emptyText}</p>
          ) : (
            <div
              className={cn(
                "grid grid-cols-[minmax(0,1fr)] gap-10 px-4 py-5 @xl:px-8 @xl:py-7",
                contents && "@3xl:grid-cols-[minmax(0,1fr)_13rem]",
              )}
            >
              {body}
              {contents ? (
                <nav aria-label="İçindekiler" className="hidden @3xl:block">
                  <div
                    className={cn(
                      "sticky overflow-y-auto",
                      inner
                        ? "top-4"
                        : "top-[calc(var(--topbar-h)+1rem)] max-h-[calc(100dvh-var(--topbar-h)-2rem)]",
                    )}
                    style={inner ? { maxHeight: `calc(${maxHeight ?? "100cqh"} - 2rem)` } : undefined}
                  >
                    <p className="mb-2 font-semibold text-2xs text-muted-foreground uppercase tracking-(--tracking-caps)">
                      İçindekiler
                    </p>
                    <ol className="border-(--border-subtle) border-l">
                      {sections.map((h) => (
                        <li key={h.id}>
                          <a
                            href={`#${idPrefix}${h.id}`}
                            aria-current={active === h.id ? "location" : undefined}
                            onClick={(e: MouseEvent) => {
                              if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                              e.preventDefault();
                              go(h.id);
                            }}
                            className="-ml-px block border-transparent border-l-2 py-1.5 pr-2 text-muted-foreground text-sm leading-snug outline-none transition-colors duration-(--duration-fast) hover:text-foreground focus-visible:shadow-(--focus-shadow-inset) aria-[current=location]:border-(--text-brand) aria-[current=location]:font-medium aria-[current=location]:text-brand-ink"
                            style={{ paddingLeft: `${0.75 + (h.level - base) * 0.75}rem` }}
                          >
                            {h.text}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </div>
                </nav>
              ) : null}
            </div>
          )}
        </div>
      )}
      {editable && edited ? (
        <div hidden={!editing} className={cn(fill && "flex min-h-0 flex-1 flex-col")}>
          <MarkdownEditor
            value={source}
            onValueChange={onSourceChange}
            views={["write", "split"]}
            height={fill ? "auto" : (maxHeight ?? "32rem")}
            headingOffset={headingOffset}
            idPrefix={`${idPrefix}duzenle-`}
            renderLink={renderLink}
            resolveImage={resolveImage}
            className={cn("rounded-none border-0 shadow-none", fill && "min-h-0 flex-1")}
          />
        </div>
      ) : null}
    </section>
  );
}
