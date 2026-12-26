import {
  type LauncherGroup,
  type LauncherModule,
  ModuleGrid,
  ModuleGroup,
  ModuleLauncher,
  ModuleTile,
} from "@kentos/components/common/module-launcher";
import { Button } from "@kentos/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@kentos/components/ui/popover";
import {
  ActivityIcon,
  BanknoteIcon,
  CalculatorIcon,
  CalendarHeartIcon,
  ChartColumnIcon,
  ChartPieIcon,
  DatabaseIcon,
  FileCheck2Icon,
  Flower2Icon,
  GavelIcon,
  HandHeartIcon,
  HardHatIcon,
  HouseIcon,
  KeyRoundIcon,
  LandmarkIcon,
  LandPlotIcon,
  LayersIcon,
  LayoutGridIcon,
  MailIcon,
  MapPinnedIcon,
  MegaphoneIcon,
  MessagesSquareIcon,
  PackageIcon,
  RecycleIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  SignpostIcon,
  StoreIcon,
  UsersIcon,
  WrenchIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const groups: LauncherGroup[] = [
  { id: "gelir", label: "Gelir ve tahsilat", tone: 3 },
  { id: "imar", label: "İmar ve şehircilik", tone: 4 },
  { id: "hizmet", label: "Vatandaş hizmetleri", tone: 5 },
  { id: "kurum", label: "Kurumsal yönetim", tone: 1 },
  { id: "mali", label: "Mali işler", tone: 2 },
  { id: "sistem", label: "Sistem", tone: 7 },
];

const modules: LauncherModule[] = [
  {
    id: "emlak",
    name: "Emlak Vergisi",
    description: "Beyanname, tahakkuk ve mükellef borç sorgulama",
    icon: HouseIcon,
    group: "gelir",
    keywords: ["bina", "arsa", "arazi", "beyan", "mükellef"],
    count: 12,
    countLabel: "bekleyen beyanname",
  },
  {
    id: "ctv",
    name: "Çevre Temizlik Vergisi",
    description: "Konut ve iş yeri ÇTV tarhiyatı, su aboneliğiyle eşleştirme",
    icon: RecycleIcon,
    group: "gelir",
    keywords: ["ÇTV", "çöp"],
  },
  {
    id: "ilan",
    name: "İlan ve Reklam Vergisi",
    description: "Tabela, pano ve reklam alanı beyanları",
    icon: MegaphoneIcon,
    group: "gelir",
    keywords: ["tabela", "billboard"],
  },
  {
    id: "tahsilat",
    name: "Tahsilat",
    description: "Vezne, sanal POS ve banka tahsilatları; gün sonu mutabakatı",
    icon: BanknoteIcon,
    group: "gelir",
    keywords: ["vezne", "ödeme", "pos", "makbuz"],
    count: 3,
    countLabel: "eşleşmeyen ödeme",
  },
  {
    id: "icra",
    name: "İcra ve Takip",
    description: "Gecikmiş alacaklar, ödeme emirleri ve haciz işlemleri",
    icon: GavelIcon,
    group: "gelir",
    keywords: ["haciz", "6183", "gecikme"],
  },
  {
    id: "yapi",
    name: "Yapı Ruhsatı",
    description: "Ruhsat, iskân ve yapı denetimi başvuruları",
    icon: HardHatIcon,
    group: "imar",
    keywords: ["iskân", "inşaat", "yapı denetim"],
    count: 7,
    countLabel: "bekleyen başvuru",
  },
  {
    id: "imar-durumu",
    name: "İmar Durumu",
    description: "Ada, parsel sorgulama ve imar durum belgesi",
    icon: LandPlotIcon,
    group: "imar",
    keywords: ["parsel", "ada", "tapu"],
  },
  {
    id: "kent-rehberi",
    name: "Kent Rehberi",
    description: "Harita, katmanlar ve mekânsal analiz (CBS)",
    icon: MapPinnedIcon,
    group: "imar",
    keywords: ["CBS", "harita", "GIS"],
    external: true,
  },
  {
    id: "numarataj",
    name: "Numarataj",
    description: "Mahalle, sokak ve kapı numarası işlemleri",
    icon: SignpostIcon,
    group: "imar",
    keywords: ["adres", "UAVT"],
  },
  {
    id: "beyaz-masa",
    name: "Beyaz Masa",
    description: "Vatandaş talep, şikâyet ve önerileri",
    icon: MessagesSquareIcon,
    group: "hizmet",
    keywords: ["şikayet", "talep", "çağrı merkezi", "153"],
    count: 28,
    countLabel: "açık talep",
  },
  {
    id: "isyeri",
    name: "İşyeri Ruhsatı",
    description: "Açılış ve çalışma ruhsatı başvuruları, denetim randevuları",
    icon: StoreIcon,
    group: "hizmet",
    keywords: ["dükkan", "gsm", "sıhhi"],
    count: 4,
    countLabel: "bekleyen başvuru",
  },
  {
    id: "nikah",
    name: "Nikâh İşlemleri",
    description: "Başvuru, salon ve memur takvimi",
    icon: CalendarHeartIcon,
    group: "hizmet",
    keywords: ["evlendirme", "düğün"],
  },
  {
    id: "sosyal",
    name: "Sosyal Yardım",
    description: "Başvuru, hane araştırması ve yardım dağıtımı",
    icon: HandHeartIcon,
    group: "hizmet",
    keywords: ["yardım", "erzak", "kart"],
  },
  {
    id: "zabita",
    name: "Zabıta",
    description: "Denetim, tutanak ve idari para cezaları",
    icon: ShieldCheckIcon,
    group: "hizmet",
    keywords: ["ceza", "denetim", "tutanak"],
  },
  {
    id: "mezarlik",
    name: "Mezarlık Bilgi Sistemi",
    description: "Defin, parsel ve mezar yeri kayıtları",
    icon: Flower2Icon,
    group: "hizmet",
    keywords: ["defin", "cenaze"],
  },
  {
    id: "ebys",
    name: "Elektronik Belge",
    description: "Gelen giden evrak, onay akışları ve e-imza",
    icon: FileCheck2Icon,
    group: "kurum",
    keywords: ["EBYS", "evrak", "yazı", "imza"],
    count: 15,
    countLabel: "onay bekleyen evrak",
  },
  {
    id: "ik",
    name: "İnsan Kaynakları",
    description: "Personel, izin, puantaj ve bordro",
    icon: UsersIcon,
    group: "kurum",
    keywords: ["personel", "izin", "maaş", "bordro"],
  },
  {
    id: "meclis",
    name: "Meclis ve Encümen",
    description: "Gündem, karar ve tutanak yönetimi",
    icon: LandmarkIcon,
    group: "kurum",
    keywords: ["karar", "gündem"],
  },
  {
    id: "hukuk",
    name: "Hukuk İşleri",
    description: "Dava, icra dosyası ve sözleşme takibi",
    icon: ScaleIcon,
    group: "kurum",
    keywords: ["dava", "avukat"],
  },
  {
    id: "muhasebe",
    name: "Muhasebe",
    description: "Muhasebe fişleri, yevmiye ve mizan",
    icon: CalculatorIcon,
    group: "mali",
    keywords: ["fiş", "yevmiye", "mizan"],
  },
  {
    id: "butce",
    name: "Bütçe",
    description: "Bütçe hazırlığı, ödenek ve aktarmalar",
    icon: ChartPieIcon,
    group: "mali",
    keywords: ["ödenek"],
  },
  {
    id: "satinalma",
    name: "Satın Alma",
    description: "İhale, doğrudan temin ve sözleşmeler",
    icon: ShoppingCartIcon,
    group: "mali",
    keywords: ["ihale", "teklif", "4734"],
  },
  {
    id: "tasinir",
    name: "Taşınır Kayıt",
    description: "Demirbaş, ambar ve zimmet işlemleri",
    icon: PackageIcon,
    group: "mali",
    keywords: ["demirbaş", "zimmet", "ambar"],
    disabled: true,
    note: (
      <span className="inline-flex items-center gap-1 text-(--status-warning-fg)">
        <WrenchIcon aria-hidden className="size-3.5 shrink-0" />
        Bakımda, 14:00'te açılacak
      </span>
    ),
  },
  {
    id: "raporlar",
    name: "Raporlar",
    description: "Kurum geneli raporlar ve göstergeler",
    icon: ChartColumnIcon,
    group: "sistem",
    keywords: ["rapor", "gösterge", "dashboard"],
    badge: "Yeni",
  },
  {
    id: "yetkiler",
    name: "Kullanıcılar ve Yetkiler",
    description: "Hesaplar, roller ve erişim izinleri",
    icon: KeyRoundIcon,
    group: "sistem",
    keywords: ["rol", "şifre", "hesap"],
  },
  {
    id: "izci",
    name: "İzci",
    description: "Uygulama hataları ve performans izleme",
    icon: ActivityIcon,
    group: "sistem",
    keywords: ["hata", "log", "sentry"],
    external: true,
  },
];

const storageKey = "kentos-showcase-favorites";
const defaultFavorites = ["ebys", "emlak", "beyaz-masa", "yapi"];

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as string[]) : defaultFavorites;
  } catch {
    return defaultFavorites;
  }
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

