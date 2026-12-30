import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { FilterBar, type FilterValues } from "@kentos/components/common/filter-bar";
import {
  AppShell,
  AppShellAction,
  AppShellActions,
  AppShellBanner,
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellBrand,
  AppShellBreadcrumb,
  AppShellFooter,
  AppShellHeader,
  AppShellMain,
  AppShellMenuButton,
  AppShellNav,
  AppShellNavItem,
  AppShellPageActions,
  AppShellSearch,
  AppShellSidebar,
} from "@kentos/components/layout/app-shell";
import { PageAction, PageActionMenu, PageActionSeparator, PageWrapper } from "@kentos/components/layout/page";
import { type PageTab, PageTabs, tabAfterClose } from "@kentos/components/layout/page-tabs";
import {
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarSearch,
  SidebarUser,
} from "@kentos/components/layout/sidebar";
import { foldText } from "@kentos/components/lib/search";
import { useIsNarrow } from "@kentos/components/lib/use-mobile";
import { Badge, BadgeAnchor } from "@kentos/components/ui/badge";
import {
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@kentos/components/ui/breadcrumb";
import { Button } from "@kentos/components/ui/button";
import { Card, CardContent } from "@kentos/components/ui/card";
import { Label } from "@kentos/components/ui/label";
import { Switch } from "@kentos/components/ui/switch";
import {
  ArchiveIcon,
  BellIcon,
  BoxesIcon,
  BugIcon,
  BuildingIcon,
  CompassIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  type LucideIcon,
  MessageSquarePlusIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  ScrollTextIcon,
  SettingsIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { type ComponentProps, type MouseEvent, useRef, useState } from "react";
import { toast } from "sonner";
import { Demo, Page, PartList } from "../demo";

const sections: { id: string; label: string; icon: LucideIcon; badge?: number }[] = [
  { id: "overview", label: "Genel bakış", icon: CompassIcon },
  { id: "issues", label: "Hatalar", icon: BugIcon, badge: 12 },
  { id: "dashboards", label: "Panolar", icon: LayoutDashboardIcon, badge: 4 },
  { id: "projects", label: "Projeler", icon: BoxesIcon },
  { id: "settings", label: "Ayarlar", icon: SettingsIcon },
];

function Logo() {
  return (
    <span className="grid size-7 place-items-center rounded-md bg-primary font-bold text-primary-foreground text-sm">
      K
    </span>
  );
}

function Content({ section }: { section: string }) {
  const s = sections.find((x) => x.id === section) ?? sections[0];
  return (
    <PageWrapper icon={s?.icon} title={s?.label ?? ""} description="Kabuğun içindeki sayfa: PageWrapper ile.">
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders.
          <div key={i} className="card h-24 p-4 text-muted-foreground text-sm">
            İçerik {i + 1}
          </div>
        ))}
      </div>
    </PageWrapper>
  );
}

function link(id: string, set: (id: string) => void) {
  return {
    href: `#/shell?bolum=${id}`,
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      set(id);
    },
  };
}

function Bell() {
  return (
    <BadgeAnchor count={3} label="3 okunmamış bildirim">
      <Button variant="ghost" size="icon" aria-label="Bildirimler" onClick={() => toast("Bildirimler")}>
        <BellIcon />
      </Button>
    </BadgeAnchor>
  );
}

/** An application in a card. Beside the showcase's own menu a tablet has no room for a second one: it shows the phone's layout. */
function ExampleShell(props: ComponentProps<typeof AppShell>) {
  const box = useRef<HTMLDivElement>(null);
  const narrow = useIsNarrow(box, 44);
  return (
    <div ref={box}>
      <AppShell mobile={narrow} sidebarShortcut={null} {...props} />
    </div>
  );
}

/** Sidebar, app bar with search, page and status line: an admin application. */
function SidebarExample({ parts }: { parts: Record<"sidebar" | "header" | "footer" | "banner", boolean> }) {
  const [section, setSection] = useState("issues");
  return (
    <ExampleShell height="540px">
      <AppShellSidebar label="Örnek menü" hidden={!parts.sidebar}>
        <SidebarHeader>
          <SidebarBrand
            logo={<span className="font-bold text-sm">K</span>}
            title="Bursa Belediyesi"
            subtitle="İzci"
          />
        </SidebarHeader>
        <SidebarSearch />
        <SidebarContent>
          <SidebarGroup>
            {sections.map((s) => (
              <SidebarItem
                key={s.id}
                icon={s.icon}
                label={s.label}
                badge={s.badge}
                active={section === s.id}
                onClick={() => setSection(s.id)}
              />
            ))}
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarUser name="Ayşe Yılmaz" description="ayse@kentos.dev" />
        </SidebarFooter>
      </AppShellSidebar>
      <AppShellBanner hidden={!parts.banner} tone="warning">
        Pazar 02:00–02:30 arasında bakım var; olaylar kuyrukta bekler.
      </AppShellBanner>
      <AppShellHeader hidden={!parts.header}>
        <AppShellMenuButton />
        <AppShellBrand logo={<Logo />} title="İzci" href="#/shell" />
        <AppShellSearch placeholder="Hata, proje ya da sayfa ara" onClick={() => toast("Komut paleti")} />
        <AppShellActions>
          <Bell />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <Content section={section} />
      </AppShellMain>
      <AppShellFooter hidden={!parts.footer}>
        <span>İzci 1.4.0</span>
        <span>Bağlı · son olay 2 sn önce</span>
      </AppShellFooter>
    </ExampleShell>
  );
}

