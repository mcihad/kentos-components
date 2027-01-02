import { ActivityFeed, type ActivityItem } from "@kentos/components/common/activity-feed";
import { ApprovalFlow, type ApprovalStep } from "@kentos/components/common/approval-flow";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { InlineEdit } from "@kentos/components/common/inline-edit";
import { LineStop, LineStops } from "@kentos/components/common/line-stops";
import { Timeline, TimelineItem } from "@kentos/components/common/timeline";
import { addDays, startOfDay } from "@kentos/components/lib/date";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@kentos/components/ui/accordion";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@kentos/components/ui/card";
import { Textarea } from "@kentos/components/ui/textarea";
import {
  BellIcon,
  BugIcon,
  ChartPieIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  GitCommitHorizontalIcon,
  KeyRoundIcon,
  MoreHorizontalIcon,
  RocketIcon,
  ShieldIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

/** The facts of one building; the ones that many buildings share have the small button of their spread. */
const buildingFacts: { label: string; value?: string; counted?: true }[] = [
  { label: "Bina adı", value: "Gül Apartmanı" },
  { label: "Mahalle", value: "Yenişehir", counted: true },
  { label: "Ada ve parsel", value: "2183/14" },
  { label: "Yapı tipi", value: "Betonarme", counted: true },
  { label: "Kullanım şekli", value: "Mesken", counted: true },
  { label: "Kat sayısı", value: "5", counted: true },
  { label: "Site", counted: true },
  { label: "İnşaat bitim tarihi", value: "14.08.1998", counted: true },
  { label: "Yapı kullanma izin belgesinin tarihi", value: "02.11.1998", counted: true },
  { label: "Cephe kaplaması", counted: true },
  { label: "Açıklama", value: "Zemin kat iş yeri; girişi arka sokaktan." },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A record's details with values edited in place; saves are simulated. */
function InlineEditDemo() {
  const [name, setName] = useState("Ayşe Yılmaz");
  const [address, setAddress] = useState("Atatürk Mah. 12. Sok. No: 4\nNilüfer / Bursa");
  const [email, setEmail] = useState("");
  const saving = (set: (value: string) => void) => async (next: string) => {
    await wait(700);
    set(next);
  };
  return (
    <DescriptionList layout="rows" divided className="w-full max-w-2xl">
      <DescriptionItem label="Ad">
        <InlineEdit
          label="Ad"
          value={name}
          onSave={saving(setName)}
          validate={(v) => (v.length < 2 ? "Ad en az 2 karakter olmalı." : null)}
          defaultEditing
        />
      </DescriptionItem>
      <DescriptionItem label="Telefon">
        <InlineEdit
          label="Telefon"
          type="tel"
          value="0532 111 22 33"
          onSave={async () => {
            await wait(700);
            throw new Error("Ağ hatası (taklit)");
          }}
        />
      </DescriptionItem>
      <DescriptionItem label="Adres">
        <InlineEdit label="Adres" multiline value={address} onSave={saving(setAddress)} />
      </DescriptionItem>
      <DescriptionItem label="E-posta">
        <InlineEdit
          label="E-posta"
          type="email"
          value={email}
          onSave={saving(setEmail)}
          validate={(v) => (v && !/^\S+@\S+\.\S+$/.test(v) ? "Geçerli bir e-posta adresi yazın." : null)}
        />
      </DescriptionItem>
    </DescriptionList>
  );
}

/** The record's history over three days; the times follow the clock so the day labels are true. */
function sampleHistory(): ActivityItem[] {
  const midnight = startOfDay(new Date());
  // Today's items are minutes ago, but never before this morning's midnight.
  const today = (minutesAgo: number) =>
    new Date(Math.max(Date.now() - minutesAgo * 60_000, midnight.getTime() + 60_000));
  const day = (daysAgo: number, hour: number, minute: number) => {
    const d = addDays(midnight, -daysAgo);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute);
  };
  return [
    {
      id: "h1",
      actor: { name: "Ahmet Yıldız" },
      action: "belgeyi onayladı",
      tone: "success",
      time: today(8),
    },
    {
      id: "h2",
      actor: { name: "Zeynep Kaya" },
      action: "yorum ekledi",
      time: today(35),
      body: "Tapu fotokopisi eksik görünüyor. Başvuru sahibinden yeniden isteyelim.",
      attachments: [{ name: "tapu-fotokopisi.pdf" }],
    },
    { id: "h3", action: "Başvuru incelemeye alındı", tone: "info", time: today(125) },
    {
      id: "h4",
      actor: { name: "Mehmet Demir" },
      action: "ek belge yükledi",
      time: day(1, 16, 48),
      attachments: [
        { name: "ruhsat-sureti.pdf" },
        { name: "vaziyet-plani.pdf" },
        { name: "cephe-fotografi-1.jpg" },
      ],
    },
    {
      id: "h5",
      actor: { name: "Ayşe Çelik" },
      action: "başvuruyu ek süre için beklemeye aldı",
      tone: "warning",
      time: day(1, 11, 20),
    },
    { id: "h6", action: "Otomatik hatırlatma gönderildi", time: day(1, 9, 5) },
    {
      id: "h7",
      actor: { name: "Ahmet Yıldız" },
      action: "ödeme belgesini reddetti",
      tone: "danger",
      time: day(3, 17, 30),
      body: "Dekont tutarı harç bedeliyle uyuşmuyor. Güncel harç tutarı 1.250,00 TL.",
    },
    {
      id: "h8",
      actor: { name: "Mehmet Demir" },
      action: "başvuruyu Zeynep Kaya'ya atadı",
      time: day(3, 10, 15),
    },
    { id: "h9", action: "Başvuru oluşturuldu", time: day(3, 9, 2) },
  ];
}

/** The history with a comment form that adds to it. */
function ActivityFeedDemo() {
  const [items, setItems] = useState(sampleHistory);
  const [text, setText] = useState("");
  return (
    <Demo
      title="Etkinlik akışı"
      description="Bir kaydın geçmişi: kim, ne yaptı, ne zaman. Hareketler güne göre (Bugün, Dün, sonra tarih) gruplanır, her biri bir Timeline öğesidir. Kişinin adı ve avatarı, ton simgesi, göreli zaman (tam tarih üstüne gelince ve odaklanınca), alıntı kartı olarak yorum ve dosya çipleri gösterilir. initialCount ile uzun akış kısalır; “Daha fazla göster” kalanı açar ve odağı ilk yeni hareketin üstüne taşır. Yorum formu uygulamanındır: composer yuvasına konur. Örnekte dokuz hareket üç güne yayılır, yedisi görünür. Telefonda çipler 40px yüksekliğindedir ve uzun dosya adları kısalır; düğmeler tam genişliktedir."
      className="w-full max-w-2xl"
      code={`const hourAgo = new Date(Date.now() - 3_600_000);
const yesterday = new Date(Date.now() - 86_400_000);

<ActivityFeed
  items={[
    { id: "1", actor: { name: "Ahmet Yıldız" }, action: "belgeyi onayladı", tone: "success", time: new Date() },
    { id: "2", actor: { name: "Zeynep Kaya" }, action: "yorum ekledi", time: hourAgo,
      body: "Tapu fotokopisi eksik görünüyor.", attachments: [{ name: "tapu-fotokopisi.pdf" }] },
    { id: "3", action: "Başvuru oluşturuldu", time: yesterday },   // no actor: a system event
    …
  ]}
  initialCount={7}
  onAttachmentClick={(file) => download(file)}   // chips without href
  composer={
    <form onSubmit={addComment}>
      <Textarea aria-label="Yorum" placeholder="Yorum yazın…" value={text} onChange={…} />
      <Button type="submit">Yorum ekle</Button>
    </form>
  }
/>`}
    >
      <ActivityFeed
        className="w-full"
        items={items}
        initialCount={7}
        onAttachmentClick={(file) => toast(`${file.name} indiriliyor (örnek)`)}
        composer={
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const body = text.trim();
              if (!body) return;
              setItems((list) => [
                {
                  id: `new-${list.length}`,
                  actor: { name: "Siz" },
                  action: "yorum ekledi",
                  time: new Date(),
                  body,
                },
                ...list,
              ]);
              setText("");
            }}
          >
            <Textarea
              aria-label="Yorum"
              placeholder="Yorum yazın…"
              minRows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Button type="submit" disabled={!text.trim()} className="w-full sm:ml-auto sm:w-fit">
              Yorum ekle
            </Button>
          </form>
        }
      />
    </Demo>
  );
}

