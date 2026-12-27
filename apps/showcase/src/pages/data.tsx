import { Sparkline } from "@kentos/components/charts/sparkline";
import { type BarLayer, type Point, StackedBars } from "@kentos/components/charts/stacked-bars";
import { CopyButton, SecretValue } from "@kentos/components/common/copy-button";
import { RecordList, RecordRow } from "@kentos/components/common/record-list";
import { StatStrip } from "@kentos/components/common/stat-strip";
import { tdClass, thClass, theadClass, trClass } from "@kentos/components/common/table";
import { type AvatarPerson, UserAvatar, UserAvatarGroup } from "@kentos/components/common/user-avatar";
import {
  formatBytes,
  formatCompact,
  formatDuration,
  formatNumber,
  formatPercent,
  formatRelative,
} from "@kentos/components/lib/format";
import { useScrolls } from "@kentos/components/lib/use-scrolls";
import { Alert, AlertDescription } from "@kentos/components/ui/alert";
import { Avatar, AvatarFallback } from "@kentos/components/ui/avatar";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@kentos/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Switch } from "@kentos/components/ui/switch";
import { DatabaseIcon, GlobeIcon, StoreIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const hour = 3_600_000;
const start = Date.UTC(2026, 10, 25, 0);
function series(seed: number, scale: number): Point[] {
  return Array.from({ length: 24 }, (_, i) => ({
    t: new Date(start + i * hour),
    v: Math.max(0, Math.round((Math.sin((i + seed) / 3) + 1.2) * scale + ((i * seed) % 7))),
  }));
}
const layers: BarLayer[] = [
  { key: "accepted", label: "Kabul edilen", color: "var(--primary)", points: series(1, 40) },
  { key: "limited", label: "Reddedilen", color: "var(--status-warning-border)", points: series(4, 8) },
];

const rows = [
  { id: "KALEM-1A", title: "NullReferenceException", events: 1204, users: 88, status: "Açık" },
  { id: "KALEM-2C", title: "TimeoutException: ödeme sağlayıcısı", events: 342, users: 51, status: "Açık" },
  { id: "KALEM-3F", title: "Rapor oluşturulamadı", events: 12, users: 3, status: "Çözüldü" },
];

const people: AvatarPerson[] = [
  { name: "Ayşe Yılmaz", status: "online" },
  { name: "Mehmet Kaya", status: "away" },
  { name: "Zeynep Demir", status: "busy" },
  { name: "Can Öztürk", status: "offline" },
  { name: "Elif Şahin" },
  { name: "Burak Çelik" },
];

const branches = [
  { id: "merkez", name: "Merkez Şube", distance: "350 m", address: "Çınar Sokak No: 12" },
  {
    id: "sanayi",
    name: "Sanayi Şubesi",
    distance: "1,2 km",
    address: "Demirciler Caddesi No: 48",
    note: "Saat 18.00’de kapanıyor",
  },
  { id: "gar", name: "Gar Şubesi", distance: "2,6 km", address: "İstasyon Meydanı No: 3" },
];

/** Low rows that only choose something, and beside them what is chosen. */
function Nearby() {
  const [chosen, setChosen] = useState(branches[0]?.id);
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>En yakın şubeler</CardTitle>
        </CardHeader>
        <CardContent flush>
          <RecordList flush dense aria-label="En yakın şubeler">
            {branches.map(({ id, name, distance, note }) => (
              <RecordRow
                key={id}
                leading={<StoreIcon className="size-4 text-muted-foreground" />}
                title={name}
                trailing={distance}
                description={note}
                selected={id === chosen}
                onSelect={() => setChosen(id)}
              />
            ))}
          </RecordList>
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-sm">{branches.find(({ id }) => id === chosen)?.address}</p>
    </>
  );
}

