import { AppearancePanel } from "@kentos/components/common/appearance-panel";
import { DialogHost } from "@kentos/components/common/dialog-host";
import {
  AppShell,
  AppShellActions,
  AppShellBreadcrumb,
  AppShellHeader,
  AppShellMain,
  AppShellMenuButton,
  AppShellSidebar,
} from "@kentos/components/layout/app-shell";
import {
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarSearch,
  SidebarTree,
  SidebarTreeBranch,
} from "@kentos/components/layout/sidebar";
import { useAppearance } from "@kentos/components/lib/theme";
import { BreadcrumbItem, BreadcrumbPage, BreadcrumbSeparator } from "@kentos/components/ui/breadcrumb";
import { Button } from "@kentos/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@kentos/components/ui/sheet";
import { Skeleton } from "@kentos/components/ui/skeleton";
import { Toaster, type ToastTone } from "@kentos/components/ui/sonner";
import { TooltipProvider } from "@kentos/components/ui/tooltip";
import { MoonIcon, PaletteIcon, SunIcon } from "lucide-react";
import { Suspense, startTransition, useEffect, useRef, useState } from "react";
import { type PageMeta, PageMetaContext, ToastToneContext } from "./demo";
import { branchIcons, movedPages, pages, type ShowcasePage } from "./pages";
import { kitVersion } from "./version";

/** What the main area shows while a page's code loads. */
function PageFallback() {
  return (
    <div role="status" aria-label="Sayfa yükleniyor" className="grid gap-4 p-4 md:p-(--gutter)">
      <Skeleton className="h-8 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function currentId() {
  const id = window.location.hash.replace(/^#\/?/, "").split("#")[0] ?? "";
  return movedPages[id] ?? id;
}

/** The showcase site: a sidebar of sections and the selected page. */
export function App() {
  const [toastTone, setToastTone] = useState<ToastTone>("plain");
  const [active, setActive] = useState(currentId);
  const [appearance, setAppearance] = useState(false);
  const { resolved, setAppearance: set } = useAppearance();
  useEffect(() => {
    // A transition keeps the page on screen while the next one loads.
    const on = () => startTransition(() => setActive(currentId()));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  // Back to the top once the next page is in place, not when its link is followed.
  const first = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the page changes.
  useEffect(() => {
    if (first.current) first.current = false;
    else window.scrollTo(0, 0);
  }, [active]);
  const index = Math.max(
    0,
    pages.findIndex((p) => p.id === active),
  );
  const page = pages[index];
  const Current = page?.component ?? PageFallback;
  const neighbour = (p: ShowcasePage | undefined) => (p ? { href: `#/${p.id}`, label: p.label } : undefined);
  const meta: PageMeta = {
    icon: page?.icon,
    title: page?.demos ? page.label : undefined,
    description: page?.description,
    demos: page?.demos,
    prev: neighbour(pages[index - 1]),
    next: neighbour(pages[index + 1]),
  };
  const groups = [...new Set(pages.map((p) => p.group))];
  // Pages inside a branch go without icons: the connector lines place them.
  const menuItem = (p: ShowcasePage) => (
    <SidebarItem
      key={p.id}
      icon={p.branch ? undefined : p.icon}
      label={p.label}
      keywords={p.keywords}
      active={active === p.id}
      asChild
    >
      {/* biome-ignore lint/a11y/useAnchorContent: SidebarItem renders the icon and label inside. */}
      <a href={`#/${p.id}`} />
    </SidebarItem>
  );
  return (
    <TooltipProvider>
      <AppShell sidebarStorageKey="kentos-showcase-sidebar">
        <AppShellSidebar label="Vitrin menüsü">
          <SidebarHeader>
            <SidebarBrand
              logo={<span className="font-bold text-sm">K</span>}
              title="KentOS Bileşenleri"
              subtitle={`Vitrin · ${kitVersion}`}
              chevron={false}
              onClick={() => {
                window.location.hash = "#/";
              }}
            />
          </SidebarHeader>
          <SidebarSearch placeholder="Bileşen ara" />
          <SidebarContent label="Bölümler" emptyText="Eşleşen bileşen yok">
            {groups.map((g) => (
              <SidebarGroup key={g} label={g}>
                <SidebarTree aria-label={g}>
                  {pages
                    .filter((p) => p.group === g)
                    .map((p, i, list) => {
                      if (!p.branch) return menuItem(p);
                      // The branch stands where its first page does.
                      if (list.findIndex((other) => other.branch === p.branch) !== i) return null;
                      return (
                        <SidebarTreeBranch key={p.branch} icon={branchIcons[p.branch]} label={p.branch}>
                          {list.filter((other) => other.branch === p.branch).map((other) => menuItem(other))}
                        </SidebarTreeBranch>
                      );
                    })}
                </SidebarTree>
              </SidebarGroup>
            ))}
          </SidebarContent>
          <SidebarFooter>
            <SidebarItem icon={PaletteIcon} label="Görünümü özelleştir" onClick={() => setAppearance(true)} />
          </SidebarFooter>
        </AppShellSidebar>
        <AppShellHeader>
          <AppShellMenuButton />
          <AppShellBreadcrumb>
            <BreadcrumbItem>{page?.group}</BreadcrumbItem>
            <BreadcrumbSeparator />
            {page?.branch ? (
              <>
                <BreadcrumbItem>
                  <span className="truncate">{page.branch}</span>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage>{page?.label}</BreadcrumbPage>
            </BreadcrumbItem>
          </AppShellBreadcrumb>
          <AppShellActions>
            <Button
              variant="ghost"
              size="icon"
              aria-label={resolved === "dark" ? "Açık temaya geç" : "Koyu temaya geç"}
              onClick={() => set({ mode: resolved === "dark" ? "light" : "dark" })}
            >
              {resolved === "dark" ? <SunIcon /> : <MoonIcon />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAppearance(true)}>
              <PaletteIcon />
              <span className="max-sm:sr-only">Görünüm</span>
            </Button>
          </AppShellActions>
        </AppShellHeader>
        <AppShellMain contained={false}>
          <PageMetaContext.Provider value={meta}>
            <ToastToneContext.Provider value={{ tone: toastTone, setTone: setToastTone }}>
              <Suspense fallback={<PageFallback />}>
                <Current key={page?.id} />
              </Suspense>
            </ToastToneContext.Provider>
          </PageMetaContext.Provider>
        </AppShellMain>
      </AppShell>
      <Sheet open={appearance} onOpenChange={setAppearance}>
        <SheetContent side="right" className="w-[min(22rem,100vw)] gap-0 overflow-y-auto sm:max-w-none">
          <SheetHeader>
            <SheetTitle>Görünüm</SheetTitle>
            <SheetDescription>
              Seçimler bütün bileşenlere anında uygulanır ve bu tarayıcıda saklanır.
            </SheetDescription>
          </SheetHeader>
          <AppearancePanel className="px-(--panel-p) pb-6" />
        </SheetContent>
      </Sheet>
      <Toaster position="bottom-right" tone={toastTone} />
      <DialogHost />
    </TooltipProvider>
  );
}