/** The feed while it loads and with nothing in it. */
function ActivityFeedStatesDemo() {
  return (
    <Demo
      title="Etkinlik akışı: yükleniyor ve boş"
      description="loading akışın biçiminde iskeletler gösterir (ekran okuyucuya “yükleniyor” der), öğe yoksa boş durum çıkar; ikisinde de composer yerinde kalır, böylece henüz hareketi olmayan kayda ilk yorum yazılabilir. Metinler emptyTitle, emptyDescription ve loadingLabel ile değişir. Telefonda iki kart alt alta dizilir."
      className="grid w-full items-start gap-6 md:grid-cols-2"
      code={`<ActivityFeed items={[]} loading />
<ActivityFeed
  items={[]}
  emptyTitle="Henüz hareket yok"
  emptyDescription="Kayıtla ilgili işlemler ve notlar burada görünür."
  composer={<CommentForm />}
/>`}
    >
      <div className="card min-w-0 p-4">
        <ActivityFeed items={[]} loading />
      </div>
      <div className="card min-w-0 p-4">
        <ActivityFeed
          items={[]}
          composer={
            <Button variant="outline" className="w-full" onClick={() => toast("İlk yorumu yazın (örnek)")}>
              İlk yorumu yaz
            </Button>
          }
        />
      </div>
    </Demo>
  );
}

