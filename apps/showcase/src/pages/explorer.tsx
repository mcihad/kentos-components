import type { MenuEntry } from "@kentos/components/common/action-menu";
import { DataTable } from "@kentos/components/common/data-table";
import {
  Explorer,
  ExplorerItem,
  ExplorerMoves,
  ExplorerPath,
  FolderGlyph,
  SheetGlyph,
  type SheetKind,
} from "@kentos/components/common/explorer";
import { Card } from "@kentos/components/ui/card";
import { FolderInputIcon, FolderOpenIcon, PencilIcon, PlayIcon, StarIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

type Folder = { id: string; name: string; parent: string | null };
type Report = { id: string; name: string; kind: SheetKind; folder: string; starred?: boolean };

const folders: Folder[] = [
  { id: "emlak", name: "Emlak", parent: null },
  { id: "tahsilat", name: "Tahsilat", parent: null },
  { id: "harita", name: "Harita", parent: null },
  { id: "bos", name: "Arşiv", parent: null },
  { id: "ozet", name: "Dönemsel Özetler", parent: "tahsilat" },
  { id: "gunluk", name: "Günlük İşlemler", parent: "tahsilat" },
];

const first: Report[] = [
  { id: "r1", name: "Emlak Vergisi Tahakkuk Listesi", kind: "list", folder: "emlak" },
  { id: "r2", name: "Mahalle Haritası", kind: "map", folder: "harita", starred: true },
  { id: "r3", name: "Birim Bütçe Grafiği", kind: "chart", folder: "tahsilat", starred: true },
  { id: "r4", name: "Tahsilat Çapraz Tablosu", kind: "crossTab", folder: "ozet" },
  { id: "r5", name: "Aylık Değişim", kind: "chart", folder: "ozet" },
  { id: "r6", name: "Tahsilat Günlük Raporu", kind: "list", folder: "gunluk" },
  { id: "r7", name: "Bilgilendirme Mektubu", kind: "letter", folder: "tahsilat" },
];

/** How many reports a folder holds, with those of the folders in it. */
const held = (id: string, reports: readonly Report[]): number =>
  reports.filter((one) => one.folder === id).length +
  folders.filter((one) => one.parent === id).reduce((sum, one) => sum + held(one.id, reports), 0);

function Reports() {
  const [reports, setReports] = useState(first);
  const [here, setHere] = useState<string | null>(null);
  const open = folders.find((one) => one.id === here) ?? null;
  const path = open
    ? [...folders.filter((one) => one.id === open.parent), open].map(({ id, name }) => ({ id, name }))
    : [];
  const inside = folders.filter((one) => one.parent === here);
  const own = reports.filter((one) => one.folder === here);
  const say = (text: string) => () => toast(text);
  const ofFolder = (folder: Folder): MenuEntry[] => [
    { label: "Aç", icon: FolderOpenIcon, onSelect: () => setHere(folder.id) },
    { type: "separator" },
    { label: "Yeniden adlandır", icon: PencilIcon, onSelect: say(`${folder.name}: ad sorulur`) },
    {
      label: "Sil",
      icon: Trash2Icon,
      variant: "destructive",
      disabled: held(folder.id, reports) > 0,
      onSelect: say(`${folder.name}: silme onayı istenir`),
    },
  ];
  const ofReport = (report: Report): MenuEntry[] => [
    { label: "Çalıştır", icon: PlayIcon, onSelect: say(`${report.name} çalışıyor`) },
    { label: "Taşı…", icon: FolderInputIcon, onSelect: say(`${report.name}: yeni dizini sorulur`) },
  ];
  return (
    <ExplorerMoves
      accepts={(what, into) => reports.some((one) => one.id === what && one.folder !== into && into !== "")}
      onMove={(what, into) => {
        setReports((now) => now.map((one) => (one.id === what ? { ...one, folder: into } : one)));
        toast(`${reports.find((one) => one.id === what)?.name} taşındı`);
      }}
    >
      <Card className="w-full overflow-clip">
        <ExplorerPath
          className="border-b px-2 py-1.5"
          root="Raporlar"
          path={path}
          onGo={setHere}
          end={`${inside.length} dizin, ${own.length} rapor`}
        />
        <Explorer
          label={open?.name ?? "Raporlar"}
          onUp={open ? () => setHere(open.parent) : undefined}
          className="min-h-48 content-start p-2"
        >
          {inside.map((folder) => {
            const count = held(folder.id, reports);
            return (
              <ExplorerItem
                key={folder.id}
                glyph={<FolderGlyph sheets={count === 0 ? 0 : count < 3 ? 1 : 2} />}
                name={folder.name}
                detail={`${count} rapor`}
                entries={ofFolder(folder)}
                dropId={folder.id}
                onOpen={() => setHere(folder.id)}
              />
            );
          })}
          {own.map((report) => (
            <ExplorerItem
              key={report.id}
              glyph={<SheetGlyph kind={report.kind} />}
              name={report.name}
              mark={
                report.starred ? (
                  <StarIcon className="size-4 fill-(--rating-star) text-status-warning-fg" />
                ) : undefined
              }
              markLabel={report.starred ? "Sık kullanılan" : undefined}
              entries={ofReport(report)}
              moveId={report.id}
              onOpen={say(`${report.name} açıldı`)}
            />
          ))}
        </Explorer>
      </Card>
    </ExplorerMoves>
  );
}

type Row = { id: string; name: string; report?: Report; below?: Row[] };

const place = (folder: string): string => {
  const { name, parent } = folders.find((one) => one.id === folder) ?? { name: "", parent: null };
  return parent ? `${place(parent)} › ${name}` : name;
};

/** The same folders as one list. The reports of a folder load when it opens, as those of a server do. */
function ReportTree() {
  const [expanded, setExpanded] = useState<string[]>(["tahsilat"]);
  const rows = (parent: string | null): Row[] =>
    folders
      .filter((one) => one.parent === parent)
      .map((one) => ({
        id: one.id,
        name: one.name,
        below: [
          ...rows(one.id),
          ...(expanded.includes(one.id)
            ? first.filter((report) => report.folder === one.id)
            : first.filter((report) => report.folder === one.id).slice(0, 1)
          ).map((report) => ({ id: report.id, name: report.name, report })),
        ],
      }));
  return (
    <Card className="w-full overflow-clip">
      <DataTable
        flush
        caption="Raporlar"
        columns={[
          {
            id: "name",
            header: "Rapor",
            value: (row: Row) => row.name,
            cell: (row) => (
              <span className="flex items-center gap-2">
                {row.report ? null : <FolderGlyph sheets={0} className="h-4.5 w-6" />}
                <span className={row.report ? undefined : "font-semibold text-strong"}>{row.name}</span>
              </span>
            ),
          },
          {
            id: "kind",
            header: "Tür",
            value: (row) => kinds.find(([kind]) => kind === row.report?.kind)?.[1] ?? null,
          },
        ]}
        rows={rows(null)}
        getRowId={(row) => row.id}
        getSubRows={(row) => row.below}
        expanded={expanded}
        onExpandedChange={setExpanded}
        subRowsLabel="Dizindekiler"
        togglesBranches
        onRowClick={(row) => toast(`${row.name} açıldı`)}
        indicator
        manual
        mobileSkipEmpty
        exportable={{
          columns: [{ header: "Dizin", value: (row) => (row.report ? place(row.report.folder) : null) }],
          loadAll: async () => first.map((report) => ({ id: report.id, name: report.name, report })),
        }}
      />
    </Card>
  );
}

const kinds: [SheetKind, string][] = [
  ["document", "Belge"],
  ["list", "Liste"],
  ["crossTab", "Çapraz tablo"],
  ["chart", "Grafik"],
  ["map", "Harita"],
  ["label", "Etiket"],
  ["letter", "Yazı"],
];

export function ExplorerPage() {
  return (
    <Page
      title="Dizinler"
      description="Klasörler ve içindekiler yan yana, masaüstündeki gibi: bir klasör yerinde açılır, üstteki yol nerede olunduğunu söyler ve geri götürür."
    >
      <Demo
        title="Klasörler arasında"
        description="Klasöre basınca içine girilir. Oklar kutudan kutuya, Enter içeri, Backspace yukarı götürür; bir harf o harfle başlayanı bulur. Rapor, fareyle bir klasörün ya da yoldaki bir adımın üstüne bırakılınca taşınır. Üç nokta, sağ tuş ve uzun basış aynı menüyü açar."
        code={`<ExplorerMoves accepts={mayMove} onMove={move}>
  <ExplorerPath root="Raporlar" path={path} onGo={open} end="3 dizin, 12 rapor" />
  <Explorer label={folder.name} onUp={up}>
    <ExplorerItem glyph={<FolderGlyph sheets={2} />} name="Dönemsel Özetler" detail="9 rapor"
      entries={entries} moveId="f:7" dropId="7" onOpen={() => open(7)} />
    <ExplorerItem glyph={<SheetGlyph kind="chart" />} name="Birim Bütçe Grafiği"
      entries={entries} moveId="r:BIRIM-BUTCE" onOpen={show} />
  </Explorer>
</ExplorerMoves>`}
      >
        <Reports />
      </Demo>

      <Demo
        title="Aynı dizinler tek listede"
        description="DataTable'ın ağaç satırları: togglesBranches ile bir dizine basmak onu olduğu yerde açar, rapora basmak raporu. Dallar açıldıkça yüklendiği için dosyaya ekrandakiler değil, exportable.loadAll ile listenin tamamı yazılır; her raporun dizini kendi sütunundadır."
        className="block p-0 md:p-0"
        code={`<DataTable rows={rows} getSubRows={(row) => row.below} expanded={expanded} onExpandedChange={setExpanded}
  togglesBranches onRowClick={show} manual
  exportable={{ loadAll, columns: [{ header: "Dizin", value: (row) => row.place }] }} />`}
      >
        <ReportTree />
      </Demo>

      <Demo
        title="Çizimler"
        description="Klasör vurgu renginin iki tonundadır ve içinde bir şey varsa kâğıtları görünür. Sayfa, üzerinde ne olduğunu uzaktan anlatır; koyu temada da beyazdır."
        code={`<FolderGlyph sheets={0} /> <FolderGlyph sheets={1} /> <FolderGlyph sheets={2} />
<SheetGlyph kind="list" />
<FolderGlyph className="h-4.5 w-6" /> {/* bir satırın başında */}`}
      >
        <div className="flex flex-wrap items-end gap-6">
          {([0, 1, 2] as const).map((sheets) => (
            <FolderGlyph key={sheets} sheets={sheets} />
          ))}
          {kinds.map(([kind, label]) => (
            <span key={kind} className="grid justify-items-center gap-1.5 text-muted-foreground text-xs">
              <SheetGlyph kind={kind} />
              {label}
            </span>
          ))}
        </div>
      </Demo>
    </Page>
  );
}
