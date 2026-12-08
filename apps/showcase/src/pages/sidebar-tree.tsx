import {
  Sidebar,
  SidebarBrand,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarItem,
  SidebarProvider,
  SidebarSearch,
  SidebarTree,
  SidebarTreeBranch,
  SidebarTrigger,
  SidebarUser,
} from "@kentos/components/layout/sidebar";
import {
  Building2Icon,
  CompassIcon,
  LandmarkIcon,
  MegaphoneIcon,
  SettingsIcon,
  WalletIcon,
} from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

const titles: Record<string, string> = {
  overview: "Genel bakış",
  permit: "Yapı ruhsatı",
  occupancy: "Yapı kullanma izni",
  demolition: "Yıkım ruhsatı",
  plan: "İmar planı",
  amendments: "Plan değişiklikleri",
  numbering: "Numarataj",
  properties: "Taşınmazlar",
  accrual: "Tahakkuk",
  appeals: "İtirazlar",
  tenders: "İhaleler",
  cashier: "Vezne",
  bank: "Banka",
  debts: "Borç takibi",
  budget: "Bütçe",
  announcements: "Duyurular",
  members: "Üyeler",
  roles: "Roller",
};

function Logo() {
  return <span className="font-bold text-(--sidebar-item-active-fg) text-sm">K</span>;
}

