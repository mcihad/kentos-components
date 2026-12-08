import { ConnectionBanner } from "@kentos/components/common/connection-banner";
import {
  type NotificationItem,
  NotificationList,
  NotificationPanel,
} from "@kentos/components/common/notification-panel";
import { useOnline } from "@kentos/components/lib/use-online";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { useState } from "react";
import { Demo, Page } from "../demo";

const minute = 60_000;
const hour = 60 * minute;

/** Sample notifications relative to now: some today, some yesterday, some older. */
function sampleNotifications(): NotificationItem[] {
  const now = Date.now();
  const midnight = new Date().setHours(0, 0, 0, 0);
  // Today's items never slip before midnight, whatever the hour the page opens at.
  const today = (minutesAgo: number) => new Date(Math.max(now - minutesAgo * minute, midnight));
  const before = (hoursBeforeMidnight: number) => new Date(midnight - hoursBeforeMidnight * hour);
  return [
    {
      id: "n1",
      title: "Tahsilat başarısız",
      body: "2026/1841 sayılı fatura için ödeme alınamadı. Ödeme bilgisini kontrol edip yeniden deneyin.",
      time: today(4),
      tone: "danger",
    },
    {
      id: "n2",
      title: "Yeni dosya atandı",
      body: "1024 ada 7 parsel dosyası size atandı.",
      time: today(32),
      tone: "info",
    },
    {
      id: "n3",
      title: "İtiraz süresi doluyor",
      body: "KALEM-1B için itiraz süresi yarın sona erecek.",
      time: today(70),
      tone: "warning",
      read: true,
    },
    {
      id: "n4",
      title: "Rapor hazır",
      body: "Aylık gelir raporu indirmeye hazır.",
      time: before(3),
      tone: "success",
    },
    {
      id: "n5",
      title: "Planlı bakım",
      body: "Cumartesi 02:00–04:00 arasında sistem bakımda olacak; bu sürede kayıt yapılamaz.",
      time: before(19),
      tone: "neutral",
      read: true,
    },
    {
      id: "n6",
      title: "Harita katmanları ayrı sekmede",
      body: "Yeni sürümle katmanlar Harita sekmesine taşındı.",
      time: before(24 * 3 + 5),
      tone: "info",
      read: true,
    },
    {
      id: "n7",
      title: "Kayıt tamamlandı",
      body: "Nilüfer Belediyesi tahakkuk aktarımı bitti, 1.248 kayıt işlendi.",
      time: before(24 * 8),
      tone: "success",
      read: true,
    },
    {
      id: "n8",
      title: "Parola süresi doluyor",
      body: "Parolanızın süresi 5 gün içinde dolacak.",
      time: before(24 * 12),
      tone: "warning",
      read: true,
    },
  ];
}

