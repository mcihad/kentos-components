import { BeforeAfter } from "@kentos/components/common/before-after";
import {
  InspectionChecklist,
  type InspectionChecklistItem,
} from "@kentos/components/common/inspection-checklist";
import { LegalChip } from "@kentos/components/common/legal-chip";
import { RouteList, type RouteListStop } from "@kentos/components/common/route-list";
import { Segmented } from "@kentos/components/common/segmented";
import { SyncQueue, SyncQueueButton, type SyncQueueItem } from "@kentos/components/common/sync-queue";
import type { InspectionAnswers } from "@kentos/components/lib/inspection";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { CameraIcon, ClipboardCheckIcon, MegaphoneIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const items: InspectionChecklistItem[] = [
  {
    id: "ruhsat",
    section: "Belgeler",
    title: "İşyeri açma ruhsatı görünür yerde asılı",
    noteOnFail: true,
    reference: (
      <LegalChip
        law="İşyeri Açma ve Çalışma Ruhsatlarına İlişkin Yönetmelik"
        label="Ruhsat Yön."
        kind="Yönetmelik"
        articles={[
          {
            article: "6",
            title: "İşyeri açılması",
            text: "Yetkili idarelerden usulüne uygun ruhsat alınmadan işyeri açılamaz ve çalıştırılamaz. (Özet)",
            severity: "medium",
          },
        ]}
      />
    ),
  },
  { id: "hijyen", section: "Belgeler", title: "Çalışanların hijyen eğitimi belgeleri var" },
  {
    id: "tup",
    section: "Yangın güvenliği",
    title: "Yangın tüpleri dolu ve süresi geçmemiş",
    description: "Her 200 m² için en az bir tüp. Son dolum tarihine ve ibreye bakın.",
    critical: true,
    noteOnFail: true,
    photoOnFail: true,
  },
  {
    id: "cikis",
    section: "Yangın güvenliği",
    title: "Acil çıkış açık ve önü boş",
    critical: true,
    allowNa: false,
    noteOnFail: true,
  },
  { id: "davlumbaz", section: "Yangın güvenliği", title: "Davlumbaz ve baca temiz" },
  { id: "oneri", section: "Genel", title: "İşletmeye öneri verildi", optional: true },
];

const startAnswers: InspectionAnswers = {
  ruhsat: { result: "pass" },
  hijyen: { result: "fail", note: "İki çalışanın belgesi yok." },
};

// A finished inspection, as the office reads it: the photos are stored already.
const finished: InspectionAnswers = {
  ruhsat: { result: "pass" },
  hijyen: { result: "pass", note: "Beş çalışanın belgesi görüldü." },
  tup: {
    result: "fail",
    note: "Mutfaktaki tüpün ibresi kırmızıda, son dolum 2024.",
    photos: [{ id: "f1", url: road("before"), takenAt: new Date(2026, 11, 10, 14, 32) }],
  },
  cikis: { result: "pass" },
  davlumbaz: { result: "na" },
};

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000);

const queueStart: SyncQueueItem[] = [
  {
    id: "q1",
    title: "Denetim 2026/118",
    description: "Lokanta · Özlüce Mah.",
    icon: ClipboardCheckIcon,
    createdAt: minutesAgo(4),
    status: "waiting",
    size: 2_400_000,
  },
  {
    id: "q2",
    title: "İhbar 2026/4471",
    description: "Kaldırım işgali · İhsaniye Mah.",
    icon: MegaphoneIcon,
    createdAt: minutesAgo(26),
    status: "waiting",
    size: 640_000,
  },
  {
    id: "q3",
    title: "Denetim 2026/115",
    description: "Market · Ataevler Mah.",
    icon: ClipboardCheckIcon,
    createdAt: minutesAgo(95),
    status: "failed",
    error: "Bu kaydı merkezde başkası değiştirmiş. Kaydı açıp farkları denetleyin.",
    size: 1_100_000,
  },
  {
    id: "q4",
    title: "Denetim 2026/114",
    description: "Fırın · Ataevler Mah.",
    icon: ClipboardCheckIcon,
    createdAt: minutesAgo(130),
    status: "sent",
    size: 900_000,
  },
];

