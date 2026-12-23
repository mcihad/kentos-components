import {
  CheckIcon,
  ExternalLinkIcon,
  ImageIcon,
  InfoIcon,
  LightbulbIcon,
  type LucideIcon,
  MessageSquareWarningIcon,
  OctagonAlertIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type ComponentProps, Fragment, type MouseEvent, type ReactNode, useMemo } from "react";
import { type Language, languageOf } from "../lib/highlight";
import {
  headingId,
  inlineText,
  type MarkdownAlert,
  type MarkdownBlock,
  type MarkdownInline,
  parseMarkdown,
  revealHeading,
} from "../lib/markdown";
import { useScrolls } from "../lib/use-scrolls";
import { cn } from "../lib/utils";
import { CodeBlock } from "./code-block";

/*
 * Markdown as typeset content: reports, guides, notes. The text is parsed by
 * lib/markdown into plain objects and drawn with React elements, never as
 * HTML, so untrusted text cannot inject markup. Images of other sites become
 * links unless resolveImage allows them.
 *
 *   <Markdown source={guide} />
 *   <Markdown source={report} variant="compact" headingOffset={2} />
 */

/** A link of the document, as `renderLink` receives it. */
export type MarkdownLink = { href: string; title?: string; className: string; children: ReactNode };

type Options = {
  compact: boolean;
  headingOffset: number;
  idPrefix: string;
  renderLink?: (link: MarkdownLink) => ReactNode | undefined;
  resolveImage: (src: string) => string | undefined;
};

const linkClass =
  "rounded-xs font-medium text-link underline decoration-link/30 underline-offset-4 outline-none transition-colors duration-(--duration-fast) hover:text-link-hover hover:decoration-current focus-visible:shadow-(--focus-shadow)";

const headingClass = [
  "mt-10 mb-4 text-2xl leading-tight",
  "mt-10 mb-3 border-(--border-subtle) border-b pb-2 text-xl leading-snug",
  "mt-8 mb-2 text-lg leading-snug",
  "mt-6 mb-2 text-md",
  "mt-6 mb-1 text-sm",
  "mt-6 mb-1 text-muted-foreground text-sm",
];
const compactHeadingClass = ["mt-5 mb-2 text-md", "mt-5 mb-2 text-md", "mt-4 mb-1 text-sm"];

const alerts: Record<MarkdownAlert, { label: string; icon: LucideIcon; box: string; ink: string }> = {
  note: {
    label: "Not",
    icon: InfoIcon,
    box: "border-(--status-info-border) bg-(--status-info-bg)",
    ink: "text-status-info-fg",
  },
  tip: {
    label: "İpucu",
    icon: LightbulbIcon,
    box: "border-(--status-success-border) bg-(--status-success-bg)",
    ink: "text-status-success-fg",
  },
  important: {
    label: "Önemli",
    icon: MessageSquareWarningIcon,
    box: "border-(--border-brand)/35 bg-(--surface-brand-subtle)",
    ink: "text-brand-ink",
  },
  warning: {
    label: "Uyarı",
    icon: TriangleAlertIcon,
    box: "border-(--status-warning-border) bg-(--status-warning-bg)",
    ink: "text-status-warning-fg",
  },
  caution: {
    label: "Dikkat",
    icon: OctagonAlertIcon,
    box: "border-(--status-danger-border) bg-(--status-danger-bg)",
    ink: "text-status-danger-fg",
  },
};

const languageNames: Partial<Record<Language, string>> = {
  js: "JavaScript",
  ts: "TypeScript",
  json: "JSON",
  csharp: "C#",
  python: "Python",
  bash: "Kabuk",
  go: "Go",
  sql: "SQL",
  dart: "Dart",
  java: "Java",
  kotlin: "Kotlin",
  rust: "Rust",
  yaml: "YAML",
  xml: "XML",
  http: "HTTP",
};

function sameOrigin(src: string, base: string): boolean {
  try {
    return new URL(src, base).origin === new URL(base).origin;
  } catch {
    return false;
  }
}

