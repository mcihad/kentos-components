import { AuditList, type AuditRevertRequest, AuditViewer } from "@kentos/components/common/audit-log";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@kentos/components/common/drawer";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@kentos/components/common/resizable";
import { type AuditEntry, diffRecords } from "@kentos/components/lib/audit";
import { useIsMobile } from "@kentos/components/lib/use-mobile";
import { Label } from "@kentos/components/ui/label";
import { Switch } from "@kentos/components/ui/switch";
import { useId, useRef, useState } from "react";
import { Demo, Page } from "../demo";

const started = Date.now();
const ago = (minutes: number) => new Date(started - minutes * 60_000);
const day = 24 * 60;

const ayse = { name: "Ayşe Yılmaz", id: "USR-014", role: "İmar şefi", email: "ayse.yilmaz@bursa.bel.tr" };
const mehmet = {
  name: "Mehmet Kaya",
  id: "USR-031",
  role: "Gelir uzmanı",
  email: "mehmet.kaya@bursa.bel.tr",
};
const zeynep = {
  name: "Zeynep Demir",
  id: "USR-052",
  role: "Emlak memuru",
  email: "zeynep.demir@bursa.bel.tr",
};

const web = (n: number) => ({
  channel: "Web arayüzü",
  ip: `10.24.8.${n}`,
  userAgent: "Chrome 141 · macOS",
  requestId: `req_${(918273 + n * 7919).toString(16)}`,
  sessionId: `ses_${(5521 + n * 131).toString(16)}`,
});

const permit = { type: "permit", typeLabel: "Yapı ruhsatı", id: "RU-2026-0142", label: "Çınar Apartmanı" };
const tariff = { type: "tariff", typeLabel: "Ecrimisil tarifesi", id: "TRF-07", label: "Ticari kullanım" };
const parcel = { type: "parcel", typeLabel: "Taşınmaz", id: "TŞ-1024", label: "1024 ada 7 parsel" };

const money = { label: "Birim bedel", kind: "money" as const };

// A cadastre import that rewrites a few hundred columns of one record.
const sections = ["Kimlik", "Adres", "Kadastro", "İmar durumu", "Yapı", "Mali bilgiler"];
const columnNames = ["alanı", "kodu", "durumu", "tarihi", "tutarı", "açıklaması", "sayısı", "oranı"];

function cadastreImport(): AuditEntry["changes"] {
  return Array.from({ length: 240 }, (_, i) => {
    const group = sections[i % sections.length] as string;
    const name = columnNames[i % columnNames.length] as string;
    const base = {
      field: `kol_${String(i + 1).padStart(3, "0")}`,
      label: `${group} ${name} ${i + 1}`,
      group,
    };
    if (i % 11 === 3) return { ...base, before: null, after: `Yeni değer ${i}` };
    if (i % 17 === 5) return { ...base, before: `Eski değer ${i}`, after: null };
    if (name === "tutarı")
      return { ...base, kind: "money" as const, before: 1000 + i * 37, after: 1180 + i * 41 };
    if (name === "sayısı") return { ...base, kind: "number" as const, before: i, after: i + 3 };
    if (name === "açıklaması")
      return {
        ...base,
        before: `Parsel sınırı ${i} numaralı ölçü krokisine göre işlenmiştir.`,
        after: `Parsel sınırı ${i} numaralı yeni ölçü krokisine göre düzeltilmiştir.`,
      };
    return { ...base, before: `K-${1200 + i}`, after: `K-${4200 + i}` };
  });
}