/** Numbers, tables, charts, avatars and copyable values. */
export function DataPage() {
  const wide = useScrolls();
  return (
    <Page
      title="Veri gösterimi"
      description="Sayılar tabular-nums ile hizalanır ve Türkçe biçimlenir (12.345, 1,2 B). Büyük sayıları formatCompact ile kısaltın; tam değeri title ya da ipucunda verin."
    >
      <Demo
        title="Sayı kartları"
        className="block"
        code={`<StatStrip stats={[
  { label: "Kabul edilen olay", value: formatCompact(48210), note: "kotanın %48'i" },
  { label: "Sınıra takılan", value: formatCompact(1204),
    chart: <Sparkline points={points} className="h-8 w-full text-primary" /> },
  { label: "Açık hata", value: "128",
    trend: { direction: "down", text: "12", tone: "good", label: "geçen haftaya göre" } },
]} />`}
      >
        <StatStrip
          stats={[
            { label: "Kabul edilen olay", value: formatCompact(48_210), note: "Kasım 2026, kotanın %48'i" },
            {
              label: "Sınıra takılan",
              value: formatCompact(1_204),
              trend: { direction: "up", text: "%8", tone: "bad", label: "dünden" },
              chart: (
                <Sparkline
                  points={series(4, 6)}
                  label="Son 24 saatte sınıra takılanlar"
                  className="h-8 w-full text-primary"
                />
              ),
            },
            {
              label: "Açık hata",
              value: "128",
              trend: { direction: "down", text: "12", tone: "good", label: "geçen haftaya göre" },
              note: "son 14 gün",
            },
            { label: "Etkilenen kullanıcı", value: formatCompact(12_580) },
          ]}
        />
      </Demo>
      <Demo
        title="Tablo"
        description="table.ts tasarım sisteminin tablo sınıflarını verir: etiket gibi duran başlık (hafif zemin, küçük ve soluk yazı, altında belirgin çizgi), yoğunluğa uyan satır yüksekliği, sakin üzerine gelme. Dar ekranda tablo kendi kutusunda yana kayar; useScrolls kutuyu yalnızca kayarken klavyeye açar. Sütun seçici, sıralama ve sayfalama gerekiyorsa DataTable kullanın."
        className="block p-0"
        code={`import { tdClass, thClass, theadClass, trClass } from "@kentos/components/common/table";
import { useScrolls } from "@kentos/components/lib/use-scrolls";

const { ref, scrolls } = useScrolls();

<div ref={ref} tabIndex={scrolls ? 0 : undefined} className="relative overflow-x-auto">
  <table className="w-full text-sm">
    <thead className={theadClass}><tr><th className={thClass}>Hata</th></tr></thead>
    <tbody className="divide-y"><tr className={trClass}><td className={tdClass}>…</td></tr></tbody>
  </table>
</div>`}
      >
        <div
          ref={wide.ref}
          tabIndex={wide.scrolls ? 0 : undefined}
          className="relative overflow-x-auto outline-none focus-visible:shadow-(--focus-shadow-inset)"
        >
          <table className="w-full text-sm">
            <thead className={theadClass}>
              <tr>
                <th className={thClass}>Hata</th>
                <th className={`${thClass} text-right`}>Olay</th>
                <th className={`${thClass} text-right`}>Kullanıcı</th>
                <th className={thClass}>Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className={trClass}>
                  <td className={tdClass}>
                    <span className="font-mono text-muted-foreground text-xs">{r.id}</span> {r.title}
                  </td>
                  <td className={`${tdClass} text-right tabular`}>{formatNumber(r.events)}</td>
                  <td className={`${tdClass} text-right tabular`}>{formatNumber(r.users)}</td>
                  <td className={tdClass}>
                    <Badge variant={r.status === "Açık" ? "secondary" : "outline"}>{r.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Demo>
      <Demo
        title="Kayıt satırları"
        description="Sütun, sıralama ve sayfalama gerektirmeyen birkaç kayıt için: anahtarlar, üyeler, oturumlar. İşlemler satırın sonunda durur; satır daralınca metnin altına iner. Uzun listelerde DataTable kullanın."
        className="grid w-full gap-5"
        code={`<RecordList aria-label="Üyeler">
  <RecordRow
    leading={<UserAvatar name="Ayşe Yılmaz" />}
    title="Ayşe Yılmaz"
    badge={<Badge variant="secondary">siz</Badge>}
    description="ayse@ornek.com, son etkinlik 3 dk önce"
    actions={<Button variant="ghost" size="sm">Çıkar</Button>}
  />
</RecordList>`}
      >
        <RecordList aria-label="Üyeler">
          <RecordRow
            leading={<UserAvatar name="Ayşe Yılmaz" />}
            title="Ayşe Yılmaz"
            badge={<Badge variant="secondary">siz</Badge>}
            description="ayse@ornek.com, son etkinlik 3 dk önce"
            actions={<span className="text-muted-foreground text-sm">Sahip</span>}
          />
          <RecordRow
            leading={<UserAvatar name="Mehmet Kaya" />}
            title="Mehmet Kaya"
            description="mehmet@ornek.com, son etkinlik dün"
            actions={
              <>
                <Select defaultValue="admin">
                  <SelectTrigger size="sm" className="w-32" aria-label="Mehmet Kaya için rol">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="admin">Yönetici</SelectItem>
                    <SelectItem value="member">Üye</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="ghost" size="sm" className="text-destructive">
                  Çıkar
                </Button>
              </>
            }
          />
        </RecordList>
        <RecordList aria-label="API anahtarları">
          <RecordRow
            title="Üretim sunucuları"
            description={
              <>
                <span className="font-mono text-xs">izk_live_8f2a…</span>, olay gönderme, son kullanım 2 dk
                önce
              </>
            }
            actions={
              <>
                <Switch defaultChecked aria-label="Üretim sunucuları etkin" />
                <Button variant="ghost" size="sm" className="text-destructive">
                  İptal et
                </Button>
              </>
            }
          />
          <RecordRow
            title="CI hattı"
            badge={<Badge variant="secondary">Yükleme izinli</Badge>}
            description={
              <>
                <span className="font-mono text-xs">izk_live_41c0…</span>, son kullanım 4 saat önce
              </>
            }
            actions={
              <>
                <Switch defaultChecked aria-label="CI hattı etkin" />
                <Button variant="ghost" size="sm" className="text-destructive">
                  İptal et
                </Button>
              </>
            }
          >
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertDescription>
                Bu anahtar bir tarayıcıdan kullanıldı; yükleme izni kapatıldı. CI için ayrı bir anahtar
                oluşturun.
              </AlertDescription>
            </Alert>
          </RecordRow>
        </RecordList>
      </Demo>

      <Demo
        title="Kaydı açan satırlar"
        description="renderLink satırın tamamını tek bir bağlantı yapar: satırın neresine basılırsa basılsın kayıt açılır. Satırdaki düğmeler ve öteki bağlantılar kendi işini yapar."
        className="w-full max-w-2xl"
        code={`<Card>
  <CardHeader>
    <CardTitle>Son kurulumlar</CardTitle>
  </CardHeader>
  <CardContent flush>
    <RecordList flush aria-label="Son kurulumlar">
      <RecordRow
        leading={<GlobeIcon className="size-5" />}
        title="Kurumsal site"
        badge={<Badge variant="success">Çalışıyor</Badge>}
        description="Sürüm 4.2, 3 sunucuda"
        renderLink={(props) => <Link to="/installations/$id" params={{ id }} {...props} />}
      />
    </RecordList>
  </CardContent>
</Card>`}
      >
        <Card>
          <CardHeader>
            <CardTitle>Son kurulumlar</CardTitle>
          </CardHeader>
          <CardContent flush>
            <RecordList flush aria-label="Son kurulumlar">
              <RecordRow
                leading={<GlobeIcon className="size-5 text-muted-foreground" />}
                title="Kurumsal site"
                badge={<Badge variant="success">Çalışıyor</Badge>}
                description="Sürüm 4.2, 3 sunucuda"
                renderLink={(props) => <a href="#/record-list/kurumsal-site" {...props} />}
              />
              <RecordRow
                leading={<DatabaseIcon className="size-5 text-muted-foreground" />}
                title="Veritabanı"
                badge={<Badge variant="danger">Durdu</Badge>}
                description={
                  <>
                    Sürüm 18.1,{" "}
                    <a href="#/record-list/sunucu-2" className="text-link underline underline-offset-4">
                      sunucu 2
                    </a>{" "}
                    üzerinde
                  </>
                }
                actions={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => toast.success("Veritabanı başlatılıyor")}
                  >
                    Başlat
                  </Button>
                }
                renderLink={(props) => <a href="#/record-list/veritabani" {...props} />}
              />
            </RecordList>
          </CardContent>
        </Card>
      </Demo>

      <Demo
        title="Birini seçen dar satırlar"
        description="Haritanın yanındaki pano gibi dar bir yer için: dense satırları alçaltır, trailing sayıyı satırın sonuna yazar. onSelect satırın tamamını tek bir düğme yapar; seçilen satır renkli durur. Telefonda satır parmağa göre yüksektir."
        className="grid w-full max-w-sm gap-3"
        code={`<RecordList flush dense aria-label="En yakın şubeler">
  <RecordRow
    leading={<StoreIcon className="size-4 text-muted-foreground" />}
    title="Merkez Şube"
    trailing="350 m"
    selected={chosen === "merkez"}
    onSelect={() => setChosen("merkez")}
  />
  …
</RecordList>`}
      >
        <Nearby />
      </Demo>

      <Demo
        title="Yığılmış çubuk grafik"
        description="Zaman serileri için; üzerine gelince kova ayrıntısı görünür. step kova genişliğidir (ms)."
        className="block"
        code={`<StackedBars height={180} step={3_600_000} layers={[
  { key: "accepted", label: "Kabul edilen", color: "var(--primary)", points },
]} />`}
      >
        <StackedBars height={180} step={hour} layers={layers} />
      </Demo>
      <Demo
        title="Mini grafik"
        description="Liste satırlarında eğilim göstermek için; boş kovalar silik çizgi olarak kalır."
        code={`<Sparkline points={points} label="Son 24 saatte 1.204 olay" />`}
      >
        <Sparkline points={series(2, 10)} />
        <Sparkline points={series(5, 3)} className="h-8 w-40 text-primary" />
      </Demo>
      <Demo
        title="Avatar"
        description="Resim yoksa adın baş harfleri, ada göre hep aynı renkte görünür. Altı boyut; kişiler yuvarlak, kurumlar köşelidir. Durum noktası çevrimiçi, uzakta, meşgul ve çevrimdışını gösterir; grup fazlasını +N ile toplar ve adları ipucunda verir."
        className="grid w-full gap-6"
        code={`<UserAvatar name="Ayşe Yılmaz" size="lg" status="online" tooltip />
<UserAvatar name="Nilüfer Belediyesi" shape="square" size="lg" />
<UserAvatarGroup label="Atananlar" max={4} people={[{ name: "Ayşe Yılmaz" }, { name: "Mehmet Kaya", status: "away" }, …]} />`}
      >
        <div className="flex flex-wrap items-end gap-3">
          {(["xs", "sm", "default", "lg", "xl", "2xl"] as const).map((size) => (
            <UserAvatar key={size} name="Ayşe Yılmaz" size={size} tooltip />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {people.map((p) => (
            <UserAvatar key={p.name} name={p.name} status={p.status} size="lg" tooltip />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <UserAvatar name="Nilüfer Belediyesi" shape="square" size="lg" tooltip />
          <UserAvatar name="Bursa Büyükşehir" shape="square" size="lg" tooltip />
          <UserAvatar name="Kent kart" shape="square" size="xl" tooltip />
          <Avatar shape="square" size="xl">
            <AvatarFallback>KS</AvatarFallback>
          </Avatar>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <UserAvatarGroup label="Atananlar" people={people} max={4} />
          <UserAvatarGroup label="Ekip" people={people.slice(0, 3)} size="sm" />
          <UserAvatarGroup label="Takip edenler" people={[...people, ...people]} max={6} size="lg" />
        </div>
      </Demo>
      <Demo
        title="Kopyalanabilir değerler"
        description="Anahtar, DSN ve kimlikler için; kopyalanınca bildirim gösterir. Bir kez gösterilen uzun bir anahtar wrap ile satırlara bölünür ve tamamı okunur; bir komut boşluklarından bölünür."
        className="grid w-full max-w-lg gap-3"
        code={`<SecretValue value="izk_live_8f2a…" />
<SecretValue value={createdKey} wrap />
<SecretValue value={command} wrap />
<CopyButton value="KALEM-1A" label="Kısa kimliği kopyala" />`}
      >
        <SecretValue value="https://izk_8f2a1c@izci.kentos.com.tr/42" />
        <SecretValue value="izk_live_8f2a1c4e9b7d3a6f0e2c5b8a1d4f7e0c3b6a9d2f5e8b1c4a7d0e3f6" wrap />
        <SecretValue
          value="izci connect --server-url https://izci.kentos.com.tr --access-key izk_live_8f2a1c4e9b7d"
          wrap
        />
        <span className="flex items-center gap-1 text-sm">
          KALEM-1A <CopyButton value="KALEM-1A" label="Kısa kimliği kopyala" />
        </span>
      </Demo>
      <Demo
        title="Biçimlendirme yardımcıları"
        description="lib/format Türkçe sayı, süre ve tarih biçimleri verir."
        className="grid w-full gap-1 font-mono text-sm"
        code={`formatNumber(12345)      // 12.345
formatCompact(1234567)   // 1,2 Mn
formatPercent(0.125)     // %12,5
formatBytes(1468006)     // 1,4 MB
formatDuration(192000)   // 3 dk 12 sn
formatRelative(date)     // 5 dk önce`}
      >
        <span>formatNumber(12345) → {formatNumber(12_345)}</span>
        <span>formatCompact(1234567) → {formatCompact(1_234_567)}</span>
        <span>formatPercent(0.125) → {formatPercent(0.125)}</span>
        <span>formatBytes(1468006) → {formatBytes(1_468_006)}</span>
        <span>formatDuration(192000) → {formatDuration(192_000)}</span>
        <span>formatRelative(5 dk önce) → {formatRelative(new Date(Date.now() - 300_000))}</span>
      </Demo>
    </Page>
  );
}