// Only the application's own images load by default: an image from another
// site would tell that site who opened the document, and when.
function ownImage(src: string): string | undefined {
  // On a server there is no page to compare with: "http:host/x" must be
  // relative whichever protocol the page will have.
  const bases =
    typeof window === "undefined" ? ["http://app.invalid/", "https://app.invalid/"] : [window.location.href];
  return bases.every((base) => sameOrigin(src, base)) ? src : undefined;
}

// A web address with its own host; browsers read "\\" as "/" and skip tabs.
function leaves(href: string): boolean {
  return /^(?:https?:|\/\/)/i.test(href.replace(/[\t\n\r]/g, "").replace(/\\/g, "/"));
}

// "#section" scrolls within the document and leaves the address alone, which
// hash routers own.
function follow(e: MouseEvent<HTMLAnchorElement>, href: string, idPrefix: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  let wanted = href.slice(1);
  try {
    wanted = decodeURIComponent(wanted);
  } catch {
    // A stray "%": used as written.
  }
  const ids = [wanted, headingId(wanted)].map((id) => idPrefix + id);
  const root = e.currentTarget.closest("[data-slot=markdown]");
  const target = [...(root?.querySelectorAll<HTMLElement>("[id]") ?? [])].find((el) => ids.includes(el.id));
  if (!target) return;
  // The reader's place moves with the view, for keyboards and screen readers.
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  revealHeading(target);
}

function link(href: string, title: string | undefined, children: ReactNode, o: Options) {
  const custom = o.renderLink?.({ href, title, className: linkClass, children });
  if (custom !== undefined) return custom;
  const external = leaves(href);
  return (
    <a
      href={href}
      title={title}
      className={linkClass}
      onClick={href.startsWith("#") ? (e) => follow(e, href, o.idPrefix) : undefined}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer noopener" : undefined}
    >
      {children}
      {external ? (
        <>
          <ExternalLinkIcon aria-hidden className="ml-0.5 inline size-3 opacity-70" />
          <span className="sr-only"> (yeni sekmede açılır)</span>
        </>
      ) : null}
    </a>
  );
}

function inline(nodes: readonly MarkdownInline[], o: Options, inLink = false): ReactNode {
  return nodes.map((node, i) => {
    // The document is static: a node's place is its identity.
    const key = i;
    switch (node.type) {
      case "text":
        return <Fragment key={key}>{node.value}</Fragment>;
      case "code":
        return (
          <code
            key={key}
            className={cn(
              "rounded-sm bg-(--surface-muted) py-px font-mono text-[0.875em] text-strong",
              // Dense text has many of them, and a frame around each would be all there is to see.
              o.compact ? "px-1" : "border border-(--border-subtle) px-1.5",
            )}
          >
            {node.value}
          </code>
        );
      case "strong":
        return (
          <strong key={key} className="font-semibold text-strong">
            {inline(node.children, o, inLink)}
          </strong>
        );
      case "emphasis":
        return (
          // The typeface has no slanted letters of its own, and the ones the browser leans over reach into the space behind them.
          <em key={key} className="pr-[0.14em]">
            {inline(node.children, o, inLink)}
          </em>
        );
      case "delete":
        return (
          <del key={key} className="text-muted-foreground">
            {inline(node.children, o, inLink)}
          </del>
        );
      case "break":
        return <br key={key} />;
      case "link":
        return (
          <Fragment key={key}>{link(node.href, node.title, inline(node.children, o, true), o)}</Fragment>
        );
      case "image": {
        const src = o.resolveImage(node.src);
        if (src)
          return (
            <img
              key={key}
              src={src}
              alt={node.alt}
              title={node.title}
              loading="lazy"
              decoding="async"
              className="inline-block h-auto max-w-full rounded-lg border"
            />
          );
        const label = node.alt ? `Görsel: ${node.alt}` : "Görsel";
        // Inside a link the label is that link's text: anchors do not nest.
        if (inLink) return <Fragment key={key}>{label}</Fragment>;
        return (
          <Fragment key={key}>
            {link(
              node.src,
              node.title,
              <>
                <ImageIcon aria-hidden className="mr-1 inline size-3.5 align-text-bottom" />
                {label}
              </>,
              o,
            )}
          </Fragment>
        );
      }
      default:
        return null;
    }
  });
}

