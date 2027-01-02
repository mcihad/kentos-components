import { type DataColumn, DataTable, type SortState } from "@kentos/components/common/data-table";
import { ConfirmDialog } from "@kentos/components/common/dialogs";
import { SearchInput } from "@kentos/components/common/input-group";
import { MarkedText } from "@kentos/components/common/marked-text";
import { Pagination } from "@kentos/components/common/pagination";
import { PermissionMatrix } from "@kentos/components/common/permission-matrix";
import { EmptyState } from "@kentos/components/common/states";
import type { TableExportLoad } from "@kentos/components/common/table-export";
import { formatNumber, formatPercent, formatRelative } from "@kentos/components/lib/format";
import { formatMoney } from "@kentos/components/lib/money";
import type { Permission, PermissionRole } from "@kentos/components/lib/permissions";
import { foldText } from "@kentos/components/lib/search";
import { hasAppleKeys } from "@kentos/components/lib/shortcut";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@kentos/components/ui/card";
import { CheckCheckIcon, SearchXIcon, Undo2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

type Project = {
  id: string;
  name: string;
  platform: string;
  events: number;
  errors: number;
  lastEvent: Date;
  owner: string;
};

const platforms = [".NET", "JavaScript", "Android", "iOS", "Go", "Python"];
const names = [
  "e-Belediye",
  "Su faturası",
  "Kent kart",
  "Ruhsat başvuru",
  "Mezarlık bilgi",
  "Zabıta mobil",
  "İmar durumu",
  "Çağrı merkezi",
  "Otopark",
  "Encümen",
  "Emlak vergisi",
  "Nikâh randevu",
];
const owners = ["Ayşe Yılmaz", "Mehmet Kaya", "Zeynep Demir", "Can Öztürk"];
const now = new Date("2026-11-26T09:00:00Z");

// A stable fake data set: 60 projects.
const all: Project[] = Array.from({ length: 60 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `${names[i % names.length]}${i >= names.length ? ` ${Math.floor(i / names.length) + 1}` : ""}`,
  platform: platforms[(i * 7) % platforms.length] ?? ".NET",
  events: ((i * 7919) % 48000) + 120,
  errors: (i * 37) % 53,
  lastEvent: new Date(now.getTime() - ((i * 977) % 7200) * 60_000),
  owner: owners[i % owners.length] ?? "",
}));

const columns: DataColumn<Project>[] = [
  { id: "name", header: "Proje", value: (p) => p.name, sortable: true, hideable: false, mobile: "title" },
  { id: "platform", header: "Platform", value: (p) => p.platform, sortable: true },
  {
    id: "errors",
    header: "Açık hata",
    value: (p) => p.errors,
    sortable: true,
    align: "end",
    cell: (p) =>
      p.errors > 30 ? (
        <Badge variant="danger" size="sm">
          {p.errors}
        </Badge>
      ) : (
        formatNumber(p.errors)
      ),
  },
  {
    id: "events",
    header: "Olay (24 sa)",
    value: (p) => p.events,
    sortable: true,
    align: "end",
    cell: (p) => formatNumber(p.events),
  },
  {
    id: "lastEvent",
    header: "Son olay",
    value: (p) => p.lastEvent,
    sortable: true,
    align: "end",
    cell: (p) => formatRelative(p.lastEvent, now.getTime()),
  },
  { id: "owner", header: "Sorumlu", value: (p) => p.owner, sortable: true, hidden: true },
];

// Phone roles: the title with a badge beside it, a muted line under it, one
// labelled detail and the row's button at the bottom.
const phoneColumns: DataColumn<Project>[] = [
  { id: "name", header: "Proje", value: (p) => p.name, mobile: "title" },
  { id: "platform", header: "Platform", value: (p) => p.platform, mobile: "subtitle" },
  {
    id: "errors",
    header: "Açık hata",
    value: (p) => p.errors,
    align: "end",
    mobile: "trailing",
    cell: (p) => (
      <Badge variant={p.errors > 30 ? "danger" : "neutral"} size="sm">
        {formatNumber(p.errors)} hata
      </Badge>
    ),
  },
  {
    id: "lastEvent",
    header: "Son olay",
    value: (p) => p.lastEvent,
    align: "end",
    cell: (p) => formatRelative(p.lastEvent, now.getTime()),
  },
  {
    id: "actions",
    header: "İşlemler",
    mobile: "actions",
    hideable: false,
    cell: (p) => (
      <Button size="sm" variant="outline" onClick={() => toast.success(`${p.name} arşivlendi`)}>
        Arşivle
      </Button>
    ),
  },
];

// A fake server: sorts and pages after a short delay, like an API would.
function fetchPage(page: number, size: number, sort: SortState): Promise<{ rows: Project[]; total: number }> {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      const col = columns.find((c) => c.id === sort?.id);
      const rows = [...all];
      if (sort && col?.value) {
        const get = col.value;
        rows.sort((a, b) => {
          const x = get(a);
          const y = get(b);
          const r =
            x instanceof Date && y instanceof Date
              ? x.getTime() - y.getTime()
              : typeof x === "number" && typeof y === "number"
                ? x - y
                : String(x).localeCompare(String(y), "tr", { numeric: true });
          return sort.desc ? -r : r;
        });
      }
      resolve({ rows: rows.slice((page - 1) * size, page * size), total: rows.length });
    }, 650);
  });
}

// All pages one after another, as an application loads them from its API for a file.
async function fetchAll(sort: SortState, { signal, onProgress }: TableExportLoad): Promise<Project[]> {
  const rows: Project[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 1; rows.length < total; page++) {
    const next = await fetchPage(page, 20, sort);
    signal.throwIfAborted();
    rows.push(...next.rows);
    total = next.total;
    onProgress(rows.length, total);
  }
  return rows;
}

// Citizens' requests, whose texts are longer than any column.
type Payment = {
  id: string;
  firm: string;
  work: string;
  period: string;
  amount: number;
  state: "waiting" | "approved" | "returned";
};

const paymentStates = {
  waiting: { label: "Onay bekliyor", variant: "warning" },
  approved: { label: "Onaylandı", variant: "success" },
  returned: { label: "İade edildi", variant: "neutral" },
} as const;

const works = [
  ["Yıldız Altyapı", "Yağmur suyu hattı"],
  ["Ege Peyzaj", "Park bakımı"],
  ["Kuzey Asfalt", "Yol kaplama"],
  ["Demir Yapı", "Hizmet binası onarımı"],
  ["Mavi Temizlik", "Cadde ve sokak temizliği"],
  ["Anka Elektrik", "Aydınlatma direkleri"],
] as const;
const periods = ["Kasım 2026", "Ekim 2026", "Eylül 2026"];

// 18 progress payments of contractors: 6 firms, 3 months.
const payments: Payment[] = periods.flatMap((period, month) =>
  works.map(([firm, work], i) => ({
    id: `HK-${118 - month * works.length - i}`,
    firm,
    work,
    period,
    amount: ((i + 3) * 41_270 + month * 18_415) * 2.5,
    state: month === 2 || (i + month) % 3 === 2 ? "approved" : "waiting",
  })),
);