const picture = (drawing: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${drawing}</svg>`)}`;

// Applications with a logo of their own; the last one cannot be loaded.
const withPicture: LauncherModule[] = [
  {
    id: "database",
    name: "Veritabanı",
    description: "Kayıtları tutar",
    icon: DatabaseIcon,
    picture: picture(
      `<path d="M6 12v24c0 4 8 7 18 7s18-3 18-7V12" fill="royalblue"/><ellipse cx="24" cy="12" rx="18" ry="7" fill="lightskyblue"/><path d="M6 24c0 4 8 7 18 7s18-3 18-7" fill="none" stroke="white" stroke-width="2.5"/>`,
    ),
    tone: 3,
    count: 1,
    countLabel: "bekleyen güncelleme",
  },
  {
    id: "search",
    name: "Arama motoru",
    description: "Belgelerin içinde arar",
    icon: SearchIcon,
    picture: picture(
      `<circle cx="20" cy="20" r="13" fill="none" stroke="black" stroke-width="7"/><path d="M30 30l13 13" stroke="black" stroke-width="8"/>`,
    ),
    tone: 4,
  },
  {
    id: "cache",
    name: "Önbellek",
    description: "Sık okunanı tutar",
    icon: LayersIcon,
    picture: picture(
      `<path d="M3 16 24 6l21 10-21 10Z" fill="crimson"/><path d="M3 25l21 10 21-10v7L24 42 3 32Z" fill="darkred"/>`,
    ),
    tone: 6,
    disabled: true,
    note: "Bakımda",
  },
  {
    id: "queue",
    name: "İleti kuyruğu",
    description: "Resmi yüklenemedi",
    icon: MailIcon,
    picture: "data:image/png;base64,",
    tone: 2,
  },
];

const open = (m: LauncherModule) => toast(`${m.name} açılıyor`);
const waiting = modules.filter((m) => m.count && !m.disabled);
const waitingTotal = waiting.reduce((sum, m) => sum + (m.count ?? 0), 0);

/** ModuleLauncher, ModuleGrid and ModuleTile. */
export function LauncherPage() {
  const [favorites, setFavorites] = useState(loadFavorites);
  const saveFavorites = (ids: string[]) => {
    setFavorites(ids);
    try {
      localStorage.setItem(storageKey, JSON.stringify(ids));
    } catch {
      // Private mode: favourites last until reload.
    }
  };
  const byId = new Map(modules.map((m) => [m.id, m]));
  const pick = (...ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);

  return (
    <Page
      title="Modül ekranı"
      description="Kullanıcının açabileceği uygulamalar: simge, ad ve kısa açıklamayla kartlar, gruplar, sık kullanılanlar ve Türkçe karakterden bağımsız arama."
    >
      <Demo
        title="Uygulamalar"
        description="“/” arama kutusuna gider; yazdıkça sonuçlar en iyi eşleşmeden sıralanır, Enter ilkini açar. Ok tuşları kartlar arasında satır ve bölüm atlayarak gezer, Escape aramaya döner. Kartın yıldızı sık kullanılanlara sabitler (bu örnekte tarayıcıda saklanır). Simgedeki sayı uygulamada bekleyen işi gösterir. Dar alanda ve telefonda kartlar satıra dönüşür."
        className="block bg-background"
        code={`<ModuleLauncher
  modules={modules}
  groups={[
    { id: "gelir", label: "Gelir ve tahsilat", tone: 3 },
    { id: "imar", label: "İmar ve şehircilik", tone: 4 },
    …
  ]}
  favorites={favorites}
  onFavoritesChange={setFavorites}
  renderLink={(m, props) => <Link to={m.href} {...props} />}
/>

// Bir modül
{
  id: "emlak",
  name: "Emlak Vergisi",
  description: "Beyanname, tahakkuk ve mükellef borç sorgulama",
  icon: HouseIcon,
  group: "gelir",
  keywords: ["bina", "arsa", "mükellef"],
  href: "/emlak",
  count: 12,
  countLabel: "bekleyen beyanname",
}`}
      >
        <div className="grid gap-7">
          <header className="grid gap-1">
            <h2 className="font-semibold text-2xl text-strong tracking-tight">{greeting()}, Ayşe</h2>
            <p className="text-md text-muted-foreground">
              {waiting.length} uygulamada toplam{" "}
              <span className="tabular font-medium text-foreground">{waitingTotal}</span> bekleyen işiniz var.
            </p>
          </header>
          <ModuleLauncher
            modules={modules}
            groups={groups}
            favorites={favorites}
            onFavoritesChange={saveFavorites}
            onOpen={open}
          />
        </div>
      </Demo>

      <Demo
        title="Üst çubuktan uygulama değiştirme"
        description="Aynı bileşen dar bir açılır pencerede: kartlar satır olur, variant=&quot;ghost&quot; çerçeveleri kaldırır, grup çipleri ve kısayol kapatılır, arama kutusu açılınca odaklanır."
        code={`<Popover>
  <PopoverTrigger asChild>
    <Button variant="ghost" size="icon" aria-label="Uygulamalar"><LayoutGridIcon /></Button>
  </PopoverTrigger>
  <PopoverContent align="end" className="w-[min(26rem,calc(100vw-2rem))] p-3">
    <ModuleLauncher modules={modules} groups={groups} showGroupFilter={false}
      shortcut={false} favoritesHint={false} variant="ghost" autoFocus className="gap-5" />
  </PopoverContent>
</Popover>`}
        className="block"
      >
        <div className="flex h-14 items-center gap-3 rounded-lg border bg-(--topbar-bg) px-4">
          <span className="grid size-8 place-items-center rounded-md bg-(--brand-bg) font-bold text-(--brand-fg) text-sm">
            K
          </span>
          <span className="font-semibold text-sm">Elektronik Belge</span>
          <span className="flex-1" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Uygulamalar">
                <LayoutGridIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="max-h-[min(34rem,calc(100dvh-8rem))] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto p-3"
            >
              <ModuleLauncher
                modules={modules}
                groups={groups}
                favorites={favorites}
                showGroupFilter={false}
                shortcut={false}
                favoritesHint={false}
                variant="ghost"
                autoFocus
                onOpen={open}
                className="gap-5"
              />
            </PopoverContent>
          </Popover>
        </div>
      </Demo>

      <Demo
        title="Tek tek kartlar"
        description="ModuleGrid ve ModuleTile başka düzenler kurar (son kullanılanlar, sabit bir liste). Bekleyen iş sayısı, “Yeni” etiketi, yeni sekmede açılan uygulama ve açılamayan (bakımda) uygulama. layout=&quot;row&quot; kartı her genişlikte satır yapar."
        className="grid w-full gap-6"
        code={`<ModuleGrid label="Son kullanılanlar">
  {recent.map((m) => <ModuleTile key={m.id} module={m} onOpen={open} />)}
</ModuleGrid>

<ModuleTile layout="row" module={m} />`}
      >
        <ModuleGrid label="Kart örnekleri">
          {pick("tahsilat", "raporlar", "kent-rehberi", "tasinir").map((m) => (
            <ModuleTile
              key={m.id}
              module={m}
              tone={groups.find((g) => g.id === m.group)?.tone}
              onOpen={open}
            />
          ))}
        </ModuleGrid>
        <ul className="grid max-w-md gap-2">
          {pick("beyaz-masa", "nikah", "izci").map((m) => (
            <ModuleTile
              key={m.id}
              module={m}
              layout="row"
              tone={groups.find((g) => g.id === m.group)?.tone}
              onOpen={open}
            />
          ))}
        </ul>
      </Demo>

      <Demo
        title="Başlıklı gruplar"
        description="ModuleGroup, kartların üstüne bir başlık ve neyin buraya girdiğini söyleyen bir cümle koyar. Kartlar sunucudan sayfa sayfa geldiğinde ModuleLauncher yerine bu kullanılır. Grup boşsa içine bir ipucu yazılır."
        className="grid w-full gap-7"
        code={`<ModuleGroup title="Kurumun uygulamaları" description="Çalışanların her gün açtığı uygulamalar.">
  <ModuleGrid label="Kurumun uygulamaları">…</ModuleGrid>
</ModuleGroup>`}
      >
        <ModuleGroup
          title="Kurumun uygulamaları"
          description="Çalışanların her gün açtığı uygulamalar."
          count={2}
        >
          <ModuleGrid label="Kurumun uygulamaları">
            {pick("tahsilat", "beyaz-masa").map((m) => (
              <ModuleTile key={m.id} module={m} onOpen={open} />
            ))}
          </ModuleGrid>
        </ModuleGroup>
        <ModuleGroup title="Veritabanı" description="Uygulamaların kayıtlarını tutan sunucular.">
          <p className="rounded-lg border border-dashed px-4 py-3 text-muted-foreground text-sm">
            Bu grupta henüz bir şey yok.
          </p>
        </ModuleGroup>
      </Demo>

      <Demo
        title="Uygulamanın kendi resmi"
        description="picture, uygulamanın kendi resmini (kare bir SVG ya da PNG) simgenin yerine kırpmadan koyar. Zemini renksizdir ve koyu görünümde de açık kalır, çünkü resimlerin çoğu beyaz sayfa için çizilir. Resim yüklenemezse simge görünür."
        className="block"
        code={`<ModuleTile
  module={{
    id: "database",
    name: "Veritabanı",
    description: "Kayıtları tutar",
    icon: DatabaseIcon,
    picture: "/resimler/veritabani.svg",
    href: "/veritabani",
  }}
/>`}
      >
        <ModuleGrid label="Kendi resmi olan uygulamalar">
          {withPicture.map((m) => (
            <ModuleTile key={m.id} module={m} onOpen={open} />
          ))}
        </ModuleGrid>
      </Demo>
    </Page>
  );
}