/** No sidebar: navigation in the app bar, a drawer on phones. */
function TopNavExample() {
  const [section, setSection] = useState("overview");
  return (
    <ExampleShell height="480px">
      <AppShellHeader>
        <AppShellMenuButton />
        <AppShellBrand logo={<Logo />} title="Kent Rehberi" href="#/shell" />
        <AppShellNav drawerHeader={<AppShellBrand logo={<Logo />} title="Kent Rehberi" />}>
          {sections.slice(0, 4).map((s) => (
            <AppShellNavItem
              key={s.id}
              icon={s.icon}
              label={s.label}
              active={section === s.id}
              {...link(s.id, setSection)}
            />
          ))}
        </AppShellNav>
        <AppShellActions>
          <Bell />
          <Button variant="ghost" size="icon" aria-label="Hesabım">
            <UserIcon />
          </Button>
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <Content section={section} />
      </AppShellMain>
    </ExampleShell>
  );
}

/** A phone app: app bar and a bottom tab bar. */
function PhoneExample() {
  const [section, setSection] = useState("issues");
  return (
    <AppShell height="100%" mobile sidebarShortcut={null}>
      <AppShellHeader>
        <AppShellBrand logo={<Logo />} title="İzci" href="#/shell" />
        <AppShellActions>
          <Bell />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <Content section={section} />
      </AppShellMain>
      <AppShellBottomNav>
        {sections.slice(0, 4).map((s) => (
          <AppShellBottomNavItem
            key={s.id}
            icon={s.icon}
            label={s.label}
            badge={s.badge}
            badgeLabel={
              s.badge ? (s.id === "issues" ? `${s.badge} açık hata` : `${s.badge} pano`) : undefined
            }
            badgeTone={s.id === "issues" ? "danger" : "neutral"}
            active={section === s.id}
            {...link(s.id, setSection)}
          />
        ))}
      </AppShellBottomNav>
    </AppShell>
  );
}

/**
 * A page in bar mode: a slim title row with the meta beside the title, the
 * actions form a toolbar at the page's top right (the floating button on
 * phones).
 */
function BarPage({ section }: { section: string }) {
  const s = sections.find((x) => x.id === section) ?? sections[0];
  return (
    <PageWrapper
      icon={s?.icon}
      title={s?.label ?? ""}
      description="Başlık ve açıklama ekran okuyucular için kalır."
      meta={s?.badge ? <Badge variant="outline">{s.badge} açık</Badge> : null}
      actions={
        <>
          <PageAction icon={RefreshCwIcon} label="Yenile" hideLabel onClick={() => toast("Yenilendi")} />
          <PageActionMenu icon={DownloadIcon} label="Dışa aktar">
            <PageAction icon={FileTextIcon} label="CSV dosyası" onClick={() => toast("CSV hazırlanıyor")} />
            <PageAction
              icon={FileSpreadsheetIcon}
              label="Excel dosyası"
              onClick={() => toast("Excel hazırlanıyor")}
            />
          </PageActionMenu>
          <PageActionSeparator />
          <PageAction icon={Trash2Icon} label="Seçilenleri sil" variant="destructive" disabled />
          <PageAction icon={PlusIcon} label="Ekle" variant="default" onClick={() => toast("Ekleme açıldı")} />
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: placeholders.
          <div key={i} className="card h-24 p-4 text-muted-foreground text-sm">
            İçerik {i + 1}
          </div>
        ))}
      </div>
    </PageWrapper>
  );
}

type Issue = { id: string; title: string; project: string; count: number };

const issues: Issue[] = [
  { id: "1", title: "Ödeme sayfası zaman aşımı", project: "Su faturası", count: 128 },
  { id: "2", title: "Harita katmanı yüklenmiyor", project: "İmar durumu", count: 42 },
  { id: "3", title: "Randevu saati kayıyor", project: "Nikâh randevu", count: 17 },
  { id: "4", title: "Bildirim iki kez gidiyor", project: "Zabıta mobil", count: 9 },
  { id: "5", title: "Dosya yüklemesi yarıda kalıyor", project: "Ruhsat başvuru", count: 6 },
];