const paymentColumns: DataColumn<Payment>[] = [
  { id: "id", header: "Hakediş", value: (p) => p.id, sortable: true, mobile: "subtitle" },
  { id: "firm", header: "Firma", value: (p) => p.firm, sortable: true, mobile: "title" },
  { id: "work", header: "İş", value: (p) => p.work, mobile: "subtitle" },
  { id: "period", header: "Dönem", value: (p) => p.period },
  {
    id: "amount",
    header: "Tutar",
    value: (p) => p.amount,
    sortable: true,
    align: "end",
    cell: (p) => formatMoney(p.amount),
  },
  {
    id: "state",
    header: "Durum",
    value: (p) => paymentStates[p.state].label,
    mobile: "trailing",
    cell: (p) => (
      <Badge variant={paymentStates[p.state].variant} size="sm">
        {paymentStates[p.state].label}
      </Badge>
    ),
  },
];

function PaymentApproval() {
  const [rows, setRows] = useState(payments);
  const [checked, setChecked] = useState<string[]>([]);
  const [returning, setReturning] = useState(false);
  const chosen = rows.filter((p) => checked.includes(p.id));
  const close = (state: Payment["state"], message: string) => {
    setRows((all) => all.map((p) => (checked.includes(p.id) ? { ...p, state } : p)));
    setChecked([]);
    toast.success(message);
  };
  return (
    <>
      <DataTable
        caption="Hakedişler"
        columns={paymentColumns}
        rows={rows}
        getRowId={(p) => p.id}
        itemLabel="hakediş"
        pageSize={8}
        flush
        checkable={(p) => p.state === "waiting"}
        checked={checked}
        onCheckedChange={setChecked}
        onRowClick={(p) => toast(`${p.id} açıldı`)}
        bulkActions={
          <>
            <span className="mr-auto text-muted-foreground md:mr-1">
              <span className="max-md:sr-only">Tutar </span>
              <b className="font-semibold text-strong tabular">
                {formatMoney(chosen.reduce((sum, p) => sum + p.amount, 0))}
              </b>
            </span>
            <Button variant="outline" size="sm" onClick={() => setReturning(true)}>
              <Undo2Icon />
              İade et
            </Button>
            <Button size="sm" onClick={() => close("approved", `${chosen.length} hakediş onaylandı`)}>
              <CheckCheckIcon />
              Onayla
            </Button>
          </>
        }
      />
      {/* Outside the bar, which goes as soon as nothing is checked: the dialog closes softly. */}
      <ConfirmDialog
        open={returning}
        onOpenChange={setReturning}
        tone="warning"
        title={`${chosen.length} hakediş iade edilsin mi?`}
        description="Hakedişler yüklenicilerine geri gider ve onay bekleyenlerin arasından çıkar."
        confirmLabel="İade et"
        onConfirm={() => close("returned", `${chosen.length} hakediş iade edildi`)}
      />
    </>
  );
}

type BudgetLine = { code: string; name: string; granted: number; spent: number };

// A municipality's spending by its economic classification.
const budget: BudgetLine[] = [
  { code: "01", name: "Personel giderleri", granted: 184_500_000, spent: 162_340_118.4 },
  { code: "02", name: "Sosyal güvenlik devlet primi", granted: 31_200_000, spent: 27_118_902.15 },
  { code: "03", name: "Mal ve hizmet alımları", granted: 412_750_000, spent: 389_902_447.9 },
  { code: "04", name: "Faiz giderleri", granted: 18_000_000, spent: 11_406_300 },
  { code: "05", name: "Cari transferler", granted: 42_600_000, spent: 35_880_215.5 },
  { code: "06", name: "Sermaye giderleri", granted: 236_900_000, spent: 141_275_660.25 },
  { code: "09", name: "Yedek ödenekler", granted: 46_250_000, spent: 0 },
];
const sumOf = (lines: readonly BudgetLine[], amount: (line: BudgetLine) => number) =>
  lines.reduce((sum, line) => sum + amount(line), 0);

const budgetColumns: DataColumn<BudgetLine>[] = [
  { id: "name", header: "Gider türü", value: (b) => b.name, mobile: "title" },
  { id: "code", header: "Kod", value: (b) => b.code, mobile: "subtitle" },
  {
    id: "granted",
    header: "Ödenek",
    value: (b) => b.granted,
    align: "end",
    cell: (b) => formatMoney(b.granted),
    total: (lines) => formatMoney(sumOf(lines, (b) => b.granted)),
  },
  {
    id: "spent",
    header: "Harcanan",
    value: (b) => b.spent,
    align: "end",
    cell: (b) => formatMoney(b.spent),
    total: (lines) => formatMoney(sumOf(lines, (b) => b.spent)),
  },
  {
    id: "left",
    header: "Kalan",
    value: (b) => b.granted - b.spent,
    align: "end",
    cell: (b) => formatMoney(b.granted - b.spent),
    total: (lines) => formatMoney(sumOf(lines, (b) => b.granted - b.spent)),
  },
  {
    id: "share",
    header: "Gerçekleşme",
    value: (b) => b.spent / b.granted,
    align: "end",
    cell: (b) => formatPercent(b.spent / b.granted),
    total: (lines) => formatPercent(sumOf(lines, (b) => b.spent) / sumOf(lines, (b) => b.granted)),
  },
];

type Ask = { id: string; subject: string; text: string; unit: string; at: Date };
const asks: Ask[] = [
  {
    id: "2026-1184",
    subject: "Yağmur suyu ızgarasının tıkanması nedeniyle caddede su birikmesi",
    text: "Dün akşamki yağıştan sonra okulun önündeki ızgara yine tıkandı; su kaldırıma kadar çıkıyor ve çocuklar yola inmek zorunda kalıyor. Geçen kış da iki kez temizlenmişti, kalıcı bir çözüm istiyoruz.",
    unit: "Fen İşleri Müdürlüğü",
    at: new Date("2026-11-25T16:42:00Z"),
  },
  {
    id: "2026-1179",
    subject: "Sokak lambası",
    text: "Lamba yanmıyor.",
    unit: "Park ve Bahçeler Müdürlüğü",
    at: new Date("2026-11-25T08:15:00Z"),
  },
  {
    id: "2026-1163",
    subject: "Pazar yerinde tezgâhların yaya geçidini kapatması ve gürültü şikâyeti",
    text: "Salı günleri kurulan pazarda tezgâhlar yaya geçidini kapatıyor. Tekerlekli sandalyeyle geçmek mümkün değil; ayrıca sabah beşten itibaren megafonla satış yapılıyor.",
    unit: "Zabıta Müdürlüğü",
    at: new Date("2026-11-24T11:03:00Z"),
  },
];
const askColumns: DataColumn<Ask>[] = [
  { id: "id", header: "Başvuru no", value: (a) => a.id, hideable: false, mobile: "trailing" },
  { id: "subject", header: "Konu", value: (a) => a.subject, mobile: "title" },
  { id: "text", header: "Açıklama", value: (a) => a.text, mobile: "subtitle" },
  { id: "unit", header: "Birim", value: (a) => a.unit },
  {
    id: "at",
    header: "Tarih",
    value: (a) => a.at,
    align: "end",
    cell: (a) => formatRelative(a.at, now.getTime()),
  },
];