const routeStart: RouteListStop[] = [
  {
    id: "r1",
    title: "Konteyner 11",
    address: "Atatürk Mah. 8. Sok. No: 2",
    status: "done",
    finishedAt: new Date(2026, 11, 10, 8, 12),
  },
  {
    id: "r2",
    title: "Konteyner 12",
    address: "Atatürk Mah. 10. Sok. No: 15",
    status: "skipped",
    finishedAt: new Date(2026, 11, 10, 8, 25),
    note: "Araç giremedi",
  },
  {
    id: "r3",
    title: "Kültür Merkezi önü",
    address: "Atatürk Mah. Cumhuriyet Cad. No: 40",
    status: "pending",
    planned: new Date(2026, 11, 10, 8, 40),
    distance: 350,
    phone: "2244440000",
    location: { lat: 40.21, lng: 28.98 },
    badge: (
      <Badge variant="warning" size="sm">
        Dolu
      </Badge>
    ),
    note: "Yer altı konteyneri. Kapak anahtarı güvenlikte.",
  },
  {
    id: "r4",
    title: "Konteyner 14",
    address: "Özlüce Mah. Ertuğrul Cad. No: 7",
    status: "pending",
    planned: new Date(2026, 11, 10, 8, 55),
    distance: 1240,
  },
  {
    id: "r5",
    title: "Pazar yeri",
    address: "Özlüce Mah. 324. Sok.",
    status: "pending",
    planned: new Date(2026, 11, 10, 9, 10),
    distance: 820,
  },
];