const issueColumns: DataColumn<Issue>[] = [
  { id: "title", header: "Hata", value: (i) => i.title, hideable: false, mobile: "title" },
  { id: "project", header: "Proje", value: (i) => i.project, mobile: "subtitle" },
  { id: "count", header: "Olay", value: (i) => i.count, align: "end", sortable: true },
];

/**
 * The page of a list: its search and its filters stand in the row above the table, which only shows the
 * rows. In tabs mode that row has no title (the tab names the page), in bar mode they stand beside it.
 */
function ListPage({ section }: { section: string }) {
  const s = sections.find((x) => x.id === section) ?? sections[0];
  const [search, setSearch] = useState("");
  const [values, setValues] = useState<FilterValues>({});
  const words = foldText(search.trim());
  const rows = issues.filter(
    (i) =>
      (!words || foldText(`${i.title} ${i.project}`).includes(words)) &&
      (!values.project || i.project === values.project),
  );
  return (
    <PageWrapper
      icon={s?.icon}
      title={s?.label ?? ""}
      description="Uygulamalardan gelen hatalar, en yenisi üstte."
      filters={
        <FilterBar
          joined
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Hata ya da proje ara"
          searchLabel="Hatalarda ara"
          facets={[
            {
              id: "project",
              label: "Proje",
              icon: BoxesIcon,
              options: issues.map((i) => ({ value: i.project, label: i.project })),
            },
          ]}
          values={values}
          onValuesChange={setValues}
        />
      }
      actions={
        <>
          <PageAction icon={RefreshCwIcon} label="Yenile" hideLabel onClick={() => toast("Yenilendi")} />
          <PageAction icon={PlusIcon} label="Ekle" variant="default" onClick={() => toast("Ekleme açıldı")} />
        </>
      }
    >
      <DataTable
        caption="Hatalar"
        columns={issueColumns}
        rows={rows}
        getRowId={(i) => i.id}
        onRowClick={(i) => toast(i.title)}
        count
        itemLabel="hata"
      />
    </PageWrapper>
  );
}