// A land registry extract: 120 parcels × 26 fields, wider than any screen.
type Parcel = Record<string, string | number> & { id: string };
const districts = ["Nilüfer", "Osmangazi", "Yıldırım", "Mudanya", "Gemlik"];
const quarters = ["Beşevler", "Görükle", "Özlüce", "Ertuğrul", "İhsaniye", "Üçevler"];
const kinds = ["Arsa", "Konut", "Tarla", "Dükkân", "Bahçe"];
const zoning = ["Konut alanı", "Ticaret alanı", "Park", "Eğitim alanı", "Tarım alanı"];
const holders = ["Ayşe Yılmaz", "Mehmet Kaya", "Zeynep Demir", "Can Öztürk", "Hazine", "Belediye"];
const pick = (list: string[], n: number) => list[n % list.length] ?? "";
const parcels: Parcel[] = Array.from({ length: 120 }, (_, i) => ({
  id: `t${i + 1}`,
  ref: `${1200 + ((i * 37) % 800)}/${(i % 24) + 1}`,
  district: pick(districts, i * 3),
  quarter: pick(quarters, i * 5),
  sheet: `H22-C${(i % 9) + 1}`,
  kind: pick(kinds, i * 7),
  area: 180 + ((i * 7919) % 9200),
  holder: pick(holders, i * 11),
  share: i % 4 === 0 ? "1/2" : "Tam",
  zone: pick(zoning, i * 13),
  far: (0.6 + ((i * 17) % 20) / 10).toFixed(2),
  taks: (0.2 + ((i * 7) % 6) / 20).toFixed(2),
  floors: (i % 8) + 1,
  units: (i * 3) % 24,
  value: 1_200_000 + ((i * 104_729) % 38_000_000),
  tax: 3_000 + ((i * 7_727) % 90_000),
  debt: i % 5 === 0 ? (i * 1_913) % 40_000 : 0,
  lastPaid: `2026-${String((i % 11) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
  registered: `${1985 + (i % 40)}-0${(i % 9) + 1}-1${i % 9}`,
  road: i % 3 === 0 ? "Var" : "Yok",
  water: i % 4 === 0 ? "Yok" : "Var",
  sewer: i % 6 === 0 ? "Yok" : "Var",
  licence: i % 7 === 0 ? "Bekliyor" : "Verildi",
  annotation: i % 9 === 0 ? "İpotek" : "—",
  note: i % 10 === 0 ? "Kamulaştırma planında" : "—",
  lat: (40.18 + (i % 50) / 1000).toFixed(4),
  lng: (28.95 + (i % 70) / 1000).toFixed(4),
}));
const money = (n: number | string) => `₺${formatNumber(Number(n))}`;
const text = (id: string, header: string, extra: Partial<DataColumn<Parcel>> = {}): DataColumn<Parcel> => ({
  id,
  header,
  value: (p) => p[id],
  sortable: true,
  ...extra,
});
const amount = (
  id: string,
  header: string,
  format = formatNumber as (n: number) => string,
): DataColumn<Parcel> => text(id, header, { align: "end", cell: (p) => format(Number(p[id])) });
const parcelColumns: DataColumn<Parcel>[] = [
  text("ref", "Ada/parsel", { hideable: false, mobile: "title" }),
  text("district", "İlçe", { mobile: "subtitle", cell: (p) => `${p.district}, ${p.quarter}` }),
  text("quarter", "Mahalle", { mobile: "hidden" }),
  text("sheet", "Pafta"),
  text("kind", "Nitelik", {
    mobile: "trailing",
    cell: (p) => (
      <Badge variant="neutral" size="sm">
        {p.kind}
      </Badge>
    ),
  }),
  amount("area", "Yüzölçümü (m²)"),
  text("holder", "Malik"),
  text("share", "Hisse"),
  text("zone", "İmar durumu"),
  amount("far", "Emsal", (n) => n.toFixed(2)),
  amount("taks", "TAKS", (n) => n.toFixed(2)),
  amount("floors", "Kat"),
  amount("units", "Bağımsız bölüm"),
  amount("value", "Rayiç değer", money),
  amount("tax", "Emlak vergisi", money),
  amount("debt", "Borç", (n) => (n ? money(n) : "—")),
  text("lastPaid", "Son ödeme", { align: "end" }),
  text("registered", "Tescil", { align: "end" }),
  text("road", "Yol"),
  text("water", "Su"),
  text("sewer", "Kanal"),
  text("licence", "İskân"),
  text("annotation", "Şerh"),
  text("note", "Not"),
  text("lat", "Enlem", { align: "end" }),
  text("lng", "Boylam", { align: "end" }),
];

// The first of them, and a button in every row.
const parcelButtons: DataColumn<Parcel>[] = [
  ...parcelColumns.slice(0, 13),
  {
    id: "actions",
    header: "",
    mobile: "actions",
    hideable: false,
    cell: (p) => (
      <Button size="sm" variant="outline" onClick={() => toast(`${p.ref} haritada gösterildi`)}>
        Haritada göster
      </Button>
    ),
  },
];

function ServerTable({ mobile, flush }: { mobile?: boolean; flush?: boolean }) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(10);
  const [sort, setSort] = useState<SortState>({ id: "events", desc: true });
  const [data, setData] = useState<{ rows: Project[]; total: number } | null>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let live = true;
    setBusy(true);
    void fetchPage(page, size, sort).then((d) => {
      if (!live) return;
      setData(d);
      setBusy(false);
    });
    return () => {
      live = false;
    };
  }, [page, size, sort]);
  return (
    <DataTable
      caption="Projeler (sunucu)"
      columns={columns}
      rows={data?.rows ?? []}
      getRowId={(p) => p.id}
      manual
      sort={sort}
      onSortChange={(s) => {
        setSort(s);
        setPage(1);
      }}
      loading={!data}
      refreshing={busy && !!data}
      pagination={{
        page,
        onPageChange: setPage,
        pageSize: size,
        pageSizes: [10, 20, 50],
        onPageSizeChange: (s) => {
          setSize(s);
          setPage(1);
        },
        total: data?.total ?? 0,
      }}
      exportable={{ loadAll: (load) => fetchAll(sort, load), maxRows: 10_000 }}
      itemLabel="proje"
      mobile={mobile}
      flush={flush}
      indicator
      className="w-full"
    />
  );
}

function CursorExample() {
  const [page, setPage] = useState(1);
  return (
    <Pagination page={page} onPageChange={setPage} pageSize={50} hasNextPage={page < 4} className="w-full" />
  );
}

const activityColumns: DataColumn<Project>[] = [
  {
    id: "name",
    header: "Proje",
    value: (p) => p.name,
    hideable: false,
    mobile: "title",
  },
  { id: "platform", header: "Platform", value: (p) => p.platform, hideable: false, mobile: "subtitle" },
  {
    id: "events",
    header: "Olay (24 sa)",
    value: (p) => p.events,
    align: "end",
    hideable: false,
    cell: (p) => formatNumber(p.events),
  },
  {
    id: "open",
    header: "Bildir",
    hideable: false,
    align: "end",
    mobile: "trailing",
    cell: (p) => (
      <Button size="sm" variant="ghost" onClick={() => toast(`${p.owner} bilgilendirildi`)}>
        Bildir
      </Button>
    ),
  },
];

/** A list read by cursor inside a titled card: the table has no frame of its own. */
function CardTable() {
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const more = () => {
    setBusy(true);
    setTimeout(() => {
      setCount((n) => n + 5);
      setBusy(false);
    }, 600);
  };
  return (
    <Card className="w-full max-w-2xl gap-0 overflow-hidden py-0">
      <CardHeader className="border-b py-4">
        <CardTitle>Son hareketler</CardTitle>
        <CardDescription>En son olay gönderen projeler</CardDescription>
        <CardAction>
          <Badge variant="info" size="sm">
            Canlı
          </Badge>
        </CardAction>
      </CardHeader>
      <DataTable
        flush
        caption="Son hareketler"
        columns={activityColumns}
        rows={all.slice(0, count)}
        getRowId={(p) => p.id}
        manual
        itemLabel="proje"
        renderLink={(p, props) => <a href={`#/data-table/${p.id}`} {...props} />}
        onLoadMore={count < 15 ? more : undefined}
        loadingMore={busy}
      />
    </Card>
  );
}

/** The data table and pagination. */
export function DataTablePage() {
  const [q, setQ] = useState("");
  const [state, setState] = useState<"loading" | "empty" | "error">("loading");
  const filtered = useMemo(
    () =>
      all.filter((p) =>
        `${p.name} ${p.platform} ${p.owner}`
          .toLocaleLowerCase("tr")
          .includes(q.trim().toLocaleLowerCase("tr")),
      ),
    [q],
  );
  return (
    <Page
      title="Veri tablosu"
      description="Kayıtları göstermek için sade bir tablo; hesap tablosu değil. Sıralanabilir sütunlar, sütun seçici, sayfalama, yükleniyor ve boş durumları, satıra tıklama. Sıralama ve sayfalama tarayıcıda ya da sunucuda (manual) yapılır; telefonda satırlar karta dönüşür."
    >
      <Demo
        title="Tarayıcıda sıralama ve sayfalama"
        description="Başlığa tıklamak artan, azalan ve varsayılan sıra arasında geçer. Sütunlar menüsünden sütun gizlenir (Sorumlu varsayılan olarak gizli); seçim tarayıcıda hatırlanır. Arama, satırları filtreler; sayfa kendiliğinden ilk sayfaya döner."
        className="block p-0 md:p-0"
        code={`const columns: DataColumn<Project>[] = [
  { id: "name", header: "Proje", value: (p) => p.name, sortable: true, hideable: false, mobile: "title" },
  { id: "errors", header: "Açık hata", value: (p) => p.errors, sortable: true, align: "end",
    cell: (p) => p.errors > 30 ? <Badge variant="danger" size="sm">{p.errors}</Badge> : formatNumber(p.errors) },
  { id: "lastEvent", header: "Son olay", value: (p) => p.lastEvent, sortable: true, align: "end",
    cell: (p) => formatRelative(p.lastEvent) },
  { id: "owner", header: "Sorumlu", value: (p) => p.owner, hidden: true },
];

<DataTable
  caption="Projeler"
  columns={columns}
  rows={filtered}
  getRowId={(p) => p.id}
  defaultSort={{ id: "errors", desc: true }}
  pageSize={10}
  pageSizes={[10, 20, 50]}
  itemLabel="proje"
  columnsStorageKey="projects-columns"
  toolbar={<SearchInput value={q} onValueChange={setQ} placeholder="Proje, platform ya da sorumlu" aria-label="Projelerde ara" className="sm:max-w-xs" />}
  onRowClick={(p) => open(p)}
/>`}
      >
        <DataTable
          caption="Projeler"
          columns={columns}
          rows={filtered}
          getRowId={(p) => p.id}
          defaultSort={{ id: "errors", desc: true }}
          pageSize={10}
          pageSizes={[10, 20, 50]}
          itemLabel="proje"
          columnsStorageKey="kentos-showcase-table-columns"
          onRowClick={(p) => toast(p.name)}
          flush
          indicator
          toolbar={
            <SearchInput
              value={q}
              onValueChange={setQ}
              placeholder="Proje, platform ya da sorumlu"
              aria-label="Projelerde ara"
              className="sm:max-w-xs"
            />
          }
          empty={
            <EmptyState icon={SearchXIcon} title="Eşleşen proje yok" className="py-12">
              Başka bir ad ya da platform deneyin.
            </EmptyState>
          }
        />
      </Demo>

      <Demo
        title="Sunucu tarafında sıralama ve sayfalama"
        description="manual ile tablo veriyi kendisi sıralamaz ve bölmez: kullanıcının seçtiği sırayı onSortChange, sayfayı pagination ile bildirir; uygulama isteği gönderir. İlk yüklemede iskelet satırlar, sonraki isteklerde satırlar soluklaşır ve denetimler bekler (refreshing). Bu örnekteki sahte sunucu 650 ms gecikmeyle yanıt verir."
        className="block p-0 md:p-0"
        code={`const [page, setPage] = useState(1);
const [sort, setSort] = useState<SortState>({ id: "events", desc: true });
const q = useQuery(listProjects, { page, pageSize: 10, sort });

<DataTable
  columns={columns}
  rows={q.data?.rows ?? []}
  getRowId={(p) => p.id}
  manual
  sort={sort}
  onSortChange={(s) => { setSort(s); setPage(1); }}
  loading={q.isPending}
  refreshing={q.isFetching && !q.isPending}
  pagination={{ page, onPageChange: setPage, pageSize: 10, total: q.data?.total ?? 0 }}
/>`}
      >
        <ServerTable flush />
      </Demo>

      <Demo
        title="Çoklu seçim ve toplu işlem"
        description="checkable her satırın başına bir onay kutusu, başlığa da ekrandaki satırların hepsini seçen bir kutu koyar; işlev verilirse yalnızca uygun satırlar seçilebilir (burada onay bekleyenler). Satıra tıklamak yine kaydı açar. Shift ile tıklamak son seçilenden buraya kadar bütün satırları, boşluk tuşu odaktaki satırı seçer. Seçim varken tablonun sonunda, sayfa kaysa da görünen bir çubuk açılır: kaç kayıt seçildiği, listenin tamamını seçme, seçimi temizleme ve sizin düğmeleriniz (bulkActions). Seçim sayfalar arasında korunur. Telefonda kutular satırların başında, çubuk alt menünün üstündedir."
        className="block p-0 md:p-0"
        code={`const [checked, setChecked] = useState<string[]>([]);

<DataTable
  columns={columns}
  rows={payments}
  getRowId={(p) => p.id}
  itemLabel="hakediş"
  pageSize={8}
  checkable={(p) => p.state === "waiting"}   // ya da yalnızca checkable
  checked={checked}
  onCheckedChange={setChecked}
  onRowClick={(p) => open(p)}
  bulkActions={
    <>
      <Button variant="outline" size="sm" onClick={() => setReturning(true)}><Undo2Icon />İade et</Button>
      <Button size="sm" onClick={() => approve(checked).then(() => setChecked([]))}><CheckCheckIcon />Onayla</Button>
    </>
  }
/>
<ConfirmDialog open={returning} onOpenChange={setReturning} title="3 hakediş iade edilsin mi?"
  onConfirm={() => giveBack(checked).then(() => setChecked([]))} … />`}
      >
        <PaymentApproval />
      </Demo>

      <Demo
        title="Toplam satırı"
        description="Bir sütunun total değeri, satırların altında kendi sütununun hizasında durur. İşlev verilirse listenin bütün satırlarını alır, öteki sayfalardakileri de. Sunucuda sayfalanan listede (manual) tablo yalnızca sayfanın satırlarını bilir ve satır “Sayfa toplamı” olur; listenin tamamı için sunucunun hesapladığı değeri verin. maxHeight ile satırlar kayarken toplam altta kalır. opening, toplamların nereden başladığını üstlerinde sakin bir satırda söyler. freezeLastColumn ile tablo yana kayarken son sütun da yerinde kalır. Telefonda toplamlar listenin altında adlarıyla yazılır."
        className="block p-0 md:p-0"
        code={`const columns: DataColumn<BudgetLine>[] = [
  { id: "name", header: "Gider türü", value: (b) => b.name, mobile: "title" },
  { id: "granted", header: "Ödenek", value: (b) => b.granted, align: "end",
    cell: (b) => formatMoney(b.granted),
    total: (lines) => formatMoney(sum(lines, (b) => b.granted)) },
  { id: "spent", header: "Harcanan", value: (b) => b.spent, align: "end",
    cell: (b) => formatMoney(b.spent),
    total: formatMoney(q.data.spentTotal) },   // manual: sunucunun toplamı
];
<DataTable columns={columns} … opening={{ label: "Geçen yıldan devreden", of: { left: formatMoney(carried) } }} freezeLastColumn />`}
      >
        <DataTable
          caption="Bütçe gerçekleşmesi"
          columns={budgetColumns}
          rows={budget}
          getRowId={(b) => b.code}
          itemLabel="gider türü"
          opening={{ label: "Geçen yıldan devreden", of: { left: formatMoney(38_214_500) } }}
          freezeLastColumn
          flush
          indicator
        />
      </Demo>

      <Demo
        title="Tek satır hücreler"
        description="Bir hücre her zaman tek satırdır: sütununa sığmayan metin “…” ile biter. Tamamı, fare üzerinde durunca, bağlantısına klavyeyle gelince ya da satırı bir şey açmayan tabloda dokununca ipucunda çıkar; ipucundaki metin seçilip kopyalanabilir. Sütunlar ekrandaki boş yere göre genişler, sığmazlarsa tablo yana kayar. Metni alt satıra inmesi gereken bir sütun wrap alır. Telefonda metin satırın içinde bütünüyle durur."
        className="block p-0 md:p-0"
        code={`const columns: DataColumn<Ask>[] = [
  { id: "id", header: "Başvuru no", value: (a) => a.id, mobile: "trailing" },
  { id: "subject", header: "Konu", value: (a) => a.subject, mobile: "title" },
  { id: "text", header: "Açıklama", value: (a) => a.text, mobile: "subtitle" },   // wrap: alt satıra iner
  …
];`}
      >
        <DataTable
          caption="Başvurular"
          columns={askColumns}
          rows={asks}
          getRowId={(a) => a.id}
          itemLabel="başvuru"
          count
          flush
          indicator
        />
      </Demo>

      <Demo
        title="Dışa aktarma"
        description="Her tablonun altında, sayfalamanın solunda “Dışa aktar” durur: önce hangi kayıtların, sonra dosyanın türünün seçildiği bir menü açar (Excel, OpenOffice, CSV, metin belgesi). Dosya, ekrandaki sütunlarla ve onların sırasıyla tarayıcıda yapılır; sayılar ve tarihler Excel'de de sayı ve tarihtir. Sunucuda sayfalanan listenin tamamını loadAll getirir: kaç kaydın geldiği düğmenin yanında sayılır ve iş durdurulabilir. exportValue dosyaya başka bir değer yazar, null sütunu dosyaya koymaz; exportable={false} düğmeyi kaldırır. TableExportProvider, uygulamadaki her dışa aktarmayı dosya kaydedilmeden önce bildirir."
        className="block p-0 md:p-0"
        code={`<DataTable
  caption="Projeler"               // dosyanın adı: projeler-2026-12-21.xlsx
  columns={columns}
  rows={q.data.rows}
  manual
  pagination={{ page, onPageChange: setPage, pageSize: 10, total: q.data.total }}
  exportable={{
    // Aynı arama, filtre ve sırayla bütün sayfalar.
    loadAll: async ({ signal, onProgress }) => { … onProgress(rows.length, total); return rows; },
    maxRows: 10_000,
  }}
  …
/>

// Uygulamanın kökünde: her dışa aktarma kaydedilir; kaydedilemezse dosya da verilmez.
<TableExportProvider onExport={({ title, format, count }) => api.recordExport({ title, format, count })}>
  <App />
</TableExportProvider>`}
      >
        <ServerTable flush />
      </Demo>

      <Demo
        title="Sayfalama"
        description="Toplam biliniyorsa sayfa numaraları, ilk/son düğmeleri ve “21–40 / 245” özeti gösterilir; dar yerde (telefon, menünün yanındaki tablo, çekmece) numaralar “2 / 13” olur. Kayıtların hepsi bir sayfaya sığarsa yalnızca özet kalır. Toplam bilinmiyorsa (sayfa belirteçli API'ler) yalnızca önceki ve sonraki vardır: hasNextPage."
        className="grid w-full gap-5"
        code={`<Pagination page={page} onPageChange={setPage} pageSize={20} total={245} itemLabel="hata" />
<Pagination page={page} onPageChange={setPage} pageSize={50} hasNextPage={!!data.nextPageToken} />`}
      >
        <NumberedExample start={7} total={245} />
        <NumberedExample start={1} total={12} />
        <CursorExample />
      </Demo>

      <Demo
        title="Kart içinde, imleçli liste"
        description={`flush tablonun kendi çerçevesini kaldırır; başlıklı bir kartı kenardan kenara doldurur. Sunucu toplamı bilmeden sıradaki kayıtları veriyorsa onLoadMore satırların altına “Daha fazla proje göster” düğmesini koyar; son sayfada verilmez. renderLink satırı gerçek bir bağlantıya çevirir: satırın her yeri bağlantıyı izler, ${hasAppleKeys() ? "⌘" : "Ctrl"} tuşuyla yeni sekmede açar; hücredeki düğmeler ise satırı açmadan kendi işini yapar.`}
        code={`<DataTable
  flush
  columns={columns}
  rows={pages.flatMap((p) => p.projects)}
  getRowId={(p) => p.id}
  manual
  itemLabel="proje"
  renderLink={(p, props) => <Link to={projectPath(p)} {...props} />}
  onLoadMore={hasNextPage ? fetchNextPage : undefined}
  loadingMore={isFetchingNextPage}
/>`}
      >
        <CardTable />
      </Demo>

      <Demo
        title="Geniş tablo"
        description="26 sütunlu tapu özeti, 120 parsel. Tablo ekrana sığmayınca ilk sütun yerinde kalır, kaydırınca kenarında ince bir gölge belirir; maxHeight ile satırlar tablonun içinde kayar ve başlık satırı üstte durur. Telefonda her parselin ilk 6 alanı görünür, kalanı “N alan daha” ile açılır."
        code={`<DataTable
  columns={parcelColumns}        // 26 sütun
  rows={parcels}
  getRowId={(p) => p.id}
  maxHeight="28.75rem"            // başlık satırı üstte kalır; yarım satır, devamı olduğunu gösterir
  itemLabel="parsel"
  onRowClick={(p) => open(p)}
/>`}
      >
        <DataTable
          caption="Tapu özeti"
          columns={parcelColumns}
          rows={parcels}
          getRowId={(p) => p.id}
          maxHeight="28.75rem"
          itemLabel="parsel"
          onRowClick={(p) => toast(`${p.ref} açıldı`)}
          className="w-full"
        />
      </Demo>

      <Demo
        title="Satır düğmeleri"
        description="Düğmelerin sütunu (mobile: &quot;actions&quot;) başlıksız kalabilir, ekran okuyucu onu “İşlemler” diye okur. Kartına sığmayan tablo kendi içinde yana kayar, sayfa yerinde kalır. Telefonda düğmeler satırın altında durur."
        code={`<DataTable
  columns={[
    …,
    {
      id: "actions",
      header: "",
      mobile: "actions",
      hideable: false,
      cell: (p) => (
        <Button size="sm" variant="outline" onClick={() => showOnMap(p)}>
          Haritada göster
        </Button>
      ),
    },
  ]}
  rows={parcels}
  getRowId={(p) => p.id}
/>`}
      >
        <DataTable
          caption="Parseller"
          columns={parcelButtons}
          rows={parcels.slice(0, 4)}
          getRowId={(p) => p.id}
          className="w-full"
        />
      </Demo>

      <Demo
        title="Başlıklı satırlar"
        description="groupOf ile bir konunun satırları, konunun adı altında bir arada durur; ağaçtaki gibi açılması gerekmez. Sıralama her başlığın kendi satırlarını dizer, dosyada başlıklar ayrı bir sütundur (groupLabel)."
        className="block p-0 md:p-0"
        code={`<DataTable
  caption="Aylara göre hakedişler"
  columns={columns}
  rows={payments}
  getRowId={(p) => p.id}
  groupOf={(p) => p.period}
  groupLabel="Dönem"
  count
  itemLabel="hakediş"
/>`}
      >
        <DataTable
          caption="Aylara göre hakedişler"
          columns={paymentColumns.filter((c) => c.id !== "period")}
          rows={payments}
          getRowId={(p) => p.id}
          groupOf={(p) => p.period}
          groupLabel="Dönem"
          count
          itemLabel="hakediş"
          flush
          onRowClick={(p) => toast(p.firm)}
        />
      </Demo>

      <Demo
        title="Ağaç satırları"
        description="getSubRows ile bir satırın alt satırları, açıkken altında girintili durur; ilk sütunda her üst düzey için bir kılavuz çizgisi ve açıp kapatan düğme vardır, odaktaki satırda sağ ve sol ok tuşları da açar ve kapatır. Arama, eşleşen satırları üst satırlarıyla birlikte açık gösterir ve MarkedText bulunan sözcükleri işaretler. Seçili satır (selectedRowId) yanındaki panelin gösterdiğidir; count bütün satırları sayar."
        className="block p-0 md:p-0"
        code={`<DataTable
  caption="Birimler"
  columns={[{ id: "name", header: "Birim", value: (u) => u.name,
    cell: (u) => <MarkedText text={u.name} query={query} /> }, …]}
  rows={shown}
  getRowId={(u) => u.id}
  getSubRows={(u) => u.children}
  expanded={query ? allIds : expanded}
  onExpandedChange={setExpanded}
  subRowsLabel="Alt birimler"
  selectedRowId={selected}
  onRowClick={(u) => setSelected(u.id)}
  count
  itemLabel="birim"
/>`}
      >
        <UnitTree />
      </Demo>

      <Demo
        title="İçindekiler gibi okunan ağaç"
        description="outline, baştan sona okunan bir ağaç içindir: çizgi yalnız en üstteki satırları ayırır, altındakiler kesintisiz kılavuzlar boyunca sık durur, noktalar da bir addan ikinci sütunda yazana götürür. Numara ve ad ilk sütunda yan yana durur, en üstteki satırların yazısı güçlüdür. Tutarları olan bir ağaç çizgilerini korur."
        className="block p-0 md:p-0"
        code={`<DataTable
  caption="Hesap planı"
  columns={[{ id: "name", header: "Hesap", value: (a) => a.name,
    cell: (a) => <AccountLine account={a} /> },
    { id: "asks", header: "Satırda sorulan", value: (a) => a.asks, cell: (a) => a.asks ?? null }]}
  rows={accounts}
  getRowId={(a) => a.code}
  getSubRows={(a) => a.below}
  subRowsLabel="Altındaki kodlar"
  outline
/>`}
      >
        <AccountOutline />
      </Demo>

      <Demo
        title="Durumlar"
        description="loading ilk yüklemede iskelet satırlar gösterir; empty satır yokken, error yükleme başarısız olunca tablonun yerine geçer."
        className="grid w-full gap-4"
        code={`<DataTable loading={q.isPending} error={q.error ? <ErrorState … /> : undefined} empty={<EmptyState … />} … />`}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={state === "loading" ? "secondary" : "ghost"}
            onClick={() => setState("loading")}
          >
            Yükleniyor
          </Button>
          <Button
            size="sm"
            variant={state === "empty" ? "secondary" : "ghost"}
            onClick={() => setState("empty")}
          >
            Boş
          </Button>
          <Button
            size="sm"
            variant={state === "error" ? "secondary" : "ghost"}
            onClick={() => setState("error")}
          >
            Hata
          </Button>
        </div>
        <DataTable
          columns={columns.slice(0, 4)}
          rows={[]}
          getRowId={(p) => p.id}
          loading={state === "loading"}
          error={
            state === "error" ? (
              <p className="text-(--status-danger-fg) text-sm">
                Projeler yüklenemedi. Bağlantınızı denetleyip yeniden deneyin.
              </p>
            ) : undefined
          }
          className="w-full"
        />
      </Demo>

      <Demo
        title="Telefon görünümü"
        description="Telefonda tablo bir listeye dönüşür: başlık sütunu (mobile: &quot;title&quot;) üstte, diğer alanlar altında “etiket değer” çiftleri olarak akar. Listenin üstünde kayıt sayısı ve alttan açılan Sırala düğmesi durur; sunucu sayfalaması tek satıra iner, tarayıcıda sayfalanan listede ise “N daha göster” düğmesi çıkar. Bu örnek geniş ekranda da telefon düzenini göstermek için mobile ile zorlanmıştır."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`<DataTable mobile … />   // normalde ekran genişliğine göre kendiliğinden`}
      >
        <div className="w-full max-w-[390px]">
          <ServerTable mobile />
        </div>
      </Demo>

      <Demo
        title="Telefon satırı"
        description="Sütunlar telefonda rolleriyle yerleşir: başlık (title), altında soluk satır (subtitle), başlığın yanında durum ya da kod (trailing), etiketli ayrıntı (varsayılan) ve satırın altında etiketsiz düğmeler (actions). Düğmeler satıra dokunmuş sayılmaz."
        className="justify-center bg-sunken p-4 md:p-8"
        code={`{ id: "name", header: "Proje", value: (p) => p.name, mobile: "title" },
{ id: "platform", header: "Platform", value: (p) => p.platform, mobile: "subtitle" },
{ id: "errors", header: "Açık hata", mobile: "trailing", cell: (p) => <Badge …>{p.errors} hata</Badge> },
{ id: "lastEvent", header: "Son olay", value: (p) => p.lastEvent },          // etiketli ayrıntı
{ id: "actions", header: "İşlemler", mobile: "actions", cell: (p) => <Button size="sm" …>Arşivle</Button> },`}
      >
        <div className="w-full max-w-[390px]">
          <DataTable
            caption="Projeler (telefon)"
            columns={phoneColumns}
            rows={all.slice(0, 4)}
            getRowId={(p) => p.id}
            mobile
            className="w-full"
          />
        </div>
      </Demo>
      <PermissionMatrixDemo />
    </Page>
  );
}

