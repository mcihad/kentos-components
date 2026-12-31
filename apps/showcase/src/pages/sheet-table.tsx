import { type SheetColumn, type SheetRow, SheetTable } from "@kentos/components/common/sheet-table";
import { formatNumber } from "@kentos/components/lib/format";
import { Demo, Page } from "../demo";

type Program = { code: string; name: string; amounts: readonly number[]; parts?: readonly Program[] };

const programs: readonly Program[] = [
  {
    code: "2",
    name: "Şehircilik ve Afet Yönetimi",
    amounts: [48_200_000, 31_450_000, 57_100_000, 24_800_000, 66_300_000, 74_900_000, 82_400_000],
    parts: [
      {
        code: "53",
        name: "Mekânsal Planlama ve Kentsel Dönüşüm",
        amounts: [30_100_000, 19_200_000, 35_600_000, 15_300_000, 41_200_000, 46_800_000, 51_400_000],
      },
      {
        code: "55",
        name: "Afet Risklerinin Belirlenmesi ve Azaltılması",
        amounts: [18_100_000, 12_250_000, 21_500_000, 9_500_000, 25_100_000, 28_100_000, 31_000_000],
      },
    ],
  },
  {
    code: "28",
    name: "Bağımlılıkla Mücadele",
    amounts: [3_400_000, 2_100_000, 3_900_000, 1_700_000, 4_600_000, 5_200_000, 5_700_000],
  },
  {
    code: "99",
    name: "Yönetim ve Destek",
    amounts: [92_700_000, 88_050_000, 104_300_000, 51_600_000, 121_800_000, 137_600_000, 151_300_000],
  },
];

const amount = (id: string, group: string, header: string): SheetColumn => ({
  id,
  group,
  header,
  width: 116,
  align: "end",
});

const columns: readonly SheetColumn[] = [
  { id: "program", group: "Kod", header: "Program", width: 72, align: "center", pinned: true },
  { id: "part", group: "Kod", header: "Alt program", width: 72, align: "center", pinned: true },
  { id: "name", header: "Açıklama", width: 260, grows: true, pinned: true },
  amount("before", "2026", "Bütçe ödeneği"),
  amount("spent", "2026", "Harcama"),
  amount("now", "2027", "Bütçe ödeneği"),
  amount("half", "2027", "Haziran sonu harcama"),
  amount("next", "Bütçe teklifi", "2028"),
  amount("second", "Bütçe teklifi", "2029"),
  amount("third", "Bütçe teklifi", "2030"),
];

const notes: readonly SheetRow[] = [
  { id: "notes", tone: "heading", cells: ["Açıklama ve hesaplamalar"] },
  {
    id: "note-55",
    cells: [
      "2",
      "55",
      "12 mahallede zemin etüdü yapılır: 12 × 1.250.000. Kalan tutar yazılım bakımı ve kiralık araç içindir.",
    ],
  },
];

const rows: readonly SheetRow[] = programs.flatMap(({ code, name, amounts, parts = [] }) => [
  { id: code, tone: "sum" as const, cells: [code, "", name, ...amounts.map(formatNumber)] },
  ...parts.map((part) => ({
    id: `${code}.${part.code}`,
    cells: [code, part.code, part.name, ...part.amounts.map(formatNumber)],
  })),
]);

const total: SheetRow = {
  id: "total",
  cells: [
    "",
    "",
    "Genel toplam",
    ...columns
      .slice(3)
      .map((_, at) => formatNumber(programs.reduce((sum, { amounts }) => sum + (amounts[at] ?? 0), 0))),
  ],
};

const manyColumns: readonly SheetColumn[] = [
  { id: "number", header: "Sıra", width: 64, align: "end", pinned: true },
  { id: "name", header: "Hesap adı", width: 240, grows: true, pinned: true },
  ...["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran"].map((month) => amount(month, "2027", month)),
];

const many: readonly SheetRow[] = Array.from({ length: 5000 }, (_, at) => ({
  id: String(at + 1),
  cells: [
    formatNumber(at + 1),
    `${["Kırtasiye", "Yakıt", "Elektrik", "Su", "Bakım"][at % 5]} giderleri`,
    ...Array.from({ length: 6 }, (__, month) => formatNumber(((at * 37 + month * 911) % 900) * 100)),
  ],
}));

const snippet = `<SheetTable
  caption="Program sınıflandırması"
  columns={[
    { id: "code", group: "Kod", header: "Program", width: 72, align: "center", pinned: true },
    { id: "name", header: "Açıklama", width: 260, grows: true, pinned: true },
    { id: "budget", group: "2026", header: "Bütçe ödeneği", width: 116, align: "end" },
    { id: "spent", group: "2026", header: "Harcama", width: 116, align: "end" },
  ]}
  rows={[
    { id: "2", tone: "sum", cells: ["2", "Şehircilik", "48.200.000", "31.450.000"] },
    …
  ]}
  total={{ id: "total", cells: ["", "Genel toplam", "…", "…"] }}
/>`;

export function SheetTablePage() {
  return (
    <Page
      title="Resmî tablo"
      description="Çok sütunlu bir tabloyu iki katlı başlıklarıyla ve hücre çizgileriyle gösterir. Kod ve ad yana kaydırınca yerinde durur."
    >
      <Demo
        title="İki katlı başlık"
        description="Aynı başlığın altındaki sütunlar yan yana durur. Ara toplamlar koyu, genel toplam en altta. Başlıklar ve açıklamalar bütün genişliği kullanır."
        code={snippet}
      >
        <SheetTable
          caption="Program sınıflandırması"
          columns={columns}
          rows={[...rows, ...notes]}
          total={total}
          className="h-96"
        />
      </Demo>
      <Demo
        title="Binlerce satır"
        description="5.000 satırın yalnızca görünenleri çizilir, kaydırmak hızlı kalır."
        code={`<SheetTable caption="Aylık giderler" columns={columns} rows={fiveThousand} className="h-96" />`}
      >
        <SheetTable caption="Aylık giderler" columns={manyColumns} rows={many} className="h-96" />
      </Demo>
      <Demo
        title="Yüklenirken"
        description="Başlıklar hemen görünür, satırların yerinde gri çubuklar durur."
        code={`<SheetTable caption="Program sınıflandırması" columns={columns} rows={[]} loading />`}
      >
        <SheetTable caption="Yüklenen tablo" columns={columns} rows={[]} loading className="h-64" />
      </Demo>
      <Demo
        title="Boş tablo"
        description="Satır yoksa nedenini yazar."
        code={`<SheetTable caption="Program sınıflandırması" columns={columns} rows={[]} empty="Bu yılın bütçesinde gider yok." />`}
      >
        <SheetTable
          caption="Boş tablo"
          columns={columns}
          rows={[]}
          empty="Bu yılın bütçesinde gider yok."
          className="h-64"
        />
      </Demo>
    </Page>
  );
}