/** The notification panel and list, and the connection banner. */
export function NotificationsPage() {
  const [items, setItems] = useState(sampleNotifications);
  const [listItems, setListItems] = useState(sampleNotifications);
  const online = useOnline();
  const markRead = (id: string) => (list: NotificationItem[]) =>
    list.map((n) => (n.id === id ? { ...n, read: true } : n));
  return (
    <Page
      title="Bildirimler ve bağlantı"
      description="Kullanıcıya olanı haber veren iki parça: uygulama çubuğundaki bildirim zili ve listesi, ve bağlantı koptuğunda çıkan şerit. Telefonda zil alt sayfa açar; masaüstünde zilin altında bir panel görünür."
    >
      <Demo
        title="Bildirim paneli"
        description="Zil okunmamış sayısını taşır (veriden hesaplanır). Basınca masaüstünde zilin altında bir panel, telefonda başlıklı bir alt sayfa açılır; 'Tümünü okundu say' ve alt bölüm (Tümünü gör bağlantısı) panelin içindedir. Bir satıra basmak onu okundu yapar ve paneli kapatır."
        className="w-full"
        code={`<NotificationPanel
  items={items}
  onItemClick={(n) => markRead(n.id)}
  onMarkAllRead={() => setItems((list) => list.map((n) => ({ ...n, read: true })))}
  footer={
    <Button variant="link" size="sm" asChild>
      <a href="/bildirimler">Tümünü gör</a>
    </Button>
  }
/>`}
      >
        <div className="flex w-full items-center justify-between gap-3 rounded-lg border bg-card py-1.5 pr-2 pl-4">
          <span className="min-w-0 truncate font-medium text-sm text-strong">Nilüfer Belediyesi</span>
          <NotificationPanel
            items={items}
            onItemClick={(n) => setItems(markRead(n.id))}
            onMarkAllRead={() => setItems((list) => list.map((n) => ({ ...n, read: true })))}
            footer={
              <Button variant="link" size="sm" asChild>
                <a href="#/notifications#bildirim-listesi">Tümünü gör</a>
              </Button>
            }
          />
        </div>
      </Demo>

      <Demo
        title="Bildirim listesi"
        description="Panelin içindeki liste tek başına da kullanılır (tam sayfa, kart). Günlere göre gruplanır: Bugün, Dün, sonra tarih. Okunmamış satırda nokta ve kalın başlık vardır (ekran okuyucuya 'okunmadı' denir); gövde en çok iki satır gösterilir. Satırlar 56px'ten yüksektir, telefonda kolay dokunulur ve kart kenardan kenara uzanır."
        className="grid w-full"
        code={`<div className="card max-w-xl overflow-hidden max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
  <NotificationList items={items} onItemClick={(n) => markRead(n.id)} />
</div>`}
      >
        <div className="card max-w-xl overflow-hidden max-sm:-mx-4 max-sm:max-w-none max-sm:rounded-none max-sm:border-x-0">
          <NotificationList items={listItems} onItemClick={(n) => setListItems(markRead(n.id))} />
        </div>
      </Demo>

      <Demo
        title="Boş ve yükleniyor"
        description="Bildirim yokken 'Bildirim yok' durumu görünür. loading açıkken satır biçiminde iskeletler gelir, böylece liste yüklenince sayfa kaymaz; ekran okuyucu 'Bildirimler yükleniyor' diye duyurur."
        className="grid w-full gap-4 md:grid-cols-2"
        code={`<NotificationList items={[]} />
<NotificationList items={[]} loading />`}
      >
        <div className="card overflow-hidden">
          <NotificationList items={[]} />
        </div>
        <div className="card overflow-hidden">
          <NotificationList items={[]} loading />
        </div>
      </Demo>

      <Demo
        title="Bağlantı şeridi"
        description="Uygulama kabuğunun şerit bölgesine (AppShellBanner'ın yerine) konur. Bağlantı yokken uyarı rengiyle, geri gelince başarı rengiyle birkaç saniye görünür; renk yanında simge ve metin de vardır. Burada status ile iki hali de zorlanmıştır; telefonda metin iki satıra sarılır."
        className="grid w-full gap-4"
        code={`<ConnectionBanner status="offline" />
<ConnectionBanner status="online" />`}
      >
        <div className="overflow-hidden rounded-lg border">
          <ConnectionBanner status="offline" />
        </div>
        <div className="overflow-hidden rounded-lg border">
          <ConnectionBanner status="online" />
        </div>
      </Demo>

      <Demo
        title="Canlı bağlantı durumu"
        description="status verilmezse şerit tarayıcıyı izler: ağ koptuğunda uyarı çıkar, geri gelince 'Bağlantı yeniden kuruldu' 4 saniye görünüp kaybolur. Denemek için tarayıcının geliştirici araçlarında ağı çevrimdışı yapın. useOnline aynı bilgiyi kendi kodunuz için verir."
        className="grid w-full gap-4"
        code={`const online = useOnline();

<ConnectionBanner />
<Badge variant={online ? "success" : "warning"} dot>
  {online ? "Çevrimiçi" : "Çevrimdışı"}
</Badge>`}
      >
        <div className="overflow-hidden rounded-lg border">
          <div className="flex min-h-14 items-center gap-3 px-4 py-2">
            <Badge variant={online ? "success" : "warning"} dot>
              {online ? "Çevrimiçi" : "Çevrimdışı"}
            </Badge>
            <span className="min-w-0 text-muted-foreground text-sm">Tarayıcının şu anki durumu</span>
          </div>
          <ConnectionBanner className="border-b-0 border-t" />
        </div>
      </Demo>
    </Page>
  );
}
