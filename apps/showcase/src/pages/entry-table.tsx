import { ActionMenu } from "@kentos/components/common/action-menu";
import {
  type EntryChange,
  type EntryColumn,
  EntryTable,
  type EntryTableProps,
} from "@kentos/components/common/entry-table";
import { EmptyState } from "@kentos/components/common/states";
import { SwitchList, SwitchRow } from "@kentos/components/common/switch-list";
import { formatNumber } from "@kentos/components/lib/format";
import { Button } from "@kentos/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@kentos/components/ui/dialog";
import {
  EllipsisVerticalIcon,
  ListPlusIcon,
  MessageSquareTextIcon,
  TextCursorInputIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

type Line = {
  code: string;
  name: string;
  work: string;
  spent: number;
  before: number;
  next: number | null;
  first: number | null;
  second: number | null;
};

const line = (
  code: string,
  name: string,
  work: string,
  [spent, before, next]: [number, number, number | null],
): Line => ({
  code,
  name,
  work,
  spent,
  before,
  next,
  first: null,
  second: null,
});

/** The estimate of a year that nobody typed: more than the year before it by a rate. */
const grown = (amount: number | null, percent: number) =>
  amount === null ? null : Math.round((amount * (100 + percent)) / 100);
const firstOf = (row: Line) => grown(row.next, 16);
const secondOf = (row: Line) => grown(row.first ?? firstOf(row), 12);

const [gardens, lights] = ["Açık ve yeşil alanların bakımı", "Aydınlatma"];
const lines: Line[] = [
  line("03.02.10", "Kırtasiye ve büro malzemesi", gardens, [182_000, 240_000, 290_000]),
  line("03.02.20", "Su", gardens, [2_480_000, 3_200_000, 4_000_000]),
  line("03.02.30", "Yakıt ve yağ", gardens, [2_950_000, 3_600_000, 4_500_000]),
  line("03.02.60", "Zirai malzeme ve ilaç", gardens, [1_120_000, 1_500_000, null]),
  line(
    "03.05.10",
    "Personel çalıştırılan bakım ve onarım hizmetleri",
    gardens,
    [12_400_000, 15_800_000, 18_500_000],
  ),
  line("03.05.50", "İş makinesi kirası", gardens, [640_000, 800_000, 1_100_000]),
  line("03.02.31", "Elektrik", lights, [2_150_000, 2_800_000, 3_500_000]),
  line("03.07.30", "Bakım ve onarım", lights, [260_000, 300_000, null]),
];

/** What comes in, less what is paid back: these amounts lie below zero, so the sum is a plain sum. */
const income: Line[] = [
  line("01.10", "Kira gelirleri", "", [1_180_000, 1_400_000, 1_750_000]),
  line("01.20", "Bilet gelirleri", "", [540_000, 620_000, 800_000]),
  line("09.10", "İade edilen biletler", "", [-38_000, -45_000, null]),
];
const isRefund = (row: Line) => row.code.startsWith("09");

const rise = (before: number | null, now: number | null) => {
  if (!before || !now) return "";
  const percent = Math.round((now / before - 1) * 100);
  return `${percent < 0 ? "−" : "+"}%${formatNumber(Math.abs(percent))}`;
};

const columns: EntryColumn<Line>[] = [
  { id: "code", header: "Kod", width: "6rem", cell: (row) => row.code },
  { id: "name", header: "Gider", cell: (row) => row.name, mobile: "title" },
  {
    id: "spent",
    header: "2026 harcama",
    width: "7rem",
    value: (row) => row.spent,
    total: true,
    optional: true,
  },
  {
    id: "before",
    header: "2027 bütçe",
    short: "2027",
    width: "7rem",
    value: (row) => row.before,
    total: true,
    mobile: "subtitle",
  },
  {
    id: "next",
    header: "2028 teklifi",
    width: "7.5rem",
    value: (row) => row.next,
    editable: true,
    total: true,
  },
  {
    id: "rise",
    header: "Artış",
    width: "4.25rem",
    align: "end",
    cell: (_, shown) => rise(shown("before"), shown("next")),
    total: (sum, isFilled) => isFilled("next") && rise(sum("before"), sum("next")),
    optional: true,
  },
  {
    id: "menu",
    header: "",
    width: "2.75rem",
    mobile: "trailing",
    cell: (row) => (
      <ActionMenu
        title={row.name}
        entries={[
          { label: "Açıklama ve hesap", icon: MessageSquareTextIcon },
          { type: "separator" },
          { label: "Sil", icon: Trash2Icon, variant: "destructive" },
        ]}
      >
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`${row.name}: işlemler`}
          className="-my-1 align-middle"
        >
          <EllipsisVerticalIcon />
        </Button>
      </ActionMenu>
    ),
  },
];

