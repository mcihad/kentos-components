import {
  AppShell,
  AppShellActions,
  AppShellHeader,
  AppShellMain,
  AppShellSpacer,
} from "@kentos/components/layout/app-shell";
import { NavRail, type NavRailEntry } from "@kentos/components/layout/nav-rail";
import { PageAction, PageWrapper } from "@kentos/components/layout/page";
import { Button } from "@kentos/components/ui/button";
import {
  ArchiveIcon,
  BellIcon,
  ChartColumnIcon,
  CircleHelpIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MapIcon,
  PlusIcon,
  SettingsIcon,
  StampIcon,
  UsersIcon,
} from "lucide-react";
import { type ComponentProps, createContext, useContext, useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

// The links of the examples switch the page shown instead of leaving this one.
const Select = createContext<(href: string) => void>(() => {});

function DemoLink({ href = "", onClick, ...props }: ComponentProps<"a">) {
  const select = useContext(Select);
  return (
    <a
      href={`#/nav-rail?${href}`}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
        select(href);
      }}
      {...props}
    />
  );
}

const pages: Record<string, { title: string; icon: NavRailEntry["icon"] }> = {
  ozet: { title: "Özet", icon: LayoutDashboardIcon },
  basvurular: { title: "Başvurular", icon: InboxIcon },
  "ruhsat/yapi": { title: "Yapı ruhsatı", icon: StampIcon },
  "ruhsat/iskan": { title: "İskân", icon: StampIcon },
  "ruhsat/isyeri": { title: "İşyeri açma", icon: StampIcon },
  harita: { title: "Harita", icon: MapIcon },
  "rapor/aylik": { title: "Aylık özet", icon: ChartColumnIcon },
  "rapor/mahalle": { title: "Mahalle bazında", icon: ChartColumnIcon },
  arsiv: { title: "Arşiv", icon: ArchiveIcon },
  ayarlar: { title: "Ayarlar", icon: SettingsIcon },
  yardim: { title: "Yardım", icon: CircleHelpIcon },
};

/** The sections of an example zoning office application, `at` marking the open page. */
function sections(at: string): { items: NavRailEntry[]; footerItems: NavRailEntry[] } {
  const link = (label: string, href: string, description?: string) => ({
    label,
    href,
    description,
    current: at === href,
  });
  const entry = (label: string, icon: NavRailEntry["icon"], href: string) => ({
    label,
    icon,
    href,
    current: at === href,
  });
  return {
    items: [
      entry("Özet", LayoutDashboardIcon, "ozet"),
      {
        ...entry("Başvurular", InboxIcon, "basvurular"),
        badge: 12,
        badgeLabel: "12 yeni başvuru",
      },
      {
        label: "Ruhsatlar",
        icon: StampIcon,
        children: [
          link("Yapı ruhsatı", "ruhsat/yapi", "Yeni yapı ve tadilat"),
          link("İskân", "ruhsat/iskan", "Yapı kullanma izni"),
          link("İşyeri açma", "ruhsat/isyeri", "Ruhsat ve çalışma izni"),
        ],
      },
      entry("Harita", MapIcon, "harita"),
      {
        label: "Raporlar",
        icon: ChartColumnIcon,
        children: [link("Aylık özet", "rapor/aylik"), link("Mahalle bazında", "rapor/mahalle")],
      },
      entry("Arşiv", ArchiveIcon, "arsiv"),
    ],
    footerItems: [entry("Ayarlar", SettingsIcon, "ayarlar"), entry("Yardım", CircleHelpIcon, "yardim")],
  };
}

function Brand() {
  return (
    <span className="grid size-9 place-items-center rounded-lg bg-(--sidebar-item-active-bg) font-bold text-(--sidebar-item-active-fg) text-sm">
      K
    </span>
  );
}

function Account({ wide = false }: { wide?: boolean }) {
  return wide ? (
    <Button variant="outline" className="w-full justify-start" onClick={() => toast("Hesap menüsü")}>
      <UsersIcon />
      Ayşe Yılmaz
    </Button>
  ) : (
    <button
      type="button"
      onClick={() => toast("Hesap menüsü")}
      className="grid size-9 place-items-center rounded-full bg-(--sidebar-menu-bg) font-semibold text-(--sidebar-item-active-fg) text-xs outline-none focus-visible:shadow-(--focus-shadow)"
    >
      <span aria-hidden>AY</span>
      <span className="sr-only">Hesap: Ayşe Yılmaz</span>
    </button>
  );
}