const initial: AuditEntry[] = [
  {
    id: "AUD-10492",
    at: ago(18),
    action: "update",
    entity: permit,
    actor: ayse,
    reason: "Mimari proje revizyonu onaylandı.",
    source: web(21),
    version: { from: 6, to: 7 },
    changes: diffRecords(
      {
        status: "İncelemede",
        area: 2410,
        fee: 124500,
        note: "Zemin kat ticari, üst katlar konut olarak planlanmıştır.",
        approvedAt: null,
      },
      {
        status: "Onaylandı",
        area: 2684,
        fee: 139050,
        note: "Zemin ve birinci kat ticari, üst katlar konut olarak planlanmıştır.",
        approvedAt: ago(18),
      },
      {
        status: { label: "Durum", kind: "status" },
        area: { label: "İnşaat alanı (m²)", kind: "number" },
        fee: { label: "Ruhsat harcı", kind: "money" },
        note: { label: "Açıklama" },
        approvedAt: { label: "Onay zamanı", kind: "date" },
      },
    ),
    metadata: { "Evrak sayısı": "E-45123-2026", "E-imzalı": true },
  },
  {
    id: "AUD-10491",
    at: ago(64),
    action: "create",
    entity: { type: "accrual", typeLabel: "Ecrimisil tahakkuku", id: "ECR-2026-0871", label: "Kemal Aksoy" },
    actor: mehmet,
    source: web(44),
    changes: diffRecords(
      null,
      { status: "Taslak", amount: 52500, period: "2026", due: new Date("2027-01-31T00:00:00Z") },
      {
        status: { label: "Durum", kind: "status" },
        amount: { label: "Tutar", kind: "money" },
        period: { label: "Dönem" },
        due: { label: "Son ödeme", kind: "date" },
      },
    ),
  },
  {
    id: "AUD-10490",
    at: ago(126),
    action: "update",
    entity: parcel,
    actor: zeynep,
    source: web(63),
    changes: [
      { field: "owner", label: "Malik", before: "Hasan Öz", after: "Öz Yapı Ltd. Şti." },
      {
        field: "nationalId",
        label: "T.C. kimlik no",
        before: "12345678901",
        after: "98765432109",
        sensitive: true,
      },
      { field: "usage", label: "Kullanım", before: "Arsa", after: "Ticari", kind: "status" },
    ],
  },
  {
    id: "AUD-10489",
    at: ago(190),
    action: "update",
    entity: {
      type: "accrual",
      typeLabel: "Ecrimisil tahakkuku",
      id: "ECR-2026-0794",
      label: "Nehir Gıda A.Ş.",
    },
    actor: null,
    status: "failed",
    error: "Gelir sistemi 30 saniyede yanıt vermedi; tahakkuk güncellenmedi.",
    source: { channel: "Zamanlanmış görev", requestId: "job_20261204_0300" },
    changes: [{ field: "interest", label: "Gecikme faizi", before: 0, after: 1842.5, kind: "money" }],
  },
  {
    id: "AUD-10488",
    at: ago(260),
    action: "update",
    entity: { type: "parcel", typeLabel: "Taşınmaz", id: "TŞ-1025", label: "1024 ada 8 parsel" },
    actor: null,
    reason: "Kadastro verisinin toplu aktarımı.",
    source: { channel: "Toplu aktarım", requestId: "imp_20261204_1100" },
    changes: cadastreImport(),
  },
  {
    id: "AUD-10487",
    at: ago(day + 95),
    action: "update",
    entity: tariff,
    actor: mehmet,
    reason: "Meclis kararı 2026/311.",
    source: web(44),
    changes: [{ field: "unitPrice", ...money, before: 45, after: 48.5 }],
  },
  {
    id: "AUD-10486",
    at: ago(day + 240),
    action: "delete",
    entity: { type: "tender", typeLabel: "İhale dosyası", id: "IHL-2026-019", label: "Park bakım hizmeti" },
    actor: ayse,
    reason: "Mükerrer açılmış dosya.",
    source: web(21),
    changes: [
      { field: "title", label: "Konu", before: "Park bakım hizmeti", after: null },
      { field: "estimate", label: "Yaklaşık maliyet", before: 1_850_000, after: null, kind: "money" },
    ],
  },
  {
    id: "AUD-10485",
    at: ago(day + 300),
    action: "export",
    entity: { type: "report", typeLabel: "Rapor", id: "RPR-11", label: "Aylık tahsilat" },
    actor: mehmet,
    source: web(44),
    metadata: { Biçim: "XLSX", "Satır sayısı": 1284 },
  },
  {
    id: "AUD-10480",
    at: ago(3 * day + 40),
    action: "update",
    entity: tariff,
    actor: zeynep,
    reason: "Yıl içi düzeltme.",
    source: web(63),
    changes: [{ field: "unitPrice", ...money, before: 42, after: 45 }],
  },
  {
    id: "AUD-10475",
    at: ago(3 * day + 180),
    action: "revert",
    entity: permit,
    actor: ayse,
    reason: "Yanlış parsele işlenmişti.",
    reverts: "AUD-10470",
    source: web(21),
    changes: [{ field: "area", label: "İnşaat alanı (m²)", before: 3120, after: 2410, kind: "number" }],
  },
  {
    id: "AUD-10470",
    at: ago(3 * day + 210),
    action: "update",
    entity: permit,
    actor: zeynep,
    revertedBy: "AUD-10475",
    source: web(63),
    changes: [{ field: "area", label: "İnşaat alanı (m²)", before: 2410, after: 3120, kind: "number" }],
  },
];

