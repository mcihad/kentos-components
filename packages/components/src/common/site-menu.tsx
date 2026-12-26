import { MenuIcon } from "lucide-react";
import {
  type ComponentProps,
  type ComponentType,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import { Button } from "../ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuItemClass,
} from "../ui/navigation-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";

/*
 * The main menu of a site citizens visit, from data: a bar whose entries open
 * panels of links on desktop, a "Menü" button and a sheet on phones and where
 * the entries do not fit. The menu of an application behind a sign-in is the
 * Sidebar.
 *
 *   <SiteMenu items={[
 *     { label: "Hizmetler", groups: [{ title: "Ödeme", links: [{ label: "Emlak vergisi", href: "/odeme/emlak" }] }] },
 *     { label: "İletişim", href: "/iletisim" },
 *   ]} />
 */

/** A link in a panel of the menu. */
export type SiteMenuLink = {
  label: string;
  href: string;
  description?: string;
  icon?: ComponentType<{ className?: string }>;
  /** The page that is open. */
  current?: boolean;
};

/** An entry of the menu: a link (`href`), or a panel of links (`groups`). */
export type SiteMenuItem = {
  label: string;
  href?: string;
  current?: boolean;
  groups?: readonly { title?: string; links: readonly SiteMenuLink[] }[];
};

type Anchor = ComponentType<ComponentProps<"a">>;
const PlainAnchor: Anchor = (props) => <a {...props} />;

const isCurrent = (item: SiteMenuItem) =>
  item.current || item.groups?.some((group) => group.links.some((link) => link.current)) || false;

/** A site's main menu: panels of links on desktop, a sheet on phones. */
export function SiteMenu({
  items,
  label = "Ana menü",
  menuLabel = "Menü",
  footer,
  linkComponent: A = PlainAnchor,
  mobile,
  className,
}: {
  items: readonly SiteMenuItem[];
  /** Accessible name of the menu. */
  label?: string;
  /** The button and the title of the sheet on phones. */
  menuLabel?: string;
  /** Under the links in the sheet on phones: sign in, phone number. */
  footer?: ReactNode;
  /** Draws the links, for a router: takes the props of an `<a>`. */
  linkComponent?: Anchor;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const narrow = useIsMobile(mobile);
  const tight = useTight(root, items.map((item) => item.label).join("|"), mobile === undefined && !narrow);
  if (narrow || tight) {
    return (
      <div ref={root} data-slot="site-menu" className={cn("flex min-w-fit flex-1", className)}>
        <PhoneMenu {...{ items, label, menuLabel, footer, A }} />
      </div>
    );
  }
  // The entries must not widen what holds the menu, or it would always seem to have room.
  return (
    <div
      ref={root}
      data-slot="site-menu"
      className={cn("flex min-w-0 flex-1 contain-inline-size", className)}
    >
      <NavigationMenu aria-label={label} className="flex-none">
        <NavigationMenuList>
          {items.map((item) => (
            <NavigationMenuItem key={item.label}>
              {item.groups ? (
                <>
                  <NavigationMenuTrigger data-active={isCurrent(item) ? "" : undefined}>
                    {item.label}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <Panel groups={item.groups} A={A} />
                  </NavigationMenuContent>
                </>
              ) : (
                <NavigationMenuLink
                  asChild
                  active={item.current}
                  className={cn(navigationMenuItemClass, "flex-row py-0")}
                >
                  <A href={item.href}>{item.label}</A>
                </NavigationMenuLink>
              )}
            </NavigationMenuItem>
          ))}
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  );
}

/** Whether the bar of entries (`key`) is wider than the place it has, as on a tablet. */
function useTight(root: RefObject<HTMLDivElement | null>, key: string, watch: boolean) {
  // The width the entries need, kept while the button stands in for them.
  const [short, setShort] = useState<{ key: string; need: number } | null>(null);
  const tight = watch && short?.key === key;
  const need = tight ? short.need : null;
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !watch) return;
    const measure = () => {
      const width =
        need ?? el.querySelector<HTMLElement>("[data-slot=navigation-menu-list]")?.offsetWidth ?? 0;
      if (width > el.clientWidth) setShort({ key, need: width });
      else if (need !== null) setShort(null);
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => resize.disconnect();
  }, [root, key, watch, need]);
  return tight;
}

