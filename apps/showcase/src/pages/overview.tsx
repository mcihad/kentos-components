import { StatStrip } from "@kentos/components/common/stat-strip";
import { Badge } from "@kentos/components/ui/badge";
import { Page } from "../demo";

const sections = [
  {
    href: "#/tokens",
    title: "Renkler ve tokenlar",
    text: "Palet, anlamsal yüzey ve metin renkleri, durum renkleri, yazı ölçeği, köşe ve gölgeler.",
  },
  {
    href: "#/theming",
    title: "Görünüm ve temalar",
    text: "Açık/koyu tema, yazı tipi, yoğunluk, köşeler, ana renk ve kart görünümü.",
  },
  { href: "#/buttons", title: "Düğmeler", text: "Altı varyant, sekiz boyut, simgeli ve simgesiz kullanım." },
  {
    href: "#/forms",
    title: "Form elemanları",
    text: "Metin alanları, seçim kutuları, anahtarlar, radyo grupları, alan etiketi ve ipuçları.",
  },
  {
    href: "#/feedback",
    title: "Geri bildirim",
    text: "Uyarılar, rozetler, iskeletler, bildirimler, boş ve hata durumları.",
  },
  {
    href: "#/overlays",
    title: "Katmanlar",
    text: "Diyalog, yan panel, açılır pencere, menü, ipucu kartı ve komut paleti.",
  },
  {
    href: "#/navigation",
    title: "Gezinme ve düzen",
    text: "Sekmeler, segment seçici, açılır bölümler, kaydırma alanı, ayraç ve kısayol tuşları.",
  },
  {
    href: "#/data",
    title: "Veri gösterimi",
    text: "Sayı kartları, tablolar, çubuk grafik, mini grafik, avatar ve kopyalanabilir değerler.",
  },
  {
    href: "#/patterns",
    title: "Sayfa kalıpları",
    text: "Bileşenlerin bir araya geldiği liste, ayar ve boş sayfa örnekleri.",
  },
];

/** A copyable code block that scrolls sideways on phones. */
function Snippet({ children }: { children: string }) {
  return (
    <pre
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable snippet must take focus to be scrolled by keyboard.
      tabIndex={0}
      className="overflow-x-auto rounded-md bg-sunken p-3 font-mono text-xs outline-none focus-visible:shadow-(--focus-shadow)"
    >
      {children}
    </pre>
  );
}

