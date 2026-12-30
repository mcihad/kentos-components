import { CopyButton } from "@kentos/components/common/copy-button";
import { PageWrapper } from "@kentos/components/layout/page";
import { cn } from "@kentos/components/lib/utils";
import { Button } from "@kentos/components/ui/button";
import type { ToastTone } from "@kentos/components/ui/sonner";
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon } from "lucide-react";
import { type ComponentType, createContext, type ReactNode, useContext, useState } from "react";

/** What the shell knows about the current page: its icon and neighbours. */
export type PageMeta = {
  icon?: ComponentType<{ className?: string }>;
  prev?: { href: string; label: string };
  next?: { href: string; label: string };
  /** Heading of a page that shows a part of its area file; without it the area's own is used. */
  title?: string;
  description?: string;
  /** Titles of the demos on the page; all of the area's when omitted. */
  demos?: readonly string[];
};

export const PageMetaContext = createContext<PageMeta>({});

/** The showcase's toast tone, switchable from the feedback page. */
export const ToastToneContext = createContext<{
  tone: ToastTone;
  setTone: (tone: ToastTone) => void;
}>({ tone: "plain", setTone: () => {} });

/**
 * A showcase page on the kit's PageWrapper: icon, title and description in
 * the header, demos across the full width. Previous/next links are passed as
 * the footer, which stays hidden (PageWrapper's default) unless showFooter.
 */
export function Page({
  title,
  description,
  actions,
  showHeader,
  children,
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  /** false opens the page with the slim title row instead of the big header. */
  showHeader?: boolean;
  children: ReactNode;
}) {
  const { icon, prev, next, ...own } = useContext(PageMetaContext);
  return (
    <PageWrapper
      icon={icon}
      title={own.title ?? title}
      description={own.description ?? description}
      actions={actions}
      showHeader={showHeader}
      footerFixed
      footer={
        <>
          {prev ? (
            <Button variant="ghost" size="sm" asChild className="min-w-0">
              <a href={prev.href}>
                <ArrowLeftIcon />
                <span className="truncate">{prev.label}</span>
              </a>
            </Button>
          ) : (
            <span />
          )}
          {next ? (
            <Button variant="ghost" size="sm" asChild className="min-w-0">
              <a href={next.href}>
                <span className="truncate">{next.label}</span>
                <ArrowRightIcon />
              </a>
            </Button>
          ) : null}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-8 pt-2 md:gap-10">{children}</div>
    </PageWrapper>
  );
}

/** Whether the open page shows this part of its area file. */
function useOnPage(part: string) {
  const { demos } = useContext(PageMetaContext);
  return demos === undefined || demos.includes(part);
}

/** Something on an area that is not a `Demo` but belongs to one page, named in its `demos`. */
export function OnPage({ part, children }: { part: string; children: ReactNode }) {
  return useOnPage(part) ? children : null;
}

/** The parts of a component with what each one is for; under them, where they are imported from. */
export function PartList({
  parts,
  children,
}: {
  parts: readonly (readonly [name: string, text: ReactNode])[];
  children: ReactNode;
}) {
  return (
    <section className="grid grid-cols-1 gap-3">
      <h2 className="font-semibold text-lg">Parçalar</h2>
      <div className="card @container divide-y">
        {parts.map(([name, text]) => (
          <div
            key={name}
            className="wrap-anywhere grid gap-1 px-4 py-3 text-sm @2xl:grid-cols-[16rem_minmax(0,1fr)] @2xl:gap-4"
          >
            <code className="font-medium">{name}</code>
            <p className="text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
      <p className="wrap-anywhere text-muted-foreground text-sm">{children}</p>
    </section>
  );
}

/** One example: a live preview and the code that renders it. */
export function Demo({
  title,
  description,
  code,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  code: string;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const shown = useOnPage(title);
  const id = title.toLocaleLowerCase("tr").replace(/[^a-z0-9ğüşıöç]+/g, "-");
  // Fields side by side start at one height, also when one of them has a message under it. One that is too wide
  // for the card (large text on a phone) does not take the others with it.
  const grid = className?.split(" ").includes("grid");
  if (!shown) return null;
  return (
    <section id={id} className="grid scroll-mt-20 grid-cols-1 gap-3">
      <div>
        <h2 className="font-semibold text-lg">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-muted-foreground text-sm leading-relaxed [overflow-wrap:anywhere]">
            {description}
          </p>
        ) : null}
      </div>
      {/* A site menu opens its panel in place, below the card's edge. */}
      {/* A box that hides its overflow keeps what sticks to the screen (the bar of a table's checked rows, the head of a
          table that people type into) inside. */}
      <div className="card overflow-hidden has-[[data-slot=data-table-checked]]:overflow-clip has-[[data-slot=entry-table]]:overflow-clip has-[[data-slot=navigation-menu]]:overflow-visible">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 p-4 md:p-6",
            grid && "grid-cols-1 items-start",
            className,
          )}
        >
          {children}
        </div>
        <div className={cn("border-t", !open && "rounded-b-[inherit]")}>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="flex w-full items-center gap-1.5 rounded-[inherit] px-4 py-2 text-left text-muted-foreground text-sm outline-none hover:text-foreground focus-visible:shadow-(--focus-shadow-inset)"
          >
            <ChevronDownIcon className={cn("size-4 transition-transform", open && "rotate-180")} />
            {open ? "Kodu gizle" : "Kodu göster"}
          </button>
          {open ? (
            <div className="relative border-t bg-sunken">
              <pre className="relative overflow-x-auto p-4 pr-12 font-mono text-sm leading-relaxed">
                <code>{code.trim()}</code>
              </pre>
              <CopyButton value={code.trim()} className="absolute top-2 right-2" />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** A label with its value, for token tables. */
export function Swatch({ name, value, className }: { name: string; value: string; className?: string }) {
  return (
    <div className="grid gap-1.5">
      <div className={cn("h-12 rounded-md border", className)} style={{ background: value }} />
      <code className="truncate text-2xs text-muted-foreground">{name}</code>
    </div>
  );
}