function NumberedExample({ start, total }: { start: number; total: number }) {
  const [page, setPage] = useState(start);
  const [size, setSize] = useState(20);
  return (
    <Pagination
      page={page}
      onPageChange={setPage}
      pageSize={size}
      pageSizes={[20, 50, 100]}
      onPageSizeChange={(s) => {
        setSize(s);
        setPage(1);
      }}
      total={total}
      itemLabel="hata"
      className="w-full"
    />
  );
}

// A municipality's modules and actions: 24 modules × 9 actions = 216 permissions.
const permModules = [
  "Ruhsat",
  "Emlak vergisi",
  "Çevre temizlik",
  "İlan ve reklam",
  "Zabıta",
  "İmar",
  "Yapı denetim",
  "Numarataj",
  "Evrak (EBYS)",
  "Sosyal yardım",
  "Kültür",
  "Spor tesisleri",
  "Mezarlık",
  "Pazar yerleri",
  "Su aboneliği",
  "Encümen",
  "Meclis",
  "İnsan kaynakları",
  "Bordro",
  "Satın alma",
  "Muhasebe",
  "Taşınır",
  "Araç takip",
  "Sistem",
];
const permActions: [string, string][] = [
  ["read", "Görüntüle"],
  ["create", "Kayıt aç"],
  ["update", "Düzenle"],
  ["delete", "Sil"],
  ["approve", "Onayla"],
  ["sign", "İmzala"],
  ["export", "Dışa aktar"],
  ["report", "Rapor al"],
  ["audit", "Geçmişi gör"],
];
const demoPermissions: Permission[] = permModules.flatMap((m, mi) =>
  permActions.map(([id, label]) => ({
    id: `m${mi}.${id}`,
    label: `${m} · ${label}`,
    group: m,
    keywords: [id],
  })),
);