function Example({ phone = false }: { phone?: boolean }) {
  const [at, setAt] = useState("basvurular");
  const page = pages[at] ?? pages.ozet;
  return (
    <Select.Provider value={setAt}>
      <AppShell height={phone ? "100%" : "680px"} mobile={phone || undefined} sidebarShortcut={null}>
        <NavRail
          {...sections(at)}
          brand={<Brand />}
          action={{ label: "Yeni", icon: PlusIcon, onSelect: () => toast("Yeni başvuru") }}
          footer={<Account wide={phone} />}
          linkComponent={DemoLink}
        />
        <AppShellHeader>
          <span className="font-semibold text-strong">İmar ve Şehircilik</span>
          <AppShellSpacer />
          <AppShellActions>
            <Button variant="ghost" size="icon" aria-label="Bildirimler" onClick={() => toast("Bildirimler")}>
              <BellIcon />
            </Button>
          </AppShellActions>
        </AppShellHeader>
        <AppShellMain>
          <PageWrapper
            icon={page?.icon}
            title={page?.title ?? ""}
            description="Ray menüyle kurulmuş bir uygulamanın sayfası."
            actions={
              <PageAction
                icon={PlusIcon}
                label="Yeni başvuru"
                variant="default"
                onClick={() => toast("Yeni başvuru")}
              />
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: placeholders.
                <div key={i} className="card h-24 p-4 text-muted-foreground text-sm">
                  Kayıt {i + 1}
                </div>
              ))}
            </div>
          </PageWrapper>
        </AppShellMain>
      </AppShell>
    </Select.Provider>
  );
}

function Plain() {
  const [at, setAt] = useState("ozet");
  const items: NavRailEntry[] = [
    { label: "Özet", icon: LayoutDashboardIcon, href: "ozet", current: at === "ozet" },
    { label: "Başvurular", icon: InboxIcon, href: "basvurular", current: at === "basvurular" },
    { label: "Harita", icon: MapIcon, href: "harita", current: at === "harita" },
    { label: "Arşiv", icon: ArchiveIcon, href: "arsiv", current: at === "arsiv" },
  ];
  return (
    <Select.Provider value={setAt}>
      <div className="flex h-96 w-full flex-col overflow-hidden rounded-lg border md:flex-row">
        <NavRail items={items} linkComponent={DemoLink} className="max-md:order-last" />
        <div className="flex-1 p-6 text-muted-foreground text-sm">{pages[at]?.title}</div>
      </div>
    </Select.Provider>
  );
}

export function NavRailPage() {
  return (
    <Page
      title="Ray menü"
      description="Birkaç ana bölümü olan uygulamaların dar menüsü: simgenin altında kısa bir ad. Kenar menüsü kalabalık gelen, bölümleri az uygulamalar içindir."
    >
      <Demo
        title="Ray menü"
        description="Etkin bölümü kayan bir hap gösterir. Alt sayfaları olan bölüm (Ruhsatlar, Raporlar) fareyle üstünde durunca ya da basınca yanında bir panel açar; ok tuşlarıyla da gezilir. Üstte marka ve ana işlem, altta ayarlar ve hesap durur. Telefonda alt sekme çubuğu olur."
        className="block p-0 md:p-0"
        code={`<AppShell>
  <NavRail
    brand={<Logo />}
    action={{ label: "Yeni", icon: PlusIcon, onSelect: createApplication }}
    items={[
      { label: "Özet", icon: LayoutDashboardIcon, href: "/" },
      { label: "Başvurular", icon: InboxIcon, href: "/basvurular", current: true, badge: 12, badgeLabel: "12 yeni başvuru" },
      { label: "Ruhsatlar", icon: StampIcon, children: [
        { label: "Yapı ruhsatı", href: "/ruhsat/yapi", description: "Yeni yapı ve tadilat" },
        …
      ] },
      …
    ]}
    footerItems={[
      { label: "Ayarlar", icon: SettingsIcon, href: "/ayarlar" },
      { label: "Yardım", icon: CircleHelpIcon, href: "/yardim" },
    ]}
    footer={<AccountMenu />}
    linkComponent={RouterLink}
  />
  <AppShellHeader>…</AppShellHeader>
  <AppShellMain>…</AppShellMain>
</AppShell>`}
      >
        <div className="isolate">
          <Example />
        </div>
      </Demo>

      <Demo
        title="Telefonda"
        description="Aynı menü telefonda başparmağın ulaştığı alt çubuk olur. Beşten fazlası, ayarlar ve hesap Diğer'in açtığı sayfaya geçer; alt sayfalı bölüm kendi sayfasını açar. Ana işlemi sayfanın yüzen düğmesi taşır."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<AppShell>
  <NavRail items={…} footerItems={…} footer={<AccountMenu />} linkComponent={RouterLink} />
  <AppShellMain>
    <PageWrapper title="Başvurular" actions={<PageAction icon={PlusIcon} label="Yeni başvuru" variant="default" onClick={…} />}>…</PageWrapper>
  </AppShellMain>
</AppShell>`}
      >
        <div className="isolate h-[min(680px,calc(100svh-11rem))] w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
          <Example phone />
        </div>
      </Demo>

      <Demo
        title="Yalın"
        description="Marka, işlem ve alt kısım isteğe bağlıdır; AppShell dışında da kendi kutusunu doldurur. Telefonda yine alt çubuktur."
        code={`<div className="flex h-96">
  <NavRail
    items={[
      { label: "Özet", icon: LayoutDashboardIcon, href: "/", current: true },
      { label: "Başvurular", icon: InboxIcon, href: "/basvurular" },
      …
    ]}
    linkComponent={RouterLink}
  />
  <main className="flex-1">…</main>
</div>`}
      >
        <Plain />
      </Demo>
    </Page>
  );
}