/** What the kit is and how it is used. */
export function OverviewPage() {
  return (
    <Page
      title="KentOS Bileşenleri"
      description={
        <>
          KentOS uygulamalarının ortak tasarım sistemi: renk ve ölçü tokenları, kullanıcının seçebildiği
          temalar ve Radix üzerine kurulu, Tailwind CSS v4 ile biçimlenen React bileşenleri. İzci'nin arayüzü
          bu setle yapılır; diğer KentOS uygulamaları da aynı paketi kullanır.
        </>
      }
    >
      <StatStrip
        stats={[
          { label: "Temel bileşen", value: "25", note: "shadcn/Radix tabanlı" },
          { label: "Ortak bileşen", value: "9", note: "alan, sayı kartı, boş durum…" },
          { label: "Tema seçeneği", value: "6", note: "mod, yazı, yoğunluk, köşe, renk, kart" },
          { label: "Renk paleti", value: "8", note: "OKLCH ile eşit adımlı" },
        ]}
      />
      <section className="grid gap-3">
        <h2 className="font-semibold text-lg">Kurulum</h2>
        <div className="card grid gap-3 p-5 text-sm leading-relaxed [overflow-wrap:anywhere]">
          <p>
            Paket derlenmiş değil, TypeScript kaynağı olarak gelir: uygulamanın Vite ve Tailwind CSS v4
            kurulumu onu kendi kodu gibi derler. Üç yoldan biriyle ekleyin, sonra ana CSS dosyasında stilleri
            içe aktarın.
          </p>
          <h3 className="font-semibold">1. Yandaki depodan</h3>
          <p>
            <code className="font-mono">kentos-components</code> deposu uygulamanın deposunun yanında durur
            (izci böyle kullanır). Kitte yapılan değişiklik uygulamada hemen görünür.
          </p>
          <Snippet>{`"@kentos/components": "file:../../kentos-components/packages/components"`}</Snippet>
          <h3 className="font-semibold">2. npm'den</h3>
          <p>
            Paket npm'de <code className="font-mono">@mcihad/kentos-components</code> adıyla yayınlanır (
            <code className="font-mono">@kentos</code> kapsamı npm'de başkasına ait).{" "}
            <code className="font-mono">@kentos/components</code> takma adıyla kurun; importlar aynı kalır ve
            npm, pnpm, Yarn hepsi çalışır:
          </p>
          <Snippet>{`pnpm add @kentos/components@npm:@mcihad/kentos-components

// package.json'a yazılan satır:
"@kentos/components": "npm:@mcihad/kentos-components@^0.1.0"`}</Snippet>
          <h3 className="font-semibold">3. Doğrudan GitHub'dan (npm kayıt defteri olmadan)</h3>
          <p>
            Depoyu yanına indirmeye gerek yoktur; pnpm paketi GitHub'daki depodan,{" "}
            <code className="font-mono">packages/components</code> klasöründen kurar. Docker ve CI için de
            yalnızca GitHub'a erişim yeter. Bağımlılıkları uygulama kendisi kurar:
          </p>
          <Snippet>{`pnpm add "github:mcihad/kentos-components#<etiket-veya-commit>&path:/packages/components"
pnpm add react react-dom radix-ui lucide-react sonner cmdk tailwindcss
pnpm add -D @tailwindcss/vite        # grafik için: echarts, PDF için: pdfjs-dist

// package.json'a yazılan satır:
"@kentos/components": "github:mcihad/kentos-components#80cb876&path:/packages/components"`}</Snippet>
          <ul className="grid list-disc gap-1 ps-5">
            <li>
              <code className="font-mono">#</code> sonrasına bir etiket (
              <code className="font-mono">v0.2.0</code>) ya da commit yazın; böylece her kurulum aynı sürümü
              alır. Güncellemek için bu değeri değiştirip <code className="font-mono">pnpm install</code>{" "}
              çalıştırın. <code className="font-mono">#master</code> da olur, ama sürüm kilit dosyasında
              sabitlenir ve <code className="font-mono">pnpm update @kentos/components</code> ile ilerler.
            </li>
            <li>
              npm ve Yarn 1, bir git deposunun alt klasörünü paket olarak kuramaz; bu yol için pnpm gerekir.
            </li>
            <li>
              Depo özel (private) olursa adres{" "}
              <code className="font-mono">git+ssh://git@github.com/mcihad/kentos-components.git#…</code> olur
              ve kuran makinenin (CI dahil) GitHub'a SSH anahtarıyla erişmesi gerekir.
            </li>
          </ul>
          <h3 className="font-semibold">Stiller ve içe aktarma</h3>
          <Snippet>{`/* src/index.css */
@import "@kentos/components/styles/index.css";

import { Button } from "@kentos/components/ui/button";`}</Snippet>
          <p>
            Bileşenler alt yollardan alınır. Ayrıntılar paketin <code className="font-mono">docs/</code>{" "}
            klasöründe (önce <code className="font-mono">docs/catalog.md</code>, kurulum için{" "}
            <code className="font-mono">docs/integration.md</code>), tasarım kuralları{" "}
            <code className="font-mono">DESIGN.md</code>, yapay zekâ ajanları için kurallar{" "}
            <code className="font-mono">AGENTS.md</code> dosyasındadır.
          </p>
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold text-lg">Bölümler</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((s) => (
            <li key={s.href}>
              <a
                href={s.href}
                className="card grid h-full gap-1 p-4 transition-colors hover:bg-(--surface-hover)"
              >
                <span className="font-semibold">{s.title}</span>
                <span className="text-muted-foreground text-sm leading-relaxed">{s.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold text-lg">İlkeler</h2>
        <ul className="grid gap-2 text-sm leading-relaxed">
          <li>
            <Badge variant="secondary">Türkçe</Badge> Arayüz metinleri Türkçedir; kod, tip ve yorumlar
            İngilizce.
          </li>
          <li>
            <Badge variant="secondary">Token</Badge> Bileşenler ham palet yerine anlamsal tokenları okur (
            <code className="font-mono">--surface-card</code>, <code className="font-mono">--text-muted</code>
            …); böylece tema seçimleri her yere yansır.
          </li>
          <li>
            <Badge variant="secondary">Erişilebilirlik</Badge> Radix temelleri klavye ve ekran okuyucu desteği
            getirir; metinler en az 12 piksel ve 4,5:1 karşıtlıktadır.
          </li>
          <li>
            <Badge variant="secondary">Yoğunluk</Badge> Kontrol yükseklikleri, satır aralıkları ve boşluklar
            yoğunluk seçimine göre değişir; sabit piksel yerine tokenları kullanın.
          </li>
        </ul>
      </section>
    </Page>
  );
}
