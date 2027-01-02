import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { TwoSidedBar } from "@kentos/components/common/two-sided-bar";
import { formatDecimals } from "@kentos/components/lib/format";
import { Demo, Page } from "../demo";

type Account = { code: string; name: string; debit: number; credit: number };

const accounts: Account[] = [
  { code: "100", name: "Kasa", debit: 1_284_300, credit: 1_211_950.5 },
  { code: "102", name: "Banka", debit: 9_840_000, credit: 7_315_402.18 },
  { code: "120", name: "Gelirlerden alacaklar", debit: 4_120_000, credit: 3_975_600 },
  { code: "160", name: "Avanslar", debit: 86_000, credit: 41_500 },
  { code: "320", name: "Borçlar", debit: 6_902_118.4, credit: 8_455_020 },
];

const amount = (value: number) => formatDecimals(value, 2);
const largest = Math.max(...accounts.flatMap(({ debit, credit }) => [debit, credit]));

const columns: DataColumn<Account>[] = [
  { id: "name", header: "Hesap", value: ({ code, name }) => `${code} ${name}`, mobile: "title" },
  {
    id: "debit",
    header: "Borç",
    align: "end",
    width: "9rem",
    value: ({ debit }) => debit,
    cell: ({ debit }) => amount(debit),
  },
  {
    id: "sides",
    header: "",
    exportValue: null,
    width: "11rem",
    mobile: "hidden",
    cell: ({ debit, credit }) => (
      <TwoSidedBar className="[--stem-reach:2rem]" start={debit} end={credit} max={largest} />
    ),
  },
  {
    id: "credit",
    header: "Alacak",
    align: "end",
    width: "9rem",
    value: ({ credit }) => credit,
    cell: ({ credit }) => amount(credit),
  },
];

export function TwoSidedBarPage() {
  return (
    <Page
      title="İki yanlı çubuk"
      description="Karşı karşıya duran iki tutarı bir gövdenin iki yanında gösterir: borç ve alacak, giren ve çıkan. Bütünün bir payı için Doluluk çubuğunu kullanın."
    >
      <Demo
        title="Bir tabloda"
        description="Çubuk iki tutarın arasında durur ve her yanı kendi tutarına uzanır. max bütün satırlarda aynıdır, bu yüzden çubuklar aşağı doğru karşılaştırılır; gövdeler tek çizgide birleşir. Telefonda satır kart olur, yalnız tutarlar kalır."
        code={`const largest = Math.max(...accounts.flatMap(({ debit, credit }) => [debit, credit]));

{
  id: "sides",
  header: "",
  exportValue: null,
  width: "11rem",
  cell: (account) => (
    <TwoSidedBar className="[--stem-reach:2rem]" start={account.debit} end={account.credit} max={largest} />
  ),
}`}
      >
        <DataTable
          caption="Hesaplar"
          columns={columns}
          rows={accounts}
          getRowId={({ code }) => code}
          itemLabel="hesap"
        />
      </Demo>

      <Demo
        title="Tek başına"
        description="Yanında tutar yoksa label ne dediğini söyler; ekran okuyucu onu okur. Çok küçük bir tutar da ince bir çizgi olarak görünür."
        className="grid gap-5"
        code={`<TwoSidedBar label="Giren 840, çıkan 615" start={840} end={615} max={1000} />`}
      >
        <TwoSidedBar label="Giren 840, çıkan 615" start={840} end={615} max={1000} />
        <TwoSidedBar label="Giren 2, çıkan 410" start={2} end={410} max={1000} />
        <TwoSidedBar label="Giren 1.000, çıkan yok" start={1000} end={0} max={1000} />
      </Demo>
    </Page>
  );
}