// The application's own actions need a Turkish name.
const labels = { actions: { export: "Dışa aktarma" } };

/** What an application does on revert: undo it on the server, then record that as a new entry. */
function useDemoLog(failing: boolean) {
  const [entries, setEntries] = useState(initial);
  const next = useRef(10493);
  const revert = (entry: AuditEntry, { reason, plan }: AuditRevertRequest) =>
    new Promise<void>((resolve, reject) => {
      setTimeout(() => {
        if (failing) {
          reject(new Error("Sunucuya ulaşılamadı. Biraz sonra yeniden deneyin."));
          return;
        }
        const id = `AUD-${next.current++}`;
        const undo: AuditEntry = {
          id,
          at: new Date(),
          action: plan.effect === "values" ? "revert" : plan.effect,
          entity: entry.entity,
          actor: ayse,
          reason,
          reverts: entry.id,
          source: web(21),
          changes: plan.changes.map(({ change, from, to }) => ({ ...change, before: from, after: to })),
        };
        setEntries((list) => [undo, ...list.map((e) => (e.id === entry.id ? { ...e, revertedBy: id } : e))]);
        resolve();
      }, 900);
    });
  return { entries, revert };
}

function Explorer() {
  const [failing, setFailing] = useState(false);
  const { entries, revert } = useDemoLog(failing);
  const phone = useIsMobile();
  const [selected, setSelected] = useState<string | null>(null);
  const failId = useId();
  // On a desktop a record is open from the start; a phone opens one on tap.
  const shown = selected ?? (phone ? null : (initial[0]?.id ?? null));
  const entry = entries.find((e) => e.id === shown) ?? null;
  const list = (
    <AuditList
      labels={labels}
      entries={entries}
      value={shown}
      onValueChange={setSelected}
      onRevert={revert}
      className="h-full"
    />
  );
  const viewer = (
    <AuditViewer
      labels={labels}
      entry={entry}
      history={entries}
      onRevert={revert}
      onSelect={setSelected}
      className="h-full flex-1"
    />
  );
  return (
    <div className="w-full min-w-0">
      <label htmlFor={failId} className="flex min-h-11 items-center gap-3 border-b px-4 py-1.5 text-sm">
        <Switch id={failId} checked={failing} onCheckedChange={setFailing} />
        <Label asChild>
          <span>Geri alma hata versin (hata durumunu görmek için)</span>
        </Label>
      </label>
      {phone ? (
        <>
          <div className="h-[34rem]">{list}</div>
          <Drawer open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
            <DrawerContent side="bottom" className="h-[88dvh]" aria-describedby={undefined}>
              <DrawerHeader>
                <DrawerTitle>Kayıt ayrıntısı</DrawerTitle>
              </DrawerHeader>
              {viewer}
            </DrawerContent>
          </Drawer>
        </>
      ) : (
        <ResizablePanelGroup direction="horizontal" storageKey="kentos-showcase-audit" className="h-[46rem]">
          <ResizablePanel defaultSize={42} minSize={32}>
            {list}
          </ResizablePanel>
          <ResizableHandle withGrip />
          <ResizablePanel minSize={38}>{viewer}</ResizablePanel>
        </ResizablePanelGroup>
      )}
    </div>
  );
}

