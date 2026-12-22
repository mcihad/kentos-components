import { ChevronDownIcon, ExternalLinkIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { cn } from "../lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import type { MarkdownLink } from "./markdown";

/** A document or page an answer draws on. */
export type ChatSource = {
  id: string;
  title: string;
  /** Opens the source; without it the source is listed but not a link. */
  href?: string;
  /** The passage the answer used. */
  snippet?: string;
  /** A short line under the title: the site, the document number, the page. */
  meta?: string;
};

/** The site of an address without "www." ("mevzuat.gov.tr"), or undefined. */
export function sourceHost(href?: string): string | undefined {
  if (!href) return undefined;
  try {
    const url = new URL(href);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.hostname.replace(/^www\./, "")
      : undefined;
  } catch {
    return undefined;
  }
}

function external(href: string) {
  return sourceHost(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

/**
 * A numbered marker in an answer's text that points to a source ("[2]").
 * A link when the source has an address; its name says which source.
 */
export function Citation({
  index,
  source,
  label = "Kaynak",
  className,
}: {
  /** The number shown, counted from 1 as in `SourceList`. */
  index: number;
  source: ChatSource;
  label?: string;
  className?: string;
}) {
  const classes = cn(
    "relative ms-0.5 inline-grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-brand-subtle px-1 align-[0.15em] font-medium text-2xs text-brand-ink tabular leading-none no-underline outline-none after:absolute after:-inset-3 after:content-[''] focus-visible:shadow-(--focus-shadow) md:pointer-fine:after:hidden",
    source.href && "hover:bg-(--surface-selected)",
    className,
  );
  const name = `${label} ${index}: ${source.title}`;
  const marker = source.href ? (
    <a
      data-slot="citation"
      href={source.href}
      aria-label={name}
      className={classes}
      {...external(source.href)}
    >
      {index}
    </a>
  ) : (
    <span data-slot="citation" role="img" aria-label={name} className={classes}>
      {index}
    </span>
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>{marker}</TooltipTrigger>
      <TooltipContent className="max-w-64">{source.title}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A `renderLink` for `Markdown` (and `ChatMessage`) that draws the links
 * `[2](#kaynak-2)` of an answer as `Citation`s of `sources` (counted from 1).
 * Other links, and numbers with no source, stay ordinary links.
 */
export function citationLinks(
  sources: readonly ChatSource[],
  prefix = "#kaynak-",
): (link: MarkdownLink) => ReactNode | undefined {
  return (link) => {
    if (!link.href.startsWith(prefix)) return undefined;
    const index = Number(link.href.slice(prefix.length));
    const source = Number.isInteger(index) ? sources[index - 1] : undefined;
    return source ? <Citation index={index} source={source} /> : undefined;
  };
}

/**
 * The sources under an answer, folded under "Kaynaklar · 3": numbered as
 * the `Citation`s in the text, each with its title, site and the passage
 * used.
 */
export function SourceList({
  sources,
  label = "Kaynaklar",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  ...props
}: Omit<ComponentProps<typeof Collapsible>, "children" | "asChild"> & {
  sources: readonly ChatSource[];
  label?: string;
}) {
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  if (sources.length === 0) return null;
  return (
    <Collapsible
      data-slot="source-list"
      open={open}
      onOpenChange={(next) => {
        if (openProp === undefined) setInner(next);
        onOpenChange?.(next);
      }}
      className={cn("grid gap-2", className)}
      {...props}
    >
      <CollapsibleTrigger className="group -ms-2 inline-flex h-[max(var(--control-h-sm),2.25rem)] w-fit items-center gap-1.5 rounded-md px-2 text-muted-foreground text-sm outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) hover:text-foreground focus-visible:shadow-(--focus-shadow) md:h-(--control-h-sm)">
        <span>
          {label} · <span className="tabular">{sources.length}</span>
        </span>
        <ChevronDownIcon
          aria-hidden
          className="size-4 shrink-0 transition-transform duration-(--duration-fast) group-data-[state=open]:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        {/* Two side by side where the message is wide enough for both. */}
        <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(15rem,calc(100%/3+1px))),1fr))] gap-2">
          {sources.map((source, i) => {
            const host = sourceHost(source.href);
            const body = (
              <>
                <span className="flex items-start gap-2">
                  <span className="mt-0.5 grid h-4.5 min-w-4.5 shrink-0 place-items-center rounded-sm bg-(--surface-muted) px-1 font-medium text-2xs text-muted-foreground tabular leading-none">
                    {i + 1}
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="line-clamp-2 font-medium text-sm text-strong">{source.title}</span>
                    {source.meta || host ? (
                      <span className="truncate text-muted-foreground text-xs">{source.meta ?? host}</span>
                    ) : null}
                  </span>
                  {host ? (
                    <ExternalLinkIcon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-subtle" />
                  ) : null}
                </span>
                {source.snippet ? (
                  <span className="line-clamp-2 text-muted-foreground text-xs leading-5">
                    {source.snippet}
                  </span>
                ) : null}
              </>
            );
            const box = "grid h-full content-start gap-1.5 rounded-lg border bg-card p-3";
            return (
              <li key={source.id} data-slot="source-list-item">
                {source.href ? (
                  <a
                    href={source.href}
                    className={cn(
                      box,
                      "outline-none transition-colors duration-(--duration-fast) hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow)",
                    )}
                    {...external(source.href)}
                  >
                    {body}
                  </a>
                ) : (
                  <div className={box}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