function code(info: string, text: string) {
  const [lang = "", ...rest] = info.split(/\s+/);
  const named = rest
    .join(" ")
    .replace(/^title=/, "")
    .replace(/^["']|["']$/g, "");
  const filename = /[./]/.test(named) ? named : undefined;
  const language = lang ? languageOf(lang) : languageOf(filename);
  return (
    <CodeBlock
      className="my-4"
      code={text}
      language={language}
      filename={filename}
      title={filename ? undefined : (languageNames[language] ?? (lang || undefined))}
      lineNumbers={false}
    />
  );
}

function block(node: MarkdownBlock, o: Options): ReactNode {
  switch (node.type) {
    case "heading": {
      const Tag = `h${Math.min(6, Math.max(1, node.level + o.headingOffset))}` as "h1";
      const sizes = o.compact ? compactHeadingClass : headingClass;
      return (
        <Tag
          id={o.idPrefix + node.id}
          className={cn(
            "scroll-mt-20 font-semibold text-strong tracking-tight",
            sizes[Math.min(node.level, sizes.length) - 1],
          )}
        >
          {inline(node.children, o)}
        </Tag>
      );
    }
    case "paragraph":
      return <p className={o.compact ? "my-2" : "my-3.5"}>{inline(node.children, o)}</p>;
    case "code":
      return code(node.info, node.code);
    case "rule":
      return <hr className={cn("border-(--border-subtle) border-t", o.compact ? "my-4" : "my-8")} />;
    case "quote": {
      if (!node.alert)
        return (
          <blockquote className="my-4 border-(--border-default) border-l-3 pl-4 text-muted-foreground [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            {blocks(node.children, o)}
          </blockquote>
        );
      const { label, icon: Icon, box, ink } = alerts[node.alert];
      return (
        <div
          role="note"
          data-slot="markdown-alert"
          data-alert={node.alert}
          className={cn("my-4 rounded-lg border px-4 py-3 [&>*:last-child]:mb-0", box)}
        >
          <p className={cn("flex items-center gap-2 font-semibold text-sm", ink)}>
            <Icon aria-hidden className="size-4 shrink-0" />
            {label}
          </p>
          <div className="[&>*:first-child]:mt-1.5 [&>*:last-child]:mb-0">{blocks(node.children, o)}</div>
        </div>
      );
    }
    case "list": {
      const List = node.ordered ? "ol" : "ul";
      return (
        <List
          start={node.ordered && node.start !== 1 ? node.start : undefined}
          className={cn(
            "pl-6 marker:text-muted-foreground [li_&]:my-1",
            node.ordered ? "list-decimal marker:tabular-nums" : "list-disc [ul_&]:list-[circle]",
            o.compact ? "my-2" : "my-3.5",
          )}
        >
          {node.items.map((item, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the document is static.
              key={i}
              className={cn(
                "pl-1",
                node.tight ? "mt-1" : "mt-3 [&>p]:my-2",
                "first:mt-0",
                // A numbered task keeps its number; the box follows it, and the
                // first paragraph runs on after the box.
                item.checked !== null && (node.ordered ? "[&>p:first-of-type]:inline" : "relative list-none"),
              )}
            >
              {item.checked !== null ? (
                <span
                  role="img"
                  aria-label={item.checked ? "Tamamlandı" : "Tamamlanmadı"}
                  className={cn(
                    "size-4 place-items-center rounded-xs border border-(--border-strong)",
                    node.ordered ? "mr-2 inline-grid align-text-bottom" : "-left-5 absolute top-[0.3em] grid",
                    item.checked && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {item.checked ? <CheckIcon aria-hidden className="size-3" strokeWidth={3} /> : null}
                </span>
              ) : null}
              {item.children.map((child, k) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the document is static.
                <Fragment key={k}>
                  {node.tight && child.type === "paragraph" ? (
                    <>
                      {item.children[k - 1]?.type === "paragraph" ? <br /> : null}
                      {inline(child.children, o)}
                    </>
                  ) : (
                    block(child, o)
                  )}
                </Fragment>
              ))}
            </li>
          ))}
        </List>
      );
    }
    case "table": {
      const align = (k: number) => {
        if (node.align[k] === "center") return "text-center";
        return node.align[k] === "right" ? "text-right tabular" : "text-left";
      };
      return (
        // Wide tables scroll here, never the page.
        <TableScroller>
          <table className="w-full border-collapse text-sm leading-6 [overflow-wrap:normal]">
            <thead className="bg-(--table-header-bg)">
              <tr>
                {node.head.map((cell, k) => (
                  <th
                    // biome-ignore lint/suspicious/noArrayIndexKey: columns are static.
                    key={k}
                    scope="col"
                    className={cn(
                      "whitespace-nowrap border-(--table-head-rule) border-b px-3 py-2 font-semibold text-(--table-head-fg)",
                      align(k),
                    )}
                  >
                    {cell.length ? inline(cell, o) : <span className="sr-only">{`Sütun ${k + 1}`}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {node.rows.map((row, r) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: rows are static.
                <tr key={r} className="hover:bg-(--table-row-hover)">
                  {row.map((cell, k) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: columns are static.
                    <td key={k} className={cn("px-3 py-2 align-top", align(k))}>
                      {inline(cell, o)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroller>
      );
    }
    default:
      return null;
  }
}

function blocks(nodes: readonly MarkdownBlock[], o: Options): ReactNode {
  return nodes.map((node, i) => (
    // Headings keep their identity while the text before them is edited; the
    // other blocks have none but their place.
    <Fragment key={node.type === "heading" ? `h-${node.id || inlineText(node.children)}` : i}>
      {block(node, o)}
    </Fragment>
  ));
}

/**
 * Markdown drawn as typeset content. Safe for untrusted text: raw HTML shows
 * as text, scripting addresses are dropped and other sites' images become
 * links.
 */
export function Markdown({
  source,
  variant = "document",
  headingOffset = 0,
  idPrefix = "",
  renderLink,
  resolveImage = ownImage,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  /** Markdown text, or blocks already parsed by `parseMarkdown`. */
  source: string | readonly MarkdownBlock[];
  /** "compact" for cards, reports and messages: smaller type and headings. */
  variant?: "document" | "compact";
  /** Levels added to headings, to nest under the page's own. */
  headingOffset?: number;
  /** Put before heading ids, to keep them unique with several documents. */
  idPrefix?: string;
  /** Draws a link (e.g. with the router's link); undefined keeps the default. */
  renderLink?: (link: MarkdownLink) => ReactNode | undefined;
  /** The address to load an image from, or undefined to link to it instead. */
  resolveImage?: (src: string) => string | undefined;
}) {
  const parsed = useMemo(() => (typeof source === "string" ? parseMarkdown(source) : source), [source]);
  const compact = variant === "compact";
  return (
    <div
      data-slot="markdown"
      data-variant={variant}
      className={cn(
        // relative: the visually hidden texts are absolutely placed, and inside a
        // scrolling area they would otherwise stretch the whole page.
        "relative min-w-0 text-foreground [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        compact ? "text-sm leading-6" : "text-md leading-7",
        className,
      )}
      {...props}
    >
      {blocks(parsed, { compact, headingOffset, idPrefix, renderLink, resolveImage })}
    </div>
  );
}

/** The box a wide table scrolls in; focusable while it scrolls, so a keyboard can scroll it sideways. */
function TableScroller({ children }: { children: ReactNode }) {
  const { ref, scrolls } = useScrolls();
  return (
    <div
      ref={ref}
      data-slot="markdown-table"
      tabIndex={scrolls ? 0 : undefined}
      className="relative my-4 overflow-x-auto rounded-lg border outline-none focus-visible:shadow-(--focus-shadow)"
    >
      {children}
    </div>
  );
}