const years: EntryColumn<Line>[] = [
  { id: "code", header: "Kod", width: "6rem", cell: (row) => row.code },
  { id: "name", header: "Gider", cell: (row) => row.name, mobile: "title" },
  {
    id: "next",
    header: "2028 teklifi",
    width: "7.5rem",
    value: (row) => row.next,
    total: true,
    mobile: "subtitle",
  },
  {
    id: "first",
    header: "2029 tahmini",
    width: "7.5rem",
    value: (row) => row.first,
    fallback: firstOf,
    editable: true,
    total: true,
  },
  {
    id: "second",
    header: "2030 tahmini",
    width: "7.5rem",
    value: (row) => row.second,
    fallback: secondOf,
    editable: true,
    total: true,
  },
];

const estimate: EntryColumn<Line>[] = columns
  .filter(({ id }) => ["code", "name", "before", "next"].includes(id))
  .map((column) => ({
    ...column,
    header: { name: "Gelir", before: "2027 tahmini", next: "2028 tahmini" }[column.id] ?? column.header,
    min: (row) => (isRefund(row) ? -999_999_999 : 0),
    max: (row) => (isRefund(row) ? 0 : 999_999_999),
  }));

/** The proposal without a menu, which nobody changes any more once it is sent. */
const finished = (isSent: boolean): EntryColumn<Line>[] =>
  columns
    .filter(({ id }) => ["code", "name", "before", "next"].includes(id))
    .map((column) => (column.id === "next" ? { ...column, editable: !isSent } : column));

/** What two halves of a year get, of which people type the first in percent. */
const halves: EntryColumn<Line>[] = [
  { id: "name", header: "Gider", cell: (row) => row.name, mobile: "title" },
  {
    id: "before",
    header: "2027 bütçe",
    width: "7rem",
    value: (row) => row.before,
    total: true,
    mobile: "subtitle",
  },
  {
    id: "first",
    header: "İlk yarı (%)",
    width: "9rem",
    value: (row) => row.first,
    fallback: () => 50,
    editable: true,
    max: 100,
    note: (row, shown) => formatNumber(halfOf(row, shown("first"))),
    total: (sum) => formatNumber(sum((row) => halfOf(row, row.first ?? 50))),
  },
  {
    id: "second",
    header: "İkinci yarı (%)",
    width: "9rem",
    value: (row) => 100 - (row.first ?? 50),
    editable: false,
    note: (row, shown) => formatNumber(halfOf(row, shown("second"))),
    total: (sum) => formatNumber(sum((row) => halfOf(row, 100 - (row.first ?? 50)))),
  },
];
const halfOf = (row: Line, percent: number | null) => Math.round((row.before * (percent ?? 0)) / 100);

/** The first two levels of a code, under which the lines of one work stand. */
const kindOf = ({ code }: Line) =>
  code.startsWith("03.02") ? "Mal ve malzeme alımları" : "Hizmet alımları ve bakım";