/** pageHeader="bar" with a sidebar: the breadcrumb in the app bar, a slim title row on the page. */
function BarExample({ list = false }: { list?: boolean }) {
  const [section, setSection] = useState("issues");
  const current = sections.find((x) => x.id === section);
  return (
    <ExampleShell height="440px" pageHeader="bar" pageDescription={list}>
      <AppShellSidebar label="Örnek menü">
        <SidebarHeader>
          <SidebarBrand
            logo={<span className="font-bold text-sm">K</span>}
            title="e-Belediye"
            subtitle="İzci"
          />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            {sections.map((s) => (
              <SidebarItem
                key={s.id}
                icon={s.icon}
                label={s.label}
                active={section === s.id}
                onClick={() => setSection(s.id)}
              />
            ))}
          </SidebarGroup>
        </SidebarContent>
      </AppShellSidebar>
      <AppShellHeader>
        <AppShellMenuButton />
        <AppShellBreadcrumb>
          {section === "overview" ? (
            <BreadcrumbItem>
              <BreadcrumbPage>e-Belediye</BreadcrumbPage>
            </BreadcrumbItem>
          ) : (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink {...link("overview", setSection)}>e-Belediye</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{current?.label}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </AppShellBreadcrumb>
        <AppShellActions>
          <Bell />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>{list ? <ListPage section={section} /> : <BarPage section={section} />}</AppShellMain>
    </ExampleShell>
  );
}

/** pageHeader="bar" on a phone: brand logo and page title, meta above the content, floating button. */
function BarPhoneExample() {
  const [section, setSection] = useState("issues");
  const current = sections.find((x) => x.id === section);
  return (
    <AppShell height="100%" mobile pageHeader="bar" sidebarShortcut={null}>
      <AppShellHeader>
        <AppShellBrand logo={<Logo />} title="İzci" {...link("overview", setSection)} />
        <AppShellBreadcrumb>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{current?.label}</BreadcrumbPage>
          </BreadcrumbItem>
        </AppShellBreadcrumb>
        <AppShellActions>
          <Bell />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <BarPage section={section} />
      </AppShellMain>
      <AppShellBottomNav>
        {sections.slice(0, 4).map((s) => (
          <AppShellBottomNavItem
            key={s.id}
            icon={s.icon}
            label={s.label}
            active={section === s.id}
            {...link(s.id, setSection)}
          />
        ))}
      </AppShellBottomNav>
    </AppShell>
  );
}

/** The open pages of the tab demos: the overview stays, a page opens a tab or selects its open one. */
function useOpenTabs() {
  const [open, setOpen] = useState(["overview", "issues", "dashboards"]);
  const [current, setCurrent] = useState("issues");
  const tabs: PageTab[] = open.flatMap((id) => {
    const s = sections.find((x) => x.id === id);
    const home = s?.id === "overview";
    return s ? [{ id: s.id, label: s.label, icon: s.icon, closable: !home, pinned: home }] : [];
  });
  const show = (id: string) => {
    setOpen((ids) => (ids.includes(id) ? ids : [...ids, id]));
    setCurrent(id);
  };
  const close = (id: string) => {
    setCurrent(tabAfterClose(tabs, id, current) ?? "overview");
    setOpen((ids) => ids.filter((x) => x !== id));
  };
  // "Diğerlerini kapat" and "Tümünü kapat" show the tab that they keep; "Sağdakileri kapat" stays on the current
  // tab unless it closes.
  const keep = (kept: string[], next: string, stay = false) => {
    setOpen(kept);
    if (!stay || !kept.includes(current)) setCurrent(next);
  };
  const closeOthers = (id: string) =>
    keep(
      open.filter((x) => x === id || x === "overview"),
      id,
    );
  const closeToRight = (id: string) =>
    keep(
      open.filter((x, i) => i <= open.indexOf(id) || x === "overview"),
      id,
      true,
    );
  const closeAll = () => keep(["overview"], "overview");
  return { tabs, current, show, close, closeOthers, closeToRight, closeAll };
}

/** pageHeader="tabs": the open pages in the app bar, the page's actions at its end, no title row. */
function TabsExample({ corner = false }: { corner?: boolean }) {
  const { tabs, current, show, close, closeOthers, closeToRight, closeAll } = useOpenTabs();
  return (
    <ExampleShell height="440px" pageHeader="tabs">
      <AppShellSidebar label="Örnek menü">
        <SidebarHeader>
          <SidebarBrand
            logo={<span className="font-bold text-sm">K</span>}
            title="e-Belediye"
            subtitle="İzci"
          />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            {sections.map((s) => (
              <SidebarItem
                key={s.id}
                icon={s.icon}
                label={s.label}
                active={current === s.id}
                onClick={() => show(s.id)}
              />
            ))}
          </SidebarGroup>
        </SidebarContent>
      </AppShellSidebar>
      <AppShellHeader>
        <AppShellMenuButton />
        <PageTabs
          label={corner ? "Açık sayfalar, işlemler köşede" : undefined}
          tabs={tabs}
          value={current}
          onValueChange={show}
          onClose={close}
          onCloseOthers={closeOthers}
          onCloseToRight={closeToRight}
          onCloseAll={closeAll}
        />
        {corner ? <AppShellPageActions /> : null}
      </AppShellHeader>
      <AppShellMain>
        <ListPage section={current} />
      </AppShellMain>
    </ExampleShell>
  );
}

const buildings = [
  { id: "gul", name: "Gül Apartmanı", address: "Çınaraltı Caddesi No: 12", facts: ["Yenişehir", "2183/14"] },
  {
    id: "carsi",
    name: "Selçuklu Kapalı Çarşısı ve Zanaatkârlar Hanı Yönetim Binası",
    address: "Şehit Piyade Uzman Çavuş Mehmet Yılmazoğlu Bulvarı No: 128/A",
    facts: ["Kaleardı", "417/3"],
  },
];

/** The page of a record in tabs mode: its tab cuts the name off, the slim row says it whole beside the actions. */
function SubjectExample() {
  const [current, setCurrent] = useState("gul");
  const building = buildings.find((x) => x.id === current) ?? buildings[0];
  if (!building) return null;
  const { name, address, facts } = building;
  return (
    <ExampleShell height="300px" pageHeader="tabs">
      <AppShellHeader>
        <PageTabs
          label="Açık binalar"
          tabs={buildings.map((x) => ({ id: x.id, label: `Bina: ${x.name}`, icon: BuildingIcon }))}
          value={current}
          onValueChange={setCurrent}
        />
        <AppShellActions>
          <AppShellAction
            icon={MessageSquarePlusIcon}
            label="Geri bildirim"
            onClick={() => toast("Geri bildirim penceresi")}
          />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <PageWrapper
          icon={BuildingIcon}
          title={`Bina: ${name}`}
          description="Binanın bilgileri."
          subject={{ name, detail: `Bina · ${address}` }}
          actions={
            <>
              <PageAction
                icon={ScrollTextIcon}
                label="Denetim kayıtları"
                onClick={() => toast("Denetim kayıtları")}
              />
              <PageAction icon={ArchiveIcon} label="Kaydı kapat" onClick={() => toast("Kapatma penceresi")} />
              <PageAction
                icon={PencilIcon}
                label="Düzenle"
                variant="default"
                onClick={() => toast("Düzenleme penceresi")}
              />
            </>
          }
        >
          <Card>
            <CardContent>
              <DescriptionList layout="record" columns={4}>
                <DescriptionItem label="Mahalle">{facts[0]}</DescriptionItem>
                <DescriptionItem label="Ada ve parsel">{facts[1]}</DescriptionItem>
                <DescriptionItem label="Kat sayısı">5</DescriptionItem>
                <DescriptionItem label="Yapı tipi">Betonarme</DescriptionItem>
              </DescriptionList>
            </CardContent>
          </Card>
        </PageWrapper>
      </AppShellMain>
    </ExampleShell>
  );
}

/** pageHeader="tabs" on a phone: one button names the page and opens the sheet of open pages. */
function TabsPhoneExample() {
  const { tabs, current, show, close, closeOthers, closeAll } = useOpenTabs();
  return (
    <AppShell height="100%" mobile pageHeader="tabs" sidebarShortcut={null}>
      <AppShellHeader>
        <PageTabs
          tabs={tabs}
          value={current}
          onValueChange={show}
          onClose={close}
          onCloseOthers={closeOthers}
          onCloseAll={closeAll}
        />
        <AppShellActions>
          <Bell />
        </AppShellActions>
      </AppShellHeader>
      <AppShellMain>
        <BarPage section={current} />
      </AppShellMain>
    </AppShell>
  );
}

const parts: [string, string][] = [
  [
    "AppShell",
    'Kök: sidebar durumunu tutar, bölgeleri adlı ızgara alanlarına yerleştirir. Varsayılan olarak pencereyi doldurur; height ile kendi içinde kayan bir kutu olur. pageHeader="bar" ile sayfalar büyük başlık çizmez: app bar konumu gösterir, işlemler sayfanın sağ üstünde araç çubuğudur.',
  ],
  ["AppShellSidebar", "Sol menü (telefonda çekmece). İçine kenar çubuğu parçaları gelir."],
  ["AppShellBanner", "App bar'ın üstünde duyuru şeridi; tone: info, warning, danger, brand."],
  [
    "AppShellHeader",
    "Yapışkan app bar. AppShellMenuButton, AppShellBrand, AppShellNav, AppShellSearch, AppShellActions, AppShellSpacer ile dolar.",
  ],
  [
    "AppShellMenuButton",
    "Sidebar varsa onu açar ya da daraltır; yoksa telefonda yatay menünün çekmecesini açar; ikisi de yoksa görünmez.",
  ],
  [
    "AppShellBrand",
    "Logo ve ad. Sidebar varsa masaüstünde gizlenir (marka sidebar'dadır); ardından AppShellBreadcrumb geliyorsa telefonda yalnızca logo kalır.",
  ],
  [
    "AppShellBreadcrumb",
    "App bar'da konum: ui/breadcrumb parçaları, geçerli sayfa en sonda. Telefonda yalnızca geçerli sayfa, ekranın başlığı olarak görünür.",
  ],
  [
    "AppShellNav / AppShellNavItem",
    "Sidebar'sız uygulamalar için app bar'da yatay menü; telefonda çekmeceye taşınır.",
  ],
  ["AppShellSearch", "Masaüstünde geniş arama kutusu görünümlü düğme, telefonda simge; komut paletini açar."],
  [
    "AppShellPageActions",
    'pageHeader="tabs" ile geçerli sayfanın işlemleri masaüstünde sekmelerin sağ ucunda, sayfanın renginde ve sayfaya kavisle bağlanan bir köşede durur. Sayfanın işlemi yoksa görünmez; telefonda işlemler yüzen düğmededir.',
  ],
  [
    "AppShellActions",
    "App bar'ın sonundaki düğmeler (bildirimler, görünüm, hesap). AppShellAction bunlardan biridir: yalnızca simge, adı ipucunda; çubuğun ya da sekmelerin çerçevesinin rengindedir.",
  ],
  [
    "PageTabs",
    "Açık sayfalar app bar'da sekme olarak: masaüstünde şerit, telefonda sayfanın adını gösteren bir düğme ve alttan açılan liste.",
  ],
  [
    "AppShellMain",
    "İçerik sütunu; contained ile --content-max-wide genişliğinde kalır. Başında “İçeriğe geç” bağlantısının hedefidir.",
  ],
  ["AppShellFooter", "İçeriğin altında sessiz durum satırı (sürüm, bağlantı, yasal bağlantılar)."],
  [
    "AppShellBottomNav / Item",
    "Telefonda alt sekme çubuğu (en çok beş hedef, rozetli). Varken sayfa alt çubukları ve yüzen düğmeler üstüne kayar.",
  ],
];

/** The application shell and its regions. */
export function ShellPage() {
  const [shown, setShown] = useState({ sidebar: true, header: true, footer: true, banner: false });
  const toggle = (key: keyof typeof shown) => setShown((s) => ({ ...s, [key]: !s[key] }));
  return (
    <Page
      title="Uygulama kabuğu"
      description="Her KentOS uygulamasının iskeleti. Sidebar, app bar, yatay menü, duyuru şeridi, durum satırı ve telefon alt sekme çubuğu ayrı bileşenlerdir: eklenen görünür, hidden ile gizlenir; parçalar birbirini tanır ve yerleşim kendiliğinden uyar. Bu vitrin de aynı kabukla kuruludur."
    >
      <Demo
        title="Bölgeleri açıp kapatın"
        description="Sidebar, app bar, duyuru şeridi ve durum satırı ayrı ayrı gizlenebilir; kalanlar yerleşimi doldurur. Sidebar kapanınca app bar'daki marka görünür, menü düğmesi kaybolur."
        className="block p-0 md:p-0"
        code={`<AppShell sidebarStorageKey="izci-sidebar">
  <AppShellSidebar label="Menü">…</AppShellSidebar>
  <AppShellBanner tone="warning">Bakım duyurusu</AppShellBanner>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBrand logo={<Logo />} title="İzci" />
    <AppShellSearch placeholder="Hata, proje ya da sayfa ara" onClick={openPalette} />
    <AppShellActions><NotificationsMenu /><UserMenu /></AppShellActions>
  </AppShellHeader>
  <AppShellMain><Outlet /></AppShellMain>
  <AppShellFooter>İzci 1.4.0</AppShellFooter>
</AppShell>`}
      >
        <div className="flex flex-wrap gap-x-6 gap-y-3 border-b px-4 py-3">
          {(
            [
              ["sidebar", "Sidebar"],
              ["header", "App bar"],
              ["banner", "Duyuru şeridi"],
              ["footer", "Durum satırı"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center gap-2">
              <Switch id={`shell-${key}`} checked={shown[key]} onCheckedChange={() => toggle(key)} />
              <Label htmlFor={`shell-${key}`}>{label}</Label>
            </div>
          ))}
        </div>
        <div className="isolate">
          <SidebarExample parts={shown} />
        </div>
      </Demo>

      <Demo
        title="Üst menülü"
        description="Sidebar'ı olmayan uygulamalar menüyü app bar'a koyar; etkin bölümün altını çizer. Telefonda menü düğmesi çıkar ve aynı bağlantılar soldan açılan çekmecede listelenir."
        className="block p-0 md:p-0"
        code={`<AppShell>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBrand logo={<Logo />} title="Kent Rehberi" />
    <AppShellNav drawerHeader={<AppShellBrand logo={<Logo />} title="Kent Rehberi" />}>
      <AppShellNavItem icon={CompassIcon} label="Genel bakış" asChild><Link to="/" /></AppShellNavItem>
      …
    </AppShellNav>
    <AppShellActions>…</AppShellActions>
  </AppShellHeader>
  <AppShellMain>…</AppShellMain>
</AppShell>`}
      >
        <div className="isolate">
          <TopNavExample />
        </div>
      </Demo>

      <Demo
        title="Sayfa üst çubukta"
        description={`pageHeader="bar" ile sayfalar büyük başlık çizmez: app bar konumu gösterir (AppShellBreadcrumb), sayfa ince bir satırla açılır. Solda simge ve başlık ince bir çizginin üstünde durur, altlarındaki lacivert vurgu seçili sekme gibi çizgiye oturur; meta başlığın yanındadır. Sağda işlemler araç çubuğudur, ana işlem yanında dolgulu düğmedir. Açıklama ekran okuyucular için kalır; bir sayfa showHeader ile büyük başlığı yine gösterebilir.`}
        className="block p-0 md:p-0"
        code={`<AppShell pageHeader="bar">
  <AppShellSidebar>…</AppShellSidebar>
  <AppShellHeader>
    <AppShellMenuButton />
    <AppShellBreadcrumb>
      <BreadcrumbItem>
        <BreadcrumbLink asChild><Link to="/">e-Belediye</Link></BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem><BreadcrumbPage>Hatalar</BreadcrumbPage></BreadcrumbItem>
    </AppShellBreadcrumb>
    <AppShellActions><NotificationsMenu /></AppShellActions>
  </AppShellHeader>
  <AppShellMain>
    <PageWrapper
      title="Hatalar"
      meta={<Badge variant="outline">12 açık</Badge>}
      actions={
        <>
          <PageAction icon={RefreshCwIcon} label="Yenile" hideLabel onClick={refetch} />
          <PageActionMenu icon={DownloadIcon} label="Dışa aktar">…</PageActionMenu>
          <PageActionSeparator />
          <PageAction icon={Trash2Icon} label="Seçilenleri sil" variant="destructive" disabled={!selection} />
          <PageAction icon={PlusIcon} label="Ekle" variant="default" onClick={create} />
        </>
      }
    >
      …
    </PageWrapper>
  </AppShellMain>
</AppShell>`}
      >
        <div className="isolate">
          <BarExample />
        </div>
      </Demo>

      <Demo
        title="Sayfa üst çubukta: filtreler başlık satırında"
        description="Listenin araması ve filtreleri filters ile başlık satırının sağına, işlemlerin yanına gelir; tablo yalnızca satırları gösterir. Yer azalınca önce arama daralır; yine sığmazsa filtreler üste geçer, başlık ve işlemler çizginin üstünde kalır. Üstte de yer yetmezse filtreler kendi içinde kayar. Telefonda arama ve filtreler sayfanın başında, bütün genişliktedir. pageDescription ile sayfanın açıklaması çizginin altında bir satır olarak görünür."
        className="block p-0 md:p-0"
        code={`<AppShell pageHeader="bar" pageDescription>
  …
  <AppShellMain>
    <PageWrapper
      title="Hatalar"
      description="Uygulamalardan gelen hatalar, en yenisi üstte."
      filters={
        <FilterBar
          joined
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Hata ya da proje ara"
          searchLabel="Hatalarda ara"
          facets={[{ id: "project", label: "Proje", icon: BoxesIcon, options: projects }]}
          values={values}
          onValuesChange={setValues}
        />
      }
      actions={
        <>
          <PageAction icon={RefreshCwIcon} label="Yenile" hideLabel onClick={refetch} />
          <PageAction icon={PlusIcon} label="Ekle" variant="default" onClick={create} />
        </>
      }
    >
      <DataTable … />
    </PageWrapper>
  </AppShellMain>
</AppShell>`}
      >
        <div className="isolate">
          <BarExample list />
        </div>
      </Demo>

      <Demo
        title="Sekmeli sayfalar"
        description={`pageHeader="tabs" ile app bar açık sayfaları sekme olarak tutar; sayfa başlığı yoktur, sekme sayfanın adıdır. Menüden açılan sayfa yeni sekmede açılır, açıksa sekmesi seçilir. Masaüstünde sekmeler menünün renginde, sayfayı çerçeveleyen şeritte durur; seçili sekme sayfanın rengini alır ve kavislerle sayfaya akar, böylece sekme ile sayfası tek parça görünür. Sayfanın meta bilgisi, filtreleri ve işlemleri sayfanın üstünde tek bir araç satırıdır: arama ve filtreler solda, işlemler sağda; tablo yalnızca satırları gösterir. İsteyen uygulama işlemleri AppShellPageActions ile sekmelerin sağ ucuna, sayfanın renginde bir köşeye alabilir. Sekmeler sığmazsa şerit kayar, taşan uç solar ve seçili sekme görünür kalır. Ok tuşları sekmeler arasında gezer, Delete ve orta tık sekmeyi kapatır. Sağ tık, menü tuşu ya da uzun basış sekmenin menüsünü açar: sekmeyi, diğerlerini, sağdakileri ya da tümünü kapatır. Menü düğmesi sekmelerin bandında durur, simgesi sekmelerin simgeleriyle aynı hizadadır.`}
        className="block p-0 md:p-0"
        code={`<AppShell pageHeader="tabs">
  <AppShellSidebar>…</AppShellSidebar>
  <AppShellHeader>
    <AppShellMenuButton />
    <PageTabs
      tabs={tabs}
      value={current}
      onValueChange={(id) => navigate({ to: id })}
      onClose={close}
      onCloseOthers={closeOthers}
      onCloseToRight={closeToRight}
      onCloseAll={closeAll}
    />
  </AppShellHeader>
  <AppShellMain>
    <Outlet />
  </AppShellMain>
</AppShell>`}
      >
        <div className="isolate">
          <TabsExample />
        </div>
      </Demo>

      <Demo
        title="Sekmeli sayfalar: işlemler sekmelerin ucunda"
        description="AppShellPageActions, app bar'ın sonuna konunca masaüstünde sayfanın işlemleri araç satırından çıkar ve sekmelerin sağ ucunda, sayfanın renginde, sayfaya kavisle akan bir köşede durur. Sayfanın işlemi yokken köşe de yoktur. Telefonda işlemler yine yüzen düğmededir."
        className="block p-0 md:p-0"
        code={`<AppShellHeader>
  <AppShellMenuButton />
  <PageTabs
    tabs={tabs}
    value={current}
    onValueChange={open}
    onClose={close}
    onCloseOthers={closeOthers}
    onCloseToRight={closeToRight}
    onCloseAll={closeAll}
  />
  <AppShellPageActions />
</AppShellHeader>`}
      >
        <div className="isolate">
          <TabsExample corner />
        </div>
      </Demo>

      <Demo
        title="Sekmeli sayfalar: kaydın adı üst satırda"
        description="Bir kaydın sayfasında sekme uzun adı keser. subject adı ve altında daha sönük bir açıklamayı işlemlerin satırının başında tam gösterir. Burası hiçbir zaman iki satırı geçmez: sığmayan ad ya da açıklama “…” ile biter ve fare üzerindeyken tam okunur, işlemler de alt satıra kaymaz. Yer azaldıkça önce ikincil işlemlerin adları gizlenir, simgeleri kalır; simgelere de yer kalmayınca hepsi tek bir menüde toplanır, asıl işlem hiçbir zaman kesilmez. Telefonda app bar kaydın adını zaten söylediği için bu bölüm yoktur."
        className="block p-0 md:p-0"
        code={`<PageWrapper
  icon={BuildingIcon}
  title="Bina: Gül Apartmanı"
  subject={{ name: "Gül Apartmanı", detail: "Bina · Çınaraltı Caddesi No: 12" }}
  actions={
    <>
      <PageAction icon={ScrollTextIcon} label="Denetim kayıtları" onClick={openAudit} />
      <PageAction icon={PencilIcon} label="Düzenle" variant="default" onClick={edit} />
    </>
  }
>
  …
</PageWrapper>`}
      >
        <div className="isolate">
          <SubjectExample />
        </div>
      </Demo>

      <Demo
        title="Telefon: sekmeli sayfalar"
        description="Telefonda app bar'da geçerli sayfanın adı ve açık sayfaların sayısı görünür. Dokununca alttan açılan listeden sayfa değiştirilir, kapatılır, diğerleri ya da tümü kapatılır."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<AppShellHeader>
  <PageTabs
    tabs={tabs}
    value={current}
    onValueChange={open}
    onClose={close}
    onCloseOthers={closeOthers}
    onCloseAll={closeAll}
  />
  <AppShellActions>…</AppShellActions>
</AppShellHeader>`}
      >
        <div className="isolate h-[min(620px,calc(100svh-11rem))] w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
          <TabsPhoneExample />
        </div>
      </Demo>

      <Demo
        title="Telefon: sayfa üst çubukta"
        description="Telefonda app bar yalnızca geçerli sayfanın adını gösterir; marka logoya iner. Meta içeriğin başındadır, işlemler yüzen düğmenin açtığı menüdedir."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<AppShellHeader>
  <AppShellBrand logo={<Logo />} title="İzci" asChild><Link to="/" /></AppShellBrand>
  <AppShellBreadcrumb>
    <BreadcrumbSeparator />
    <BreadcrumbItem><BreadcrumbPage>Hatalar</BreadcrumbPage></BreadcrumbItem>
  </AppShellBreadcrumb>
  <AppShellActions>…</AppShellActions>
</AppShellHeader>`}
      >
        <div className="isolate h-[min(620px,calc(100svh-11rem))] w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
          <BarPhoneExample />
        </div>
      </Demo>

      <Demo
        title="Telefon: alt sekme çubuğu"
        description="Telefonda ana hedefler başparmağın ulaştığı alt çubukta durur; etkin olanın simgesi hapla vurgulanır, rozet sayıyı gösterir. Masaüstünde çubuk gizlenir (always ile her ekranda kalır)."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<AppShell>
  <AppShellHeader>…</AppShellHeader>
  <AppShellMain>…</AppShellMain>
  <AppShellBottomNav>
    <AppShellBottomNavItem icon={BugIcon} label="Hatalar" badge={12} badgeLabel="12 açık hata" asChild><Link to="/issues" /></AppShellBottomNavItem>
    …
  </AppShellBottomNav>
</AppShell>`}
      >
        <div className="isolate h-[min(680px,calc(100svh-11rem))] w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-(--border-strong) bg-background shadow-(--shadow-lg)">
          <PhoneExample />
        </div>
      </Demo>

      <PartList parts={parts}>
        İçe aktarma: <code>@kentos/components/layout/app-shell</code>. Kabuk, kenar çubuğunun durumunu
        (useSidebar) ve useAppShell ile hangi bölgelerin açık olduğunu paylaşır.
      </PartList>
    </Page>
  );
}