/** The example application frame used by the demos. */
function ExampleApp({ mobile, defaultCollapsed }: { mobile?: boolean; defaultCollapsed?: boolean }) {
  const [page, setPage] = useState("permit");
  const item = (id: string) => ({
    label: titles[id] ?? id,
    active: page === id,
    onClick: () => setPage(id),
  });
  return (
    <SidebarProvider
      mobile={mobile}
      defaultCollapsed={defaultCollapsed}
      toggleShortcut={null}
      className="isolate h-[640px] min-h-0 overflow-hidden"
    >
      <Sidebar label="Ağaç menü örneği" className="h-full">
        <SidebarHeader>
          <SidebarBrand logo={<Logo />} title="Bursa Belediyesi" subtitle="Yönetici" chevron={false} />
        </SidebarHeader>
        <SidebarSearch />
        <SidebarContent>
          <SidebarGroup label="Modüller">
            <SidebarTree aria-label="Modüller">
              <SidebarItem icon={CompassIcon} {...item("overview")} />
              <SidebarTreeBranch icon={Building2Icon} label="İmar ve şehircilik">
                <SidebarTreeBranch label="Ruhsatlar">
                  <SidebarItem badge={12} {...item("permit")} />
                  <SidebarItem keywords={["iskân"]} {...item("occupancy")} />
                  <SidebarItem {...item("demolition")} />
                </SidebarTreeBranch>
                <SidebarTreeBranch label="Planlama">
                  <SidebarItem {...item("plan")} />
                  <SidebarItem {...item("amendments")} />
                </SidebarTreeBranch>
                <SidebarItem {...item("numbering")} />
              </SidebarTreeBranch>
              <SidebarTreeBranch icon={LandmarkIcon} label="Emlak ve istimlak" badge={3} badgeTone="danger">
                <SidebarItem {...item("properties")} />
                <SidebarTreeBranch label="Ecrimisil" badge={3} badgeTone="danger">
                  <SidebarItem {...item("accrual")} />
                  <SidebarItem badge={3} badgeTone="danger" {...item("appeals")} />
                </SidebarTreeBranch>
                <SidebarItem keywords={["ihale"]} {...item("tenders")} />
              </SidebarTreeBranch>
              <SidebarTreeBranch icon={WalletIcon} label="Mali hizmetler">
                <SidebarTreeBranch label="Gelirler">
                  <SidebarTreeBranch label="Tahsilat">
                    <SidebarItem {...item("cashier")} />
                    <SidebarItem {...item("bank")} />
                  </SidebarTreeBranch>
                  <SidebarItem {...item("debts")} />
                </SidebarTreeBranch>
                <SidebarItem {...item("budget")} />
              </SidebarTreeBranch>
              <SidebarItem icon={MegaphoneIcon} {...item("announcements")} />
              <SidebarTreeBranch icon={SettingsIcon} label="Ayarlar">
                <SidebarItem keywords={["davet"]} {...item("members")} />
                <SidebarItem keywords={["yetki"]} {...item("roles")} />
              </SidebarTreeBranch>
            </SidebarTree>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarUser name="Ayşe Yılmaz" description="ayse@kentos.dev" />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-h-0 bg-background">
        <header className="flex h-(--topbar-h) shrink-0 items-center gap-2 border-(--topbar-border) border-b bg-(--topbar-bg) px-2">
          <SidebarTrigger />
          <span className="truncate font-medium text-sm">{titles[page]}</span>
        </header>
        <div className="grid flex-1 content-start gap-3 overflow-y-auto p-5">
          <div className="card grid gap-1 p-4">
            <p className="font-semibold">{titles[page]}</p>
            <p className="text-muted-foreground text-sm">
              Menüden başka bir sayfa seçin; ona giden dallar vurgu renginde yanar. Arama kutusuna “tahsil”,
              “iskan” veya “yetki” yazın.
            </p>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

const fullCode = `<SidebarContent>
  <SidebarGroup label="Modüller">
    <SidebarTree aria-label="Modüller">
      <SidebarItem icon={CompassIcon} label="Genel bakış" asChild>
        <Link to="/" />
      </SidebarItem>
      <SidebarTreeBranch icon={Building2Icon} label="İmar ve şehircilik">
        <SidebarTreeBranch label="Ruhsatlar">
          <SidebarItem label="Yapı ruhsatı" badge={12} asChild>
            <Link to="/permits/building" />
          </SidebarItem>
          <SidebarItem label="Yapı kullanma izni" keywords={["iskân"]} asChild>
            <Link to="/permits/occupancy" />
          </SidebarItem>
          {/* … */}
        </SidebarTreeBranch>
        <SidebarItem label="Numarataj" asChild>
          <Link to="/numbering" />
        </SidebarItem>
      </SidebarTreeBranch>
      {/* … diğer dallar */}
    </SidebarTree>
  </SidebarGroup>
</SidebarContent>`;

const parts: [string, string][] = [
  [
    "SidebarTree",
    "Ağacın kökü. SidebarGroup içine konur; → ve ← tuşları dalı açar, kapatır ve düzeyler arasında gezer.",
  ],
  [
    "SidebarTreeBranch",
    'Açılıp kapanan dal; istediğiniz derinlikte iç içe kullanılır. Güncel sayfaya giden dallar kendiliğinden açılır. En üst düzeyde simge verin. Kapalı dalda yalnızca dalın rozeti görünür; dikkat isteyen sayıyı (badgeTone="danger") dala da verin.',
  ],
  [
    "SidebarItem",
    'Yaprak. Ağacın içinde bağlantı çizgisine kendiliğinden bağlanır; asChild ve aria-current="page" aynen geçerlidir. badgeTone="danger" rozeti kırmızıya boyar (açık uyarılar, başarısız işler); her sayı için değil.',
  ],
];

/** The tree variant of the application sidebar. */
export function SidebarTreePage() {
  return (
    <Page
      title="Ağaç menü"
      description="Çok katmanlı sayfalar için kenar çubuğunun ağaç yapılı hâli: dallar yuvarlak köşeli çizgilerle alt alta bağlanır, bulunduğunuz sayfaya giden yol vurgu renginde yanar."
    >
      <Demo
        title="Tam ağaç"
        description="Dört düzeye kadar iç içe dallar, rozetler ve arama. Kapalı bir dal güncel sayfayı saklıyorsa yanında nokta belirir. Telefonda aynı menü çekmecede açılır."
        className="block p-0 md:p-0"
        code={fullCode}
      >
        <ExampleApp />
      </Demo>
      <Demo
        title="Daraltılmış ray"
        description="Yalnızca üst dalların simgeleri kalır; güncel sayfayı içeren dal vurgulanır. Bir dala basınca alt düzeyler iç içe menüler olarak sağa açılır."
        className="block p-0 md:p-0"
        code={`<SidebarProvider defaultCollapsed>…</SidebarProvider>`}
      >
        <ExampleApp defaultCollapsed />
      </Demo>
      <Demo
        title="Telefon görünümü"
        description="md kırılma noktasının altında ağaç, üst çubuktaki düğmeyle açılan çekmecededir; satırlar dokunmaya uygun yükseklikte kalır. Bu örnek, geniş ekranda da çekmeceyi göstermek için mobile ile zorlanmıştır."
        className="block p-0 md:p-0"
        code={`<SidebarProvider mobile>…</SidebarProvider>`}
      >
        <ExampleApp mobile />
      </Demo>
      <section className="grid gap-3">
        <h2 className="font-semibold text-lg">Parçalar</h2>
        <div className="card divide-y">
          {parts.map(([name, text]) => (
            <div key={name} className="grid gap-1 px-4 py-3 sm:grid-cols-[14rem_1fr] sm:gap-4">
              <code className="font-medium text-sm">{name}</code>
              <p className="text-muted-foreground text-sm">{text}</p>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-sm [overflow-wrap:anywhere]">
          İçe aktarma: <code>@kentos/components/layout/sidebar</code>. Sağlayıcı, arama, alt bölüm ve çekmece{" "}
          <a href="#sidebar" className="text-brand-ink underline underline-offset-4">
            kenar çubuğu
          </a>{" "}
          ile ortaktır. Çizgi rengi <code>--sidebar-tree-line</code> tokenından gelir.
        </p>
      </section>
    </Page>
  );
}