// Built-in roles first, then one officer and one chief per module and unit: 60 roles.
const demoRoles: PermissionRole[] = [
  { id: "admin", label: "Sistem yöneticisi", description: "Tüm izinler; değiştirilemez", locked: true },
  { id: "baskan", label: "Belediye başkanı" },
  { id: "denetci", label: "İç denetçi", description: "Yalnız görüntüleme ve geçmiş" },
  { id: "vatandas-masasi", label: "Vatandaş masası" },
  ...permModules.flatMap((m, mi) => [
    { id: `memur-${mi}`, label: `${m} memuru` },
    { id: `sef-${mi}`, label: `${m} şefi` },
  ]),
  ...["Kuzey", "Güney", "Doğu", "Batı", "Merkez", "Sahil", "Sanayi", "Kırsal"].flatMap((z) => [
    { id: `bolge-${z}`, label: `${z} bölge sorumlusu` },
  ]),
];

function demoGrants(): Record<string, string[]> {
  const all = demoPermissions.map((p) => p.id);
  const grants: Record<string, string[]> = {
    admin: all,
    baskan: all.filter((p) => /\.(read|approve|sign|report)$/.test(p)),
    denetci: all.filter((p) => /\.(read|audit)$/.test(p)),
    "vatandas-masasi": all.filter((p) => /^m(0|1|2|14)\.(read|create)$/.test(p)),
  };
  permModules.forEach((_, mi) => {
    grants[`memur-${mi}`] = ["read", "create", "update"].map((a) => `m${mi}.${a}`);
    grants[`sef-${mi}`] = ["read", "create", "update", "delete", "approve", "sign", "report"].map(
      (a) => `m${mi}.${a}`,
    );
  });
  return grants;
}
const savedGrants = demoGrants();