// The same street drawn twice, so the demo needs no network: broken, then repaired.
function road(state: "before" | "after") {
  const fixed = state === "after";
  const hole = (x: number, y: number, r: number) =>
    `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="hsl(30 16% 25%)"/><ellipse cx="${x}" cy="${y + 6}" rx="${r * 0.7}" ry="${r * 0.26}" fill="hsl(211 10% 54%)"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<rect width="1200" height="420" fill="${fixed ? "hsl(203 69% 84%)" : "hsl(207 11% 81%)"}"/>
<rect x="60" y="150" width="300" height="290" fill="hsl(35 41% 75%)"/><rect x="390" y="90" width="240" height="350" fill="hsl(30 35% 66%)"/><rect x="820" y="180" width="320" height="260" fill="hsl(30 40% 72%)"/>
<g fill="hsl(211 21% 53%)"><rect x="100" y="200" width="60" height="70"/><rect x="220" y="200" width="60" height="70"/><rect x="430" y="140" width="60" height="70"/><rect x="530" y="140" width="60" height="70"/><rect x="430" y="260" width="60" height="70"/><rect x="530" y="260" width="60" height="70"/><rect x="870" y="230" width="70" height="70"/><rect x="1010" y="230" width="70" height="70"/></g>
<rect y="420" width="1200" height="60" fill="${fixed ? "hsl(39 11% 76%)" : "hsl(37 11% 59%)"}"/>
<path d="M0 480 H1200 V900 H0Z" fill="${fixed ? "hsl(210 9% 32%)" : "hsl(37 7% 51%)"}"/>
${
  fixed
    ? '<g fill="white"><rect x="40" y="670" width="160" height="18"/><rect x="290" y="670" width="160" height="18"/><rect x="540" y="670" width="160" height="18"/><rect x="790" y="670" width="160" height="18"/><rect x="1040" y="670" width="160" height="18"/></g><rect y="486" width="1200" height="10" fill="white"/><g fill="hsl(131 33% 37%)"><circle cx="740" cy="350" r="70"/><circle cx="700" cy="390" r="50"/><circle cx="785" cy="390" r="52"/></g><rect x="732" y="400" width="18" height="60" fill="hsl(27 39% 30%)"/>'
    : `${hole(220, 620, 110)}${hole(560, 760, 150)}${hole(820, 590, 90)}${hole(1040, 730, 120)}<path d="M0 540 L180 560 L320 530 M420 640 L600 610 L700 660 M900 840 L1080 810 L1200 850" stroke="hsl(35 10% 33%)" stroke-width="7" fill="none"/>`
}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const beforePhoto = { src: road("before"), alt: "Çukurlarla dolu sokak", time: new Date(2026, 10, 24) };
const afterPhoto = { src: road("after"), alt: "Asfaltı yenilenmiş sokak", time: new Date(2026, 11, 8) };

export function FieldWorkPage() {
  const [answers, setAnswers] = useState<InspectionAnswers>(startAnswers);
  const [queue, setQueue] = useState(queueStart);
  const [connection, setConnection] = useState<"on" | "off">("on");
  const [stops, setStops] = useState(routeStart);
  const online = connection === "on";

  const patchQueue = (ids: string[], change: Partial<SyncQueueItem>) =>
    setQueue((list) => list.map((item) => (ids.includes(item.id) ? { ...item, ...change } : item)));
  // A stand-in for the application's upload.
  const send = (ids: string[]) => {
    patchQueue(ids, { status: "sending", progress: 15, error: undefined });
    window.setTimeout(() => patchQueue(ids, { progress: 70 }), 700);
    window.setTimeout(() => patchQueue(ids, { status: "sent", progress: undefined }), 1500);
  };
  const sendAll = () =>
    send(queue.filter((i) => i.status === "waiting" || i.status === "failed").map((i) => i.id));
  const remove = (item: SyncQueueItem) => setQueue((list) => list.filter((i) => i.id !== item.id));

  return (
    <Page
      title="Saha ve denetim"
      description={
        <>
          Sahada telefonla çalışan ekipler için: <code className="font-mono">InspectionChecklist</code>{" "}
          denetim formu, <code className="font-mono">SyncQueue</code> çevrimdışı biriken kayıtlar,{" "}
          <code className="font-mono">RouteList</code> günün durakları ve{" "}
          <code className="font-mono">BeforeAfter</code> işin öncesi ve sonrası.
        </>
      }
    >
      <Demo
        title="Denetim listesi"
        description="Her madde tek dokunuşla yanıtlanır. “Uygun değil” deyince altında not ve kamera açılır. “Denetimi tamamla” eksik varsa kaydetmez, eksikleri işaretler ve ilkine gider. Telefonda yanıtlar üç büyük kutudur; ilerleme ve düğmeler ekranın altında kalır."
        className="grid w-full"
        code={`const items: InspectionChecklistItem[] = [
  { id: "tup", section: "Yangın güvenliği", title: "Yangın tüpleri dolu ve süresi geçmemiş",
    critical: true, noteOnFail: true, photoOnFail: true },
  …
];

<InspectionChecklist
  items={items}
  value={answers}
  onValueChange={setAnswers}
  photoNote="Denetim 2026/118"
  onComplete={(summary) => save(answers, summary)}
  actions={<Button variant="outline" onClick={saveDraft}>Taslağı kaydet</Button>}
/>`}
      >
        <InspectionChecklist
          items={items}
          value={answers}
          onValueChange={setAnswers}
          photoNote="Denetim 2026/118"
          onComplete={(s) => toast.success(`Denetim kaydedildi: ${s.pass} uygun, ${s.fail} uygun değil`)}
          actions={
            <Button variant="outline" onClick={() => toast.success("Taslak kaydedildi")}>
              Taslağı kaydet
            </Button>
          }
        />
      </Demo>

      <Demo
        title="Tamamlanmış denetim"
        description="readOnly aynı listeyi yalnızca okumak için gösterir: sonuçlar, notlar ve büyütülebilen fotoğraflar."
        className="grid w-full"
        code={`<InspectionChecklist items={items} value={answers} readOnly />`}
      >
        <InspectionChecklist items={items} value={finished} readOnly />
      </Demo>

      <Demo
        title="Gönderim kuyruğu"
        description="İnternet yokken cihazda biriken kayıtlar. Gönderilemeyenler nedeniyle birlikte en üsttedir. Gönderilmemiş bir kaydı silmek onay ister, çünkü başka yerde kopyası yoktur. Bağlantıyı kapatıp deneyin."
        className="grid w-full max-w-2xl gap-4"
        code={`<SyncQueue
  items={queue}
  onSendAll={sendAll}
  onRetry={(item) => send([item.id])}
  onRemove={remove}
  onOpen={(item) => navigate(item.id)}
/>`}
      >
        <Segmented
          label="Bağlantı"
          value={connection}
          onValueChange={setConnection}
          options={[
            { value: "on", label: "Çevrimiçi" },
            { value: "off", label: "Çevrimdışı" },
          ]}
          className="w-full sm:w-64"
        />
        <SyncQueue
          items={queue}
          online={online}
          onSendAll={sendAll}
          onRetry={(item) => send([item.id])}
          onRemove={remove}
          onOpen={(item) => toast.info(`${item.title} açıldı`)}
          className="overflow-hidden rounded-lg border bg-card"
        />
      </Demo>

      <Demo
        title="Uygulama çubuğunda kuyruk düğmesi"
        description="Bulutun biçimi durumu, sayı gönderilmeyen kayıtları söyler; biri gönderilemediyse sayı kırmızıdır. Masaüstünde açılır pencere, telefonda alttan sayfa açar."
        code={`<AppShellActions>
  <SyncQueueButton items={queue} onSendAll={sendAll} onRetry={retry} onRemove={remove} />
</AppShellActions>`}
      >
        <div className="flex w-full items-center justify-between gap-3 rounded-lg border bg-card px-4 py-2">
          <span className="font-semibold text-sm text-strong">Zabıta saha</span>
          <SyncQueueButton
            items={queue}
            online={online}
            onSendAll={sendAll}
            onRetry={(item) => send([item.id])}
            onRemove={remove}
          />
        </div>
      </Demo>

      <Demo
        title="Rota listesi"
        description="Sıradaki durak açıktır ve büyük düğmeler taşır; başka bir durağa dokununca o açılır. “Atla” nedenini sorar, biten duraklar üstte katlanır ve geri alınabilir. “Sırayı düzenle” bekleyen durakları yukarı aşağı taşır."
        className="grid w-full max-w-2xl"
        code={`<RouteList
  stops={stops}
  onStatusChange={(stop, status, reason) => update(stop.id, status, reason)}
  onReorder={setStops}
  skipReasons={["Adres kapalı", "Araç giremedi", "Konteyner boş"]}
/>`}
      >
        <RouteList
          stops={stops}
          onStatusChange={(stop, status, reason) =>
            setStops((list) =>
              list.map((s) =>
                s.id === stop.id
                  ? {
                      ...s,
                      status,
                      note: status === "done" ? undefined : (reason ?? routeNote(s.id)),
                      finishedAt: status === "pending" ? undefined : new Date(),
                    }
                  : s,
              ),
            )
          }
          onReorder={setStops}
          skipReasons={["Adres kapalı", "Araç giremedi", "Konteyner boş"]}
        />
      </Demo>

      <Demo
        title="Önce ve sonra"
        description="Çizgiyi sürükleyin ya da fotoğrafa dokunun; klavyede ok tuşları çalışır. Telefonda parmakla yukarı aşağı kaydırınca sayfa kayar. Sağ alttaki düğme fotoğrafları tam ekranda açar."
        className="grid w-full max-w-2xl"
        code={`<BeforeAfter
  before={{ src: before, alt: "Çukurlarla dolu sokak", time: start }}
  after={{ src: after, alt: "Asfaltı yenilenmiş sokak", time: end }}
/>`}
      >
        <BeforeAfter before={beforePhoto} after={afterPhoto} ratio={16 / 10} />
      </Demo>

      <Demo
        title="Yan yana ve eksik fotoğraf"
        description="view=“side” farklı açılardan çekilen fotoğraflar ve çıktı içindir; dar alanda alt alta dizilir. İş bitmeden sonraki fotoğrafın yeri boş durur."
        className="grid w-full gap-6"
        code={`<BeforeAfter view="side" before={before} after={after} />

<BeforeAfter
  before={before}
  placeholder={<Button size="sm" variant="outline"><CameraIcon />Fotoğraf çek</Button>}
/>`}
      >
        <BeforeAfter view="side" before={beforePhoto} after={afterPhoto} className="max-w-3xl" />
        <BeforeAfter
          before={beforePhoto}
          className="max-w-3xl"
          placeholder={
            <Button size="sm" variant="outline" onClick={() => toast.info("Kamera açılır")}>
              <CameraIcon />
              Fotoğraf çek
            </Button>
          }
        />
      </Demo>
    </Page>
  );
}

const routeNote = (id: string) => routeStart.find((s) => s.id === id && s.status === "pending")?.note;