function RecordHistory() {
  const { entries, revert } = useDemoLog(false);
  return (
    <div className="card w-full max-w-xl overflow-hidden">
      <AuditList
        entries={entries.filter((e) => e.entity.id === permit.id)}
        onRevert={revert}
        requireReason
        toolbar={false}
      />
    </div>
  );
}

const explorerCode = `<AuditList entries={entries} value={id} onValueChange={setId} onRevert={revert} />
<AuditViewer entry={selected} history={entries} onRevert={revert} onSelect={setId} />

// Geri alma uygulamanındır: sunucuda geri alır, bunu yeni bir kayıt olarak ekler.
async function revert(entry, { reason, plan }) {
  const undo = await api.revert(entry.id, reason);
  setEntries((list) => [undo, ...list.map((e) => (e.id === entry.id ? { ...e, revertedBy: undo.id } : e))]);
}`;

const parts: [string, string][] = [
  [
    "AuditList",
    "Değişiklikleri güne göre listeler: kim, ne işlem, hangi kayıt, durum geçişi ve değişen alanlar. Arama, işlem süzgeçleri ve geri alma.",
  ],
  [
    "AuditViewer",
    "Tek kaydın tamamı: alan alan önce / sonra, kimlikler, kişi, kaynak, ek bilgiler, ham kayıt ve geri alma.",
  ],
  [
    "lib/audit",
    "Kayıt türleri ve yardımcılar: diffRecords iki anlık görüntüden değişiklik çıkarır, revertPlan neyin geri döneceğini ve sonraki çakışmaları hesaplar.",
  ],
];

/** The audit log: the list, the viewer and reverting. */
export function AuditPage() {
  return (
    <Page
      title="Denetim kaydı"
      description="Verilerdeki değişikliklerin geçmişi: liste, ayrıntı görünümü ve geri alma. Bileşenler veriyi değiştirmez; ne olacağını gösterir, onay alır ve uygulamayı çağırır."
    >
      <Demo
        title="Liste ve ayrıntı"
        description="AUD-10480'i geri almayı deneyin: aynı tarife sonradan yine değiştiği için uyarı çıkar. Geri alınan kayıt işaretlenir, geri alma yeni bir kayıt olur ve o da geri alınabilir. AUD-10488 240 kolonlu bir kayıttır: değişiklikler gruplara ayrılır, aranır ve süzülür. Telefonda ayrıntı alttan açılan çekmecededir."
        className="block p-0 md:p-0"
        code={explorerCode}
      >
        <Explorer />
      </Demo>
      <Demo
        title="Tek kaydın geçmişi"
        description="Araç çubuğu olmadan, bir kaydın sayfasına konacak hâli. requireReason geri alırken gerekçe ister."
        code={`<AuditList entries={recordHistory} onRevert={revert} requireReason toolbar={false} />`}
      >
        <RecordHistory />
      </Demo>
      <Demo
        title="Yükleniyor ve boş"
        description="Veri gelirken satır biçiminde iskelet, kayıt yokken açıklama."
        code={`<AuditList entries={[]} loading toolbar={false} />
<AuditList entries={[]} toolbar={false} />`}
      >
        <div className="grid w-full gap-3 md:grid-cols-2">
          <div className="card overflow-hidden">
            <AuditList entries={[]} loading toolbar={false} />
          </div>
          <div className="card overflow-hidden">
            <AuditList entries={[]} toolbar={false} />
          </div>
        </div>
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
          İçe aktarma: <code>@kentos/components/common/audit-log</code> ve{" "}
          <code>@kentos/components/lib/audit</code>.
        </p>
      </section>
    </Page>
  );
}