function PermissionMatrixDemo() {
  const [grants, setGrants] = useState<Record<string, string[]>>(() => demoGrants());
  return (
    <Demo
      title="Yetki matrisi"
      description="PermissionMatrix rollerin hangi izinlere sahip olduğunu düzenler; yüzlerce izin ve rol için yapılmıştır. Satırlar ve sütunlar pencerelenir (yalnız görünen hücreler çizilir), izin adları solda ve rol adları üstte sabit kalır, izinler modüllere göre katlanır. Örnekte 216 izin ve 60 rol var. Sütun başındaki kutu aramada gösterilen izinlerin tümünü, grup satırındaki kutu o grubu verir ya da alır. baseline (kayıtlı hâl) verilince değişen hücreler sarıya boyanır ve sayılır; geri alınabilir. Kilitli roller (Sistem yöneticisi) değiştirilemez. Telefonda rol listeden seçilir ve tek rol düzenlenir."
      className="grid w-full"
      code={`<PermissionMatrix
  roles={roles}
  permissions={permissions}   // { id, label, group }
  value={grants}              // { [rolId]: izinId[] }
  onValueChange={setGrants}
  baseline={saved}
/>
// Kaydet: permissionChanges(saved, grants)`}
    >
      <div className="grid gap-3">
        <PermissionMatrix
          roles={demoRoles}
          permissions={demoPermissions}
          value={grants}
          onValueChange={setGrants}
          baseline={savedGrants}
        />
        <div>
          <Button type="button" onClick={() => toast.success("Yetkiler kaydedildi (örnek).")}>
            Kaydet
          </Button>
        </div>
      </div>
    </Demo>
  );
}

