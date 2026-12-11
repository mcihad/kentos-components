import { SiteMenu, type SiteMenuItem } from "@kentos/components/common/site-menu";
import { Button } from "@kentos/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuItemClass,
} from "@kentos/components/ui/navigation-menu";
import {
  BusIcon,
  CalendarCheckIcon,
  FileTextIcon,
  HomeIcon,
  LandmarkIcon,
  MegaphoneIcon,
  PhoneIcon,
  ReceiptTextIcon,
  WrenchIcon,
} from "lucide-react";
import { Demo, Page } from "../demo";

// The links stay on this page.
const here = "#/site-menu#";

const items: SiteMenuItem[] = [
  {
    label: "Hizmetler",
    groups: [
      {
        title: "Ödeme ve borç",
        links: [
          {
            label: "Emlak vergisi",
            href: `${here}emlak`,
            icon: HomeIcon,
            description: "Borç sorgulayın, taksitle ödeyin",
          },
          {
            label: "Su faturası",
            href: `${here}su`,
            icon: ReceiptTextIcon,
            description: "Fatura görün, sayaç bildirin",
          },
        ],
      },
      {
        title: "Başvuru",
        links: [
          {
            label: "Nikâh randevusu",
            href: `${here}nikah`,
            icon: CalendarCheckIcon,
            description: "Salon ve saat seçin",
          },
          {
            label: "Yol ve kaldırım bildirimi",
            href: `${here}yol`,
            icon: WrenchIcon,
            description: "Fotoğrafla bildirin, izleyin",
          },
        ],
      },
      {
        title: "Ulaşım",
        links: [
          {
            label: "Otobüs saatleri",
            href: `${here}otobus`,
            icon: BusIcon,
            description: "Hat, durak ve sefer",
          },
        ],
      },
    ],
  },
  {
    label: "Belediye",
    groups: [
      {
        links: [
          {
            label: "Meclis kararları",
            href: `${here}meclis`,
            icon: LandmarkIcon,
            description: "Gündem, tutanak ve kararlar",
          },
          {
            label: "Duyurular",
            href: `${here}duyuru`,
            icon: MegaphoneIcon,
            description: "İlanlar ve askıdaki planlar",
            current: true,
          },
          {
            label: "Faaliyet raporları",
            href: `${here}rapor`,
            icon: FileTextIcon,
            description: "Yıllık rapor ve mali tablolar",
          },
        ],
      },
    ],
  },
  { label: "Etkinlikler", href: `${here}etkinlik` },
  { label: "İletişim", href: `${here}iletisim` },
];

const code = `<SiteMenu
  items={[
    {
      label: "Hizmetler",
      groups: [
        {
          title: "Ödeme ve borç",
          links: [
            { label: "Emlak vergisi", href: "/odeme/emlak", icon: HomeIcon, description: "Borç sorgulayın" },
            …
          ],
        },
        …
      ],
    },
    { label: "İletişim", href: "/iletisim" },
  ]}
  footer={<Button className="w-full"><PhoneIcon /> 153 Çağrı Merkezi</Button>}
/>`;

const footer = (
  <Button variant="outline" className="w-full">
    <PhoneIcon /> 153 Çağrı Merkezi
  </Button>
);

function SiteBar({ mobile }: { mobile?: boolean }) {
  return (
    <div className="flex w-full items-center gap-3">
      <span className="flex min-w-0 items-center gap-2 font-semibold text-md text-strong">
        <LandmarkIcon aria-hidden className="size-5 shrink-0 text-brand-ink" />
        <span className="truncate">Örnek Belediyesi</span>
      </span>
      <SiteMenu items={items} footer={footer} mobile={mobile} className="justify-end" />
    </div>
  );
}

export function SiteMenuPage() {
  return (
    <Page
      title="Site menüsü"
      description="Vatandaşa açık bir sitenin üst menüsü. Girişle kullanılan uygulamalarda Kenar menüsünü kullanın."
    >
      <Demo
        title="Site menüsü"
        description="Masaüstünde başlığın altında geniş bir panel açılır; telefonda ve sığmadığı yerde Menü düğmesi soldan bir sayfa açar. Bulunulan sayfa current ile işaretlenir."
        code={code}
      >
        <SiteBar />
      </Demo>

      <Demo
        title="Telefon görünümü"
        description="Aynı menünün telefondaki hâli; mobile her ekranda bunu gösterir."
        code={"<SiteMenu items={items} footer={…} mobile />"}
      >
        <SiteBar mobile />
      </Demo>

      <Demo
        title="Kendi paneliniz"
        description="Bağlantı listesinden başka bir şey gerekirse NavigationMenu parçalarını kullanın; telefondaki karşılığını siz yazarsınız."
        code={`<NavigationMenu viewport={false} aria-label="Duyurular">
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuTrigger>Duyurular</NavigationMenuTrigger>
      <NavigationMenuContent className="w-72">…</NavigationMenuContent>
    </NavigationMenuItem>
    <NavigationMenuItem>
      <NavigationMenuLink href="/takvim" className={navigationMenuItemClass}>Takvim</NavigationMenuLink>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>`}
      >
        <NavigationMenu viewport={false} aria-label="Duyurular">
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Duyurular</NavigationMenuTrigger>
              <NavigationMenuContent className="w-72">
                <NavigationMenuLink href={`${here}kesinti`}>
                  <span className="font-medium">Su kesintisi</span>
                  <span className="text-muted-foreground text-xs">
                    Çamlık Mahallesi, 12 Aralık 09.00 ile 13.00 arası
                  </span>
                </NavigationMenuLink>
                <NavigationMenuLink href={`${here}ihale`}>
                  <span className="font-medium">Kafeterya kira ihalesi</span>
                  <span className="text-muted-foreground text-xs">Son teklif 20 Aralık</span>
                </NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <NavigationMenuLink href={`${here}takvim`} className={navigationMenuItemClass}>
                Takvim
              </NavigationMenuLink>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </Demo>
    </Page>
  );
}