function Panel({ groups, A }: { groups: NonNullable<SiteMenuItem["groups"]>; A: Anchor }) {
  const id = useId();
  const wide = groups.length > 1;
  return (
    <div
      className={cn(
        "grid gap-x-3 gap-y-4 p-1",
        wide
          ? "w-[min(42rem,calc(100vw-3.5rem))] grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]"
          : "w-[min(22rem,calc(100vw-3.5rem))]",
      )}
    >
      {groups.map((group, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups have no key of their own.
        <div key={i}>
          {group.title ? (
            <p id={`${id}-${i}`} className="px-2.5 pt-1 pb-1.5 font-semibold text-muted-foreground text-xs">
              {group.title}
            </p>
          ) : null}
          <ul aria-labelledby={group.title ? `${id}-${i}` : undefined}>
            {group.links.map((link) => (
              <li key={link.href}>
                <NavigationMenuLink asChild active={link.current} className="flex-row items-start gap-3">
                  <A href={link.href}>
                    <LinkBody link={link} />
                  </A>
                </NavigationMenuLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function LinkBody({ link }: { link: SiteMenuLink }) {
  const Icon = link.icon;
  return (
    <>
      {Icon ? <Icon aria-hidden className="mt-0.5 size-4.5 shrink-0 text-brand-ink" /> : null}
      <span className="grid min-w-0 gap-0.5">
        <span className="font-medium text-foreground">{link.label}</span>
        {link.description ? (
          <span className="text-muted-foreground text-xs leading-snug">{link.description}</span>
        ) : null}
      </span>
    </>
  );
}

const rowClass =
  "flex min-h-11 items-center gap-3 rounded-md px-2 py-2 text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) aria-[current]:bg-(--surface-selected)";

function PhoneMenu({
  items,
  label,
  menuLabel,
  footer,
  A,
}: {
  items: readonly SiteMenuItem[];
  label: string;
  menuLabel: string;
  footer?: ReactNode;
  A: Anchor;
}) {
  const [open, setOpen] = useState(false);
  const current = items.find((item) => item.groups && isCurrent(item));
  const close = () => setOpen(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost">
          <MenuIcon />
          {menuLabel}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        className="w-[min(22rem,88vw)] gap-0 pt-[env(safe-area-inset-top)] sm:max-w-none"
      >
        <SheetHeader>
          <SheetTitle>{menuLabel}</SheetTitle>
          <SheetDescription className="sr-only">{label}</SheetDescription>
        </SheetHeader>
        <nav
          aria-label={label}
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4"
        >
          <Accordion type="single" collapsible defaultValue={current?.label}>
            {items.map((item) =>
              item.groups ? (
                <AccordionItem key={item.label} value={item.label}>
                  <AccordionTrigger className="px-2">{item.label}</AccordionTrigger>
                  <AccordionContent className="px-0 pt-0">
                    {item.groups.map((group, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: groups have no key of their own.
                      <div key={i} className="mb-2 last:mb-0">
                        {group.title ? (
                          <p className="px-2 pt-1 pb-1 font-semibold text-muted-foreground text-xs">
                            {group.title}
                          </p>
                        ) : null}
                        <ul>
                          {group.links.map((link) => (
                            <li key={link.href}>
                              <A
                                href={link.href}
                                aria-current={link.current ? "page" : undefined}
                                onClick={close}
                                className={rowClass}
                              >
                                <LinkBody link={link} />
                              </A>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              ) : (
                <div key={item.label} className="border-b py-1">
                  <A
                    href={item.href}
                    aria-current={item.current ? "page" : undefined}
                    onClick={close}
                    className={cn(rowClass, "font-medium text-strong")}
                  >
                    {item.label}
                  </A>
                </div>
              ),
            )}
          </Accordion>
        </nav>
        {footer ? (
          <div className="border-t p-(--panel-p) pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