type Account = { code: string; name: string; asks?: string; below?: Account[] };

const accounts: Account[] = [
  {
    code: "1",
    name: "Dönen Varlıklar",
    below: [
      {
        code: "10",
        name: "Hazır Değerler",
        below: [
          { code: "100", name: "Kasa", asks: "Vezne" },
          {
            code: "102",
            name: "Bankalar",
            asks: "Banka hesabı",
            below: [
              { code: "102.01", name: "Vadesiz hesaplar" },
              { code: "102.02", name: "Vadeli hesaplar" },
            ],
          },
        ],
      },
      {
        code: "12",
        name: "Ticari Alacaklar",
        below: [
          { code: "120", name: "Alıcılar", asks: "Müşteri" },
          { code: "121", name: "Alacak Senetleri", asks: "Müşteri, vade" },
        ],
      },
    ],
  },
  {
    code: "2",
    name: "Duran Varlıklar",
    below: [{ code: "25", name: "Maddi Duran Varlıklar", below: [{ code: "255", name: "Demirbaşlar" }] }],
  },
  { code: "5", name: "Öz Kaynaklar", below: [{ code: "50", name: "Ödenmiş Sermaye" }] },
];

const accountColumns: DataColumn<Account>[] = [
  {
    id: "name",
    header: "Hesap",
    minWidth: "16rem",
    sortable: false,
    mobile: "title",
    value: (a) => a.name,
    cell: ({ code, name }) => (
      <span className="flex min-w-0 items-center gap-2.5">
        {code.length === 1 ? (
          <Badge variant="brand" shape="square" className="min-w-6 px-1.5 font-semibold text-sm">
            {code}
          </Badge>
        ) : (
          <span className="tabular">{code}</span>
        )}
        <span
          className={
            code.length === 1
              ? "truncate font-semibold text-base"
              : code.length > 3
                ? "truncate font-normal text-foreground"
                : "truncate"
          }
        >
          {name}
        </span>
      </span>
    ),
  },
  {
    id: "asks",
    header: "Satırda sorulan",
    width: "12rem",
    sortable: false,
    mobile: "subtitle",
    value: (a) => a.asks,
    // Most rows ask for nothing, and a dash in each of them would only distract.
    cell: (a) => a.asks ?? null,
  },
];