/** Card, Accordion, DescriptionList and Timeline. */
export function ContentPage() {
  return (
    <Page
      title="İçerik düzeni"
      description={
        <>
          Sayfa içeriğini düzenleyen yapı taşları: kart, açılır bölümler, etiket–değer listeleri, zaman
          çizelgesi ve etkinlik akışı. Kart iç boşluğu yoğunluk ayarına uyar (
          <code className="font-mono">--card-p</code>).
        </>
      }
    >
      <Demo
        title="Kart"
        description="Başlık, açıklama, sağ üstte eylem, içerik ve alt bilgi. Küçük bir düğme başlıkla aynı hizada durur ve kartı yükseltmez; dar bir kartta açıklama ikisinin altında bütün genişliği kaplar. divider başlığın altına ya da alt bilginin üstüne çizgi koyar; flush içeriğin yan boşluğunu kaldırır (tablolar için)."
        className="grid w-full items-start gap-4 lg:grid-cols-2"
        code={`<Card>
  <CardHeader>
    <CardTitle>Son 24 saat</CardTitle>
    <CardDescription>e-Belediye projesindeki yeni hatalar</CardDescription>
    <CardAction><Button variant="ghost" size="icon-sm" aria-label="Diğer"><MoreHorizontalIcon /></Button></CardAction>
  </CardHeader>
  <CardContent>…</CardContent>
  <CardFooter divider><Button variant="outline" size="sm">Tümünü gör</Button></CardFooter>
</Card>

<Card asChild interactive><a href="…">…</a></Card>
<Card tone="muted">…</Card>
<Card tone="brand">…</Card>`}
      >
        <Card>
          <CardHeader>
            <CardTitle>Son 24 saat</CardTitle>
            <CardDescription>e-Belediye projesindeki yeni hatalar</CardDescription>
            <CardAction>
              <Button variant="ghost" size="icon-sm" aria-label="Diğer">
                <MoreHorizontalIcon />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <p className="font-semibold text-3xl text-strong tabular">128</p>
            <p className="text-muted-foreground text-sm">dünden 14 fazla</p>
          </CardContent>
          <CardFooter divider>
            <Button variant="outline" size="sm">
              Tümünü gör
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader divider>
            <CardTitle>Ekip</CardTitle>
            <CardDescription>
              Projeye erişimi olan kişiler. Davet ettikleriniz bağlantıyı bir hafta içinde açabilir.
            </CardDescription>
            <CardAction>
              <Button size="sm" variant="outline">
                <UserPlusIcon />
                Davet et
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent flush className="py-0">
            <ul className="divide-y text-sm">
              {[
                ["Ayşe Yılmaz", "Yönetici"],
                ["Mehmet Kaya", "Geliştirici"],
                ["Zeynep Demir", "İzleyici"],
              ].map(([name, role]) => (
                <li key={name} className="flex items-center justify-between px-(--card-p) py-2.5">
                  <span>{name}</span>
                  <span className="text-muted-foreground">{role}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sunucular</CardTitle>
            <CardAction>
              <Button size="sm" variant="outline">
                Sunucu ekle
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="text-sm">3 sunucunun hepsi çalışıyor.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Yedekler</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">Son yedek bugün 03.00'te alındı.</CardContent>
        </Card>
        <Card asChild interactive>
          <a href="#/card">
            <CardHeader>
              <CardTitle>Kurulum rehberi</CardTitle>
              <CardDescription>SDK'yı beş dakikada bağlayın. Kartın tamamı bir bağlantıdır.</CardDescription>
              <CardAction>
                <ExternalLinkIcon className="size-4 text-muted-foreground" />
              </CardAction>
            </CardHeader>
          </a>
        </Card>
        <div className="grid gap-4">
          <Card tone="muted">
            <CardHeader>
              <CardTitle>Sessiz kart</CardTitle>
              <CardDescription>İkincil bilgiler ve yan paneller için.</CardDescription>
            </CardHeader>
          </Card>
          <Card tone="brand">
            <CardHeader>
              <CardTitle>Vurgulu kart</CardTitle>
              <CardDescription>Öneriler ve duyurular için; vurgu rengini alır.</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </Demo>

      <Demo
        title="Açılır bölümler"
        description='type="single" bir bölümü açık tutar (collapsible kapatmaya izin verir), type="multiple" birden çoğunu. plain çizgilerle ayırır, contained tek kartta toplar, separated her bölümü ayrı kart yapar.'
        className="grid w-full max-w-2xl gap-8"
        code={`<Accordion type="single" collapsible variant="contained" defaultValue="keys">
  <AccordionItem value="keys">
    <AccordionTrigger icon={KeyRoundIcon} description="DSN ve ingest anahtarları" aside={<Badge>2</Badge>}>
      Anahtarlar
    </AccordionTrigger>
    <AccordionContent>…</AccordionContent>
  </AccordionItem>
</Accordion>`}
      >
        <Accordion type="single" collapsible variant="contained" defaultValue="keys">
          <AccordionItem value="keys">
            <AccordionTrigger
              icon={KeyRoundIcon}
              description="DSN ve ingest anahtarları"
              aside={<Badge variant="secondary">2</Badge>}
            >
              Anahtarlar
            </AccordionTrigger>
            <AccordionContent>
              Her proje için en az bir anahtar vardır. Anahtarı yenilediğinizde eski anahtar 24 saat daha
              çalışır, böylece uygulamaları kesintisiz güncelleyebilirsiniz.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="alerts">
            <AccordionTrigger icon={BellIcon} description="E-posta, Telegram ve web kancaları">
              Uyarılar
            </AccordionTrigger>
            <AccordionContent>
              Yeni bir hata ya da gerilemede seçtiğiniz kanallara bildirim gider. Sessize alınan hatalar
              bildirim üretmez.
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="privacy">
            <AccordionTrigger icon={ShieldIcon} description="IP adresi, çerezler ve kişisel veriler">
              Gizlilik
            </AccordionTrigger>
            <AccordionContent>
              IP adresleri varsayılan olarak anonimleştirilir. Kişisel veri silme talepleri ayarlardaki
              gizlilik bölümünden yürütülür.
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <Accordion type="multiple" variant="plain">
          {[
            [
              "Sentry SDK'ları değiştirmeden çalışır mı?",
              "Evet. DSN'i izci adresiyle değiştirmeniz yeterli.",
            ],
            ["Veriler nerede saklanır?", "Kurumunuzun sunucusundaki PostgreSQL veritabanında."],
            ["Kaç kullanıcı ekleyebilirim?", "Sınır yok; roller proje bazında verilir."],
          ].map(([q, a]) => (
            <AccordionItem key={q} value={q ?? ""}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <Accordion type="single" collapsible variant="separated">
          <AccordionItem value="a">
            <AccordionTrigger description="3 kural">Sahiplik kuralları</AccordionTrigger>
            <AccordionContent>Dosya yoluna ya da etikete göre hataları ekiplere atar.</AccordionContent>
          </AccordionItem>
          <AccordionItem value="b">
            <AccordionTrigger description="Kapalı">Gelen filtreler</AccordionTrigger>
            <AccordionContent>Tarayıcı eklentilerinden ve botlardan gelen olayları eler.</AccordionContent>
          </AccordionItem>
        </Accordion>
      </Demo>

      <Demo
        title="Etiket–değer listesi"
        description="rows etiket ve değer sütunu (telefonda alt alta), inline değeri sağa yaslar (dar yan paneller), grid etiketi değerin üstüne koyar. Boş değerler tire gösterir."
        className="grid w-full items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]"
        code={`<DescriptionList layout="rows" divided>
  <DescriptionItem label="Proje">e-Belediye</DescriptionItem>
  <DescriptionItem label="DSN" mono>https://…</DescriptionItem>
  <DescriptionItem label="Sorumlu" hint="Atamayı ayarlardan değiştirin.">Ayşe Yılmaz</DescriptionItem>
  <DescriptionItem label="Açıklama" />
</DescriptionList>

<DescriptionList layout="inline">…</DescriptionList>
<DescriptionList layout="grid" columns={4}>…</DescriptionList>`}
      >
        <div className="grid gap-8">
          <DescriptionList layout="rows" divided>
            <DescriptionItem label="Proje">e-Belediye</DescriptionItem>
            <DescriptionItem label="Platform">.NET 8</DescriptionItem>
            <DescriptionItem label="DSN" mono>
              https://7f3a9c@izci.kentos.dev/12
            </DescriptionItem>
            <DescriptionItem label="Sorumlu" hint="Atamayı proje ayarlarından değiştirin.">
              Ayşe Yılmaz
            </DescriptionItem>
            <DescriptionItem label="Açıklama" />
          </DescriptionList>
          <DescriptionList layout="grid" columns={4}>
            <DescriptionItem label="Olay">
              <span className="font-semibold text-2xl tabular">12.480</span>
            </DescriptionItem>
            <DescriptionItem label="Hata">
              <span className="font-semibold text-2xl tabular">128</span>
            </DescriptionItem>
            <DescriptionItem label="Kullanıcı">
              <span className="font-semibold text-2xl tabular">2.311</span>
            </DescriptionItem>
            <DescriptionItem label="Çökmesiz oturum">
              <span className="font-semibold text-2xl tabular">%99,2</span>
            </DescriptionItem>
          </DescriptionList>
        </div>
        <Card>
          <CardContent>
            <DescriptionList layout="inline">
              <DescriptionItem label="İlk görülme">3 gün önce</DescriptionItem>
              <DescriptionItem label="Son görülme">12 dk önce</DescriptionItem>
              <DescriptionItem label="Sürüm" mono>
                1.4.2
              </DescriptionItem>
              <DescriptionItem label="Ortam">production</DescriptionItem>
              <DescriptionItem label="Yıllık barındırma bedeli" unbroken>
                1.284.500,00 ₺
              </DescriptionItem>
              <DescriptionItem label="Etkilenen">
                <Badge variant="warning">48 kullanıcı</Badge>
              </DescriptionItem>
            </DescriptionList>
          </CardContent>
        </Card>
      </Demo>

      <Demo
        title="Bir kaydın bilgileri"
        description="record düzeni bir kaydın onlarca bilgisini satır satır gösterir: etiket ve değer yan yana, aralarında ince çizgi, genişliğe ve bilgi sayısına göre iki, üç ya da dört sütun. Her satır sağ kenara kadar dolar: dokuz bilgi üçerli üç satır olur, son satırda kalan yer son bilgilere geçer. Telefonda etiket değerin üstüne geçer ve iki bilgi yan yana durur. span=&quot;full&quot; uzun bir metne bütün satırı verir. action etikete ait küçük düğmedir ve etiket sütununun sonunda hizalanır. Boş bir bilgi yerinde kalır."
        className="grid w-full"
        code={`<DescriptionList layout="record" columns={4}>
  <DescriptionItem label="Yapı tipi" action={<Button size="icon-xs" variant="ghost" …><ChartPieIcon /></Button>}>
    Betonarme
  </DescriptionItem>
  <DescriptionItem label="Site" />
  <DescriptionItem label="Açıklama" span="full">…</DescriptionItem>
</DescriptionList>`}
      >
        <DescriptionList layout="record" columns={4}>
          {buildingFacts.map(({ label, value, counted }) => (
            <DescriptionItem
              key={label}
              label={label}
              span={label === "Açıklama" ? "full" : undefined}
              action={
                counted ? (
                  <Button size="icon-xs" variant="ghost" aria-label={`${label}: dağılım`} className="-my-1.5">
                    <ChartPieIcon className="size-3.5" />
                  </Button>
                ) : undefined
              }
            >
              {value}
            </DescriptionItem>
          ))}
        </DescriptionList>
      </Demo>

      <Demo
        title="Yerinde düzenleme"
        description="Detay sayfalarında bir değeri sayfadan çıkmadan değiştirir; DescriptionItem içinde kullanılır. Kalem telefonda her zaman görünür, fareyle yalnızca üzerine gelince ya da odaklanınca belirir; ✓ ve × düğmeleri telefonda 40 piksel. Enter kaydeder (çok satırlı alanda Ctrl/⌘+Enter), Esc vazgeçer. “Ad” düzenleme modunda açılır ve 2 karakterden kısa adı reddeder; “Telefon” hep kaydedilemez (ağ hatası taklidi): kalemle açıp ✓’e basınca alan hata mesajıyla açık kalır; “E-posta” boş olduğu için “Boş” yazar."
        className="grid w-full"
        code={`const [name, setName] = useState("Ayşe Yılmaz");
const [address, setAddress] = useState("Atatürk Mah. 12. Sok. No: 4\\nNilüfer / Bursa");

<DescriptionList layout="rows" divided>
  <DescriptionItem label="Ad">
    <InlineEdit
      label="Ad"
      value={name}
      onSave={async (next) => { await kaydet(next); setName(next); }}
      validate={(v) => (v.length < 2 ? "Ad en az 2 karakter olmalı." : null)}
      defaultEditing
    />
  </DescriptionItem>
  <DescriptionItem label="Telefon">
    <InlineEdit label="Telefon" type="tel" value="0532 111 22 33" onSave={kaydetBasarisiz} />
  </DescriptionItem>
  <DescriptionItem label="Adres">
    <InlineEdit label="Adres" multiline value={address} onSave={…} />
  </DescriptionItem>
  <DescriptionItem label="E-posta">
    <InlineEdit label="E-posta" type="email" value="" onSave={…} />
  </DescriptionItem>
</DescriptionList>`}
      >
        <InlineEditDemo />
      </Demo>

      <Demo
        title="Zaman çizelgesi"
        description="Olaylar sırayla bir çizgi üzerinde. İşaret nokta ya da simgeli dairedir; tone rengi seçer (marka rengi ve info, success, warning, danger durum renkleri), pending henüz olmamış adımı kesikli gösterir. compact küçük noktalarla sık bir liste verir."
        className="grid w-full items-start gap-8 md:grid-cols-2"
        code={`<Timeline>
  <TimelineItem icon={BugIcon} tone="danger" title="Hata ilk kez görüldü" time="3 gün önce" dateTime="2026-11-23T09:12">
    TimeoutException, OdemeServisi.Tahsil
  </TimelineItem>
  <TimelineItem icon={CheckCircle2Icon} tone="success" title="Çözüldü olarak işaretlendi" time="1 saat önce" />
  <TimelineItem tone="muted" pending title="Sürümde doğrulanacak" />
</Timeline>
<Timeline compact>…</Timeline>`}
      >
        <Timeline>
          <TimelineItem
            icon={BugIcon}
            tone="danger"
            title="Hata ilk kez görüldü"
            time="3 gün önce"
            dateTime="2026-11-23T09:12"
          >
            <code className="font-mono text-xs">TimeoutException</code> OdemeServisi.Tahsil içinde
          </TimelineItem>
          <TimelineItem icon={UserPlusIcon} tone="brand" title="Mehmet Kaya'ya atandı" time="2 gün önce">
            Ayşe Yılmaz atadı.
          </TimelineItem>
          <TimelineItem icon={GitCommitHorizontalIcon} title="Düzeltme commit'i bağlandı" time="5 saat önce">
            <code className="font-mono text-xs">a1b2c3d</code> Zaman aşımı 30 saniyeye çıkarıldı
          </TimelineItem>
          <TimelineItem icon={RocketIcon} tone="success" title="1.4.3 yayınlandı" time="1 saat önce" />
          <TimelineItem icon={CheckCircle2Icon} tone="muted" pending title="Sürümde doğrulanacak">
            24 saat yeni olay gelmezse hata kapanır.
          </TimelineItem>
        </Timeline>
        <Timeline compact>
          <TimelineItem tone="success" title="Yedekleme tamamlandı" time="03:00" />
          <TimelineItem tone="warning" title="Disk kullanımı %85" time="02:41" />
          <TimelineItem title="Bakım penceresi başladı" time="02:00" />
          <TimelineItem tone="danger" title="Veritabanı bağlantısı koptu" time="01:12">
            12 saniye sonra yeniden bağlandı.
          </TimelineItem>
          <TimelineItem tone="muted" title="Gece işleri başladı" time="00:00" />
        </Timeline>
      </Demo>

      <LineStopsDemo />

      <ApprovalFlowDemo />

      <ActivityFeedDemo />
      <ActivityFeedStatesDemo />
    </Page>
  );
}

/** The manholes of a sewer in the order of the water, with the level of each and the way to the next. */
const manholes = [
  { name: "KB3", level: "1.283,41", next: "20,1 m" },
  { name: "KB4", level: "1.283,12", next: "20,7 m" },
  { name: "KB5", level: "1.282,83", next: "39,7 m" },
  { name: "KB6", level: "1.282,07" },
] as const;

/** A line whose points somebody takes out again, and lines to read. */
function LineStopsDemo() {
  const [out, setOut] = useState<readonly string[]>([]);
  const left = manholes.filter(({ name }) => !out.includes(name));
  return (
    <Demo
      title="Hattın noktaları"
      description="Bir hattın başından sonuna geçtiği noktalar: hattın kendi renginde bir çizgi, her noktada adı, kısa bir not ve satır sonunda bir sayı, aralarında uzaklık. direction su ya da araç gibi giden yönü okla gösterir: known dolu, assumed içi boş. full noktada bir şey olduğunu söyler. broken araya giren noktaların yazılmadığını kesikli çizgiyle gösterir. action satırın üzerine gelince sayının yerine geçen küçük düğmedir, dokunmatik ekranda hep durur. Haritanın yanında, haritadaki çizgiyle aynı renkte kullanılır."
      className="@container block"
      code={`<LineStops aria-label="Hattın bacaları" color="amber" direction="known">
  <LineStop title="KB3" note="Yunus Emre Caddesi" value="1.283,41" next="20,1 m" full />
  <LineStop title="KB4" value="1.283,12" next="20,7 m" action={<Button variant="ghost" size="icon-xs">…</Button>} />
  <LineStop title="KB5" value="1.282,83" next="3 nokta, 140 m" broken />
  <LineStop title="KB9" value="1.282,07" full />
</LineStops>`}
    >
      <div className="grid items-start gap-8 @3xl:grid-cols-3">
        <div className="grid gap-2">
          <LineStops aria-label="Hattın bacaları" color="amber" direction="known">
            {left.map(({ name, level, ...more }, at) => (
              <LineStop
                key={name}
                title={name}
                note={at === 0 ? "Yunus Emre Caddesi" : at === left.length - 1 ? "arıtma tesisi" : undefined}
                value={level}
                next={at < left.length - 1 && "next" in more ? more.next : undefined}
                full={at === 0 || at === left.length - 1}
                action={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`${name} bacasını çıkar`}
                    title="Çıkar"
                    onClick={() => setOut([...out, name])}
                  >
                    <XIcon />
                  </Button>
                }
              />
            ))}
          </LineStops>
          {out.length ? (
            <Button variant="outline" size="sm" onClick={() => setOut([])}>
              Geri al
            </Button>
          ) : null}
        </div>
        <LineStops aria-label="Ölçülen noktalar" color="blue" direction="assumed">
          <LineStop title="101" note="ucu boşta" value="1.283,410" next="20,1 m" />
          <LineStop title="102" value="1.283,120" next="3 nokta, 81,4 m" broken />
          <LineStop title="106" note="Ø200 hattının doğu ucunda" value="1.282,070" full />
        </LineStops>
        <LineStops aria-label="Otobüs hattının durakları">
          <LineStop title="Gar" note="Merkez" full next="640 m" />
          <LineStop title="Çarşı" note="Merkez" next="670 m" />
          <LineStop title="Hastane" note="Merkez" full />
        </LineStops>
      </div>
    </Demo>
  );
}

const approvalSteps: ApprovalStep[] = [
  {
    id: "hazirlayan",
    role: "Hazırlayan",
    person: { name: "Zeynep Arslan" },
    status: "approved",
    time: new Date(2026, 11, 1, 9, 40),
  },
  {
    id: "sef",
    role: "Ruhsat Şefi",
    person: { name: "Ayşe Demir" },
    kind: "paraf",
    status: "approved",
    time: new Date(2026, 11, 1, 15, 5),
    signature: "e-imza",
  },
  {
    id: "mudur",
    role: "İmar Müdürü",
    person: { name: "Can Öztürk" },
    onBehalfOf: "Mehmet Kaya",
    kind: "imza",
    status: "pending",
    time: new Date(2026, 11, 2, 10, 15),
  },
  { id: "bsk-yrd", role: "Başkan Yardımcısı", kind: "imza", status: "waiting" },
];

function ApprovalFlowDemo() {
  const [steps, setSteps] = useState(approvalSteps);
  const act = (status: "approved" | "returned") =>
    setSteps((list) => {
      const at = list.findIndex((s) => s.status === "pending");
      return list.map((s, i) =>
        i === at
          ? {
              ...s,
              status,
              time: new Date(2026, 11, 3, 11, 30),
              ...(status === "approved"
                ? { signature: "e-imza" as const }
                : { note: "Yapı ruhsatı formunda zemin etüdü raporu eksik." }),
            }
          : i === at + 1 && status === "approved"
            ? { ...s, status: "pending", person: { name: "Elif Şahin" }, time: new Date(2026, 11, 3, 11, 30) }
            : s,
      );
    });
  const live = steps.map((s) =>
    s.status === "pending"
      ? {
          ...s,
          actions: (
            <>
              <Button size="sm" onClick={() => act("approved")}>
                İmzala
              </Button>
              <Button size="sm" variant="outline" onClick={() => act("returned")}>
                İade et
              </Button>
            </>
          ),
        }
      : s,
  );
  return (
    <Demo
      title="Onay zinciri"
      description="ApprovalFlow bir belgenin paraf ve imza sırasını gösterir: kim onayladı (yeşil, e-imza işaretiyle), belge kimde bekliyor (marka halkası ve o kişinin düğmeleri), kim iade etti ya da reddetti (gerekçesiyle), sırada kim var. Vekâleten imzalayan kişi ayrıca yazılır. Telefonda ve dar panellerde adımlar alt alta, en az 48rem genişliğindeki bir alanda yan yana dizilir; düzen ekrana değil bileşenin genişliğine bakar. Örnekte “İmzala” ve “İade et” zinciri ilerletir."
      className="grid w-full gap-6"
      code={`<ApprovalFlow
  steps={[
    { id: "sef", role: "Ruhsat Şefi", person: { name: "Ayşe Demir" }, kind: "paraf", status: "approved", time, signature: "e-imza" },
    { id: "mudur", role: "İmar Müdürü", person: { name: "Can Öztürk" }, onBehalfOf: "Mehmet Kaya", kind: "imza", status: "pending",
      actions: <><Button size="sm">İmzala</Button><Button size="sm" variant="outline">İade et</Button></> },
    { id: "bsk-yrd", role: "Başkan Yardımcısı", kind: "imza", status: "waiting" },
  ]}
/>`}
    >
      <ApprovalFlow steps={live} />
      {steps !== approvalSteps ? (
        <Button
          size="sm"
          variant="ghost"
          className="justify-self-start"
          onClick={() => setSteps(approvalSteps)}
        >
          Başa dön
        </Button>
      ) : null}
    </Demo>
  );
}