/** What is left of each amount, which nobody types. */
const leftOver: EntryColumn<Line>[] = [
  {
    id: "code",
    header: "Kod",
    width: "6rem",
    optional: true,
    cell: (row) => <span className="tabular">{row.code}</span>,
  },
  { id: "name", header: "Gider", cell: (row) => row.name, mobile: "title" },
  {
    id: "before",
    header: "2027 bütçe",
    short: "2027",
    width: "7rem",
    value: (row) => row.before,
    total: true,
    mobile: "subtitle",
  },
  {
    id: "left",
    header: "Kalan",
    width: "7.5rem",
    value: (row) => row.before - row.spent,
    editable: false,
    total: true,
  },
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The rows of an application, with a server that takes a moment, and that can be out of reach. */
function useLines({ fails = false, start = lines }: { fails?: boolean; start?: Line[] } = {}) {
  const [rows, setRows] = useState(start);
  const save = async (changes: EntryChange<Line>[]) => {
    await wait(400);
    if (fails) {
      toast.error("Sunucuya ulaşılamadı");
      throw new Error("offline");
    }
    const typedIn = (code: string) => changes.filter((change) => change.row.code === code);
    setRows((all) =>
      all.map((row) => ({
        ...row,
        ...Object.fromEntries(typedIn(row.code).map((change) => [change.columnId, change.value])),
      })),
    );
  };
  const shared = {
    rows,
    getRowId: (row: Line) => row.code,
    rowName: (row: Line) => row.name,
    onSave: save,
    flush: true,
    className: "w-full",
  } satisfies Partial<EntryTableProps<Line>>;
  return shared;
}

export function EntryTablePage() {
  const [fails, setFails] = useState(false);
  const [isSent, setSent] = useState(false);
  const proposal = useLines({ fails });
  const sending = useLines();
  const estimates = useLines();
  const incomes = useLines({ start: income });
  const inWindow = useLines();
  const spread = useLines();
  const states = useLines();
  const reading = useLines();
  const table = useRef<HTMLDivElement>(null);
  const goToEmpty = () =>
    Array.from(table.current?.querySelectorAll("input") ?? [])
      .find(({ value }) => value === "")
      ?.focus();
  return (
    <Page
      title="Tutar yazma tablosu"
      description="Birbiri ardına yazılan sayılar için: Enter alt satıra geçer, oklar komşu hücrelere gider, başka bir tablodan kopyalanan sütun aşağı doğru dolar. Kaydet düğmesi yoktur; sayı, hücreden çıkınca kaydedilir."
    >
      <Demo
        title="Arka arkaya yazılan tutarlar"
        description="Yazılan sütun renklidir, geçmiş yılların sütunları ona bakarak yazmak içindir. Toplamlar yazılana hemen uyar. Kaydedilemeyen sayı hücresinde kalır ve kırmızı olur; Enter yeniden dener, Esc eskisini geri verir. Telefonda her satırda bir alan kalır."
        className="block p-0 md:p-0"
        code={`<EntryTable
  caption="Giderler"
  rows={lines}
  getRowId={(line) => line.code}
  rowName={(line) => line.name}
  groupOf={(line) => line.work}
  columns={[
    { id: "code", header: "Kod", width: "6rem", cell: (line) => line.code },
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    { id: "spent", header: "2026 harcama", width: "7rem", value: (line) => line.spent, total: true, optional: true },
    { id: "before", header: "2027 bütçe", short: "2027", width: "7rem", value: (line) => line.before, total: true, mobile: "subtitle" },
    { id: "next", header: "2028 teklifi", width: "7.5rem", value: (line) => line.next, editable: true, total: true },
    {
      id: "rise", header: "Artış", width: "4.25rem", align: "end", optional: true,
      cell: (_, shown) => rise(shown("before"), shown("next")),
      total: (sum, isFilled) => isFilled("next") && rise(sum("before"), sum("next")),
    },
    { id: "menu", header: "", width: "2.75rem", mobile: "trailing", cell: (line) => <LineMenu line={line} /> },
  ]}
  onSave={(changes) => save(changes)}
/>`}
      >
        <EntryTable
          {...proposal}
          ref={table}
          caption="Giderler"
          columns={columns}
          groupOf={(row) => row.work}
        />
        <div className="grid justify-items-start gap-4 border-t p-4">
          <Button variant="outline" onClick={goToEmpty}>
            <TextCursorInputIcon />
            Boş tutara git
          </Button>
          <SwitchList>
            <SwitchRow
              title="Sunucuya ulaşılamasın"
              description="Yazılan sayı kaydedilemez, ama kaybolmaz."
              checked={fails}
              onCheckedChange={setFails}
            />
          </SwitchList>
        </div>
      </Demo>

      <Demo
        title="Birden çok sütuna yazmak"
        description="Kimsenin yazmadığı tahmin oranla hesaplanır ve soluk durur; yazılan koyudur, silinince hesaplanan geri gelir. Sağ ve sol ok, sayının ucundayken yandaki hücreye geçer. Kopyalanan bir blok hem aşağı hem yana dolar. Telefonda alanlar adın altında durur."
        className="block p-0 md:p-0"
        code={`<EntryTable
  caption="Tahminler"
  columns={[
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    { id: "next", header: "2028 teklifi", width: "7.5rem", value: (line) => line.next, total: true, mobile: "subtitle" },
    { id: "first", header: "2029 tahmini", width: "7.5rem", value: (line) => line.first, fallback: (line) => line.estimate, editable: true, total: true },
    { id: "second", header: "2030 tahmini", width: "7.5rem", value: (line) => line.second, fallback: (line) => line.laterEstimate, editable: true, total: true },
  ]}
  …
/>`}
      >
        <EntryTable {...estimates} caption="Tahminler" columns={years} rows={estimates.rows.slice(0, 5)} />
      </Demo>

      <Demo
        title="Yüzde yazıp tutarı görmek"
        description="note, sayının ne ettiğini onun önünde küçük ve soluk gösterir, toplamı da altında durur; ekran okuyucu onu sayıdan sonra okur. Toplam yüzdeleri değil, onların ettiğini toplar. Kimsenin yazmadığı sütun değer ve notla aynı görünür."
        className="block p-0 md:p-0"
        code={`<EntryTable
  columns={[
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    { id: "before", header: "2027 bütçe", width: "7rem", value: (line) => line.before, total: true, mobile: "subtitle" },
    {
      id: "first", header: "İlk yarı (%)", width: "9rem", value: (line) => line.first, fallback: () => 50, editable: true, max: 100,
      note: (line, shown) => formatNumber(halfOf(line, shown("first"))),
      total: (sum) => formatNumber(sum((line) => halfOf(line, line.first ?? 50))),
    },
  ]}
  …
/>`}
      >
        <EntryTable {...spread} caption="Yarıyıllar" columns={halves} rows={spread.rows.slice(0, 4)} />
      </Demo>

      <Demo
        title="Toplamdan düşen satırlar"
        description="İade gibi satırların tutarı eksidir, bu yüzden toplam düz bir toplamadır. min ve max satıra göre değişir; en çok 0 alan hücre eksi işaretini kendisi koyar, yazılmasa da yapıştırılmasa da."
        className="block p-0 md:p-0"
        code={`<EntryTable
  columns={[
    { id: "name", header: "Gelir", cell: (line) => line.name, mobile: "title" },
    {
      id: "next", header: "2028 tahmini", width: "7.5rem", value: (line) => line.next, editable: true, total: true,
      min: (line) => (line.isRefund ? -999_999_999 : 0),
      max: (line) => (line.isRefund ? 0 : 999_999_999),
    },
  ]}
  …
/>`}
      >
        <EntryTable {...incomes} caption="Gelirler" columns={estimate} />
      </Demo>

      <Demo
        title="Artık yazılmayan tutarlar"
        description="editable={false} ile sütun yerinde kalır, rengi ve alanları gider. Telefonda sayı, alanın yerinde adın yanında durur."
        className="block p-0 md:p-0"
        code={`<EntryTable
  columns={[
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    { id: "next", header: "2028 teklifi", width: "7.5rem", value: (line) => line.next, editable: !isSent, total: true },
  ]}
  …
/>`}
      >
        <EntryTable {...sending} caption="Gönderilen giderler" columns={finished(isSent)} />
        <div className="border-t p-4">
          <SwitchList>
            <SwitchRow
              title="Teklif gönderildi"
              description="Tutarları artık kimse değiştirmez."
              checked={isSent}
              onCheckedChange={setSent}
            />
          </SwitchList>
        </div>
      </Demo>

      <Demo
        title="İç içe başlıklar"
        description="groupOf birden çok başlık döndürürse alt alta dururlar, her biri altındaki bütün satırların toplamıyla. Yalnız en dıştaki renkli şerittir. Kimsenin yazmadığı bir listede asıl bakılan sütun editable: false alır: toplamları koyu durur, telefonda adın yanına geçer."
        className="block p-0 md:p-0"
        code={`<EntryTable
  groupOf={(line) => [line.work, kindOf(line)]}
  columns={[
    { id: "name", header: "Gider", cell: (line) => line.name, mobile: "title" },
    { id: "before", header: "2027 bütçe", width: "7rem", value: (line) => line.before, total: true, mobile: "subtitle" },
    { id: "left", header: "Kalan", width: "7.5rem", value: (line) => line.before - line.spent, editable: false, total: true },
  ]}
  …
/>`}
      >
        <EntryTable
          {...reading}
          caption="Kalan tutarlar"
          columns={leftOver}
          groupOf={(row) => [row.work, kindOf(row)]}
        />
      </Demo>

      <Demo
        title="Pencerede"
        description="Başlık ve toplamlar pencerenin içinde de yerinde kalır. Esc önce yazılan sayıyı geri verir, pencereyi ancak ondan sonra kapatır."
        code={`<DialogBody className="border-y p-0">
  <EntryTable flush className="[--cell-edge:var(--panel-p)]" … />
</DialogBody>
<DialogFooter showCloseButton />`}
      >
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Tahminleri yaz</Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-3xl" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>Gelecek yılların tahminleri</DialogTitle>
            </DialogHeader>
            <DialogBody className="border-y p-0">
              <EntryTable
                {...inWindow}
                caption="Penceredeki tahminler"
                columns={years}
                className="[--cell-edge:var(--panel-p)]"
              />
            </DialogBody>
            <DialogFooter showCloseButton />
          </DialogContent>
        </Dialog>
      </Demo>

      <Demo
        title="Yüklenirken ve boşken"
        description="İlk yüklemede satırların yeri belli olur; satır yoksa empty görünür."
        className="block p-0 md:p-0"
        code={`<EntryTable loading … />
<EntryTable empty={<EmptyState icon={ListPlusIcon} title="Henüz gider yok" />} … />`}
      >
        <EntryTable {...states} caption="Yüklenen giderler" columns={years} rows={[]} loading />
        <div className="border-t">
          <EntryTable
            {...states}
            caption="Boş giderler"
            columns={years}
            rows={[]}
            empty={<EmptyState icon={ListPlusIcon} title="Henüz gider yok" />}
          />
        </div>
      </Demo>
    </Page>
  );
}