function AccountOutline() {
  const [expanded, setExpanded] = useState<string[]>([]);
  return (
    <DataTable
      caption="Hesap planı"
      columns={accountColumns}
      rows={accounts}
      getRowId={(a) => a.code}
      getSubRows={(a) => a.below}
      expanded={expanded}
      onExpandedChange={setExpanded}
      subRowsLabel="Altındaki kodlar"
      outline
      mobileSkipEmpty
      flush
    />
  );
}

type Unit = { id: string; name: string; people: number; open: boolean; children?: Unit[] };

const units: Unit[] = [
  {
    id: "baskanlik",
    name: "Başkanlık Makamı",
    people: 6,
    open: true,
    children: [{ id: "ozel-kalem", name: "Özel Kalem Müdürlüğü", people: 9, open: true }],
  },
  {
    id: "fen",
    name: "Fen İşleri Müdürlüğü",
    people: 48,
    open: true,
    children: [
      { id: "yapi", name: "Yapı Kontrol Şefliği", people: 12, open: true },
      {
        id: "yol",
        name: "Yol Bakım ve Onarım Şefliği",
        people: 21,
        open: true,
        children: [{ id: "asfalt", name: "Asfalt Şantiyesi", people: 15, open: true }],
      },
      { id: "atolye", name: "Eski Atölye", people: 0, open: false },
    ],
  },
  {
    id: "bilgi",
    name: "Bilgi İşlem Müdürlüğü",
    people: 14,
    open: true,
    children: [
      { id: "yazilim", name: "Yazılım Şefliği", people: 8, open: true },
      { id: "akilli", name: "Akıllı Şehir Şefliği", people: 4, open: true },
    ],
  },
  { id: "zabita", name: "Zabıta Müdürlüğü", people: 64, open: true },
];

/** The units whose name has every word of the query, with the units above them. */
function findUnits(list: readonly Unit[], query: string): Unit[] {
  const words = foldText(query.trim()).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...list];
  return list.flatMap((unit) => {
    const children = findUnits(unit.children ?? [], query);
    const name = foldText(unit.name);
    return words.every((word) => name.includes(word)) || children.length > 0 ? [{ ...unit, children }] : [];
  });
}

function unitIds(list: readonly Unit[]): string[] {
  return list.flatMap((unit) => [unit.id, ...unitIds(unit.children ?? [])]);
}

function UnitTree() {
  const [query, setQuery] = useState("");
  // A tree starts closed; a search opens the way to what it found.
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>("yol");
  const shown = useMemo(() => findUnits(units, query), [query]);
  const columns: DataColumn<Unit>[] = [
    {
      id: "name",
      header: "Birim",
      value: (u) => u.name,
      hideable: false,
      mobile: "title",
      cell: (u) => (
        <MarkedText text={u.name} query={query} className={u.open ? undefined : "text-muted-foreground"} />
      ),
    },
    {
      id: "people",
      header: "Kişi",
      value: (u) => u.people,
      align: "end",
      cell: (u) => formatNumber(u.people),
    },
    {
      id: "state",
      header: "Durum",
      value: (u) => u.open,
      mobile: "trailing",
      cell: (u) =>
        u.open ? (
          <Badge variant="success" size="sm" dot>
            Açık
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            Kapalı
          </Badge>
        ),
    },
  ];
  return (
    <DataTable
      caption="Birimler"
      columns={columns}
      rows={shown}
      getRowId={(u) => u.id}
      getSubRows={(u) => u.children}
      expanded={query.trim() ? unitIds(shown) : expanded}
      onExpandedChange={setExpanded}
      subRowsLabel="Alt birimler"
      selectedRowId={selected}
      onRowClick={(u) => setSelected(u.id)}
      count
      itemLabel="birim"
      flush
      indicator
      toolbar={
        <SearchInput
          value={query}
          onValueChange={setQuery}
          placeholder="Birim ara"
          aria-label="Birimlerde ara"
          className="sm:max-w-xs"
        />
      }
      empty={
        <EmptyState icon={SearchXIcon} title="Eşleşen birim yok" className="py-10">
          Başka bir sözcük deneyin.
        </EmptyState>
      }
    />
  );
}
