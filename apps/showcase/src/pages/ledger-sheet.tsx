import { Combobox } from "@kentos/components/common/combobox";
import { DatePicker } from "@kentos/components/common/date-picker";
import { KeyValueSelect } from "@kentos/components/common/key-value-select";
import {
  type LedgerChoiceGroup,
  LedgerControl,
  LedgerEntry,
  type LedgerErrors,
  LedgerField,
  LedgerNote,
  LedgerNumber,
  LedgerRow,
  type LedgerSearch,
  LedgerSheet,
  type LedgerSheetHandle,
  type LedgerSubject,
  type LedgerSubjectSearch,
} from "@kentos/components/common/ledger-sheet";
import { memoryKeyValueSource } from "@kentos/components/lib/key-value";
import { type LedgerLine, ledgerGap, ledgerSums } from "@kentos/components/lib/ledger-lines";
import { formatAmount } from "@kentos/components/lib/money";
import { foldText } from "@kentos/components/lib/search";
import { Button } from "@kentos/components/ui/button";
import { Input } from "@kentos/components/ui/input";
import { ArrowRightIcon, CheckIcon, ContactIcon, LandmarkIcon, PlusIcon, WalletIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Demo, Page } from "../demo";

const chart: LedgerChoiceGroup[] = [
  {
    code: "102.01",
    name: "Anadolu Bankası",
    amount: 42_247_945.6,
    choices: [
      {
        code: "102.01.01",
        name: "Ana hesap",
        detail: "vadesiz …5001",
        subject: "Anadolu Bankası",
        mark: "…5001",
        amount: 4_401_830.4,
      },
      {
        code: "102.01.02",
        name: "Kira gelirleri",
        detail: "vadesiz …5002",
        subject: "Anadolu Bankası",
        mark: "…5002",
        amount: 12_846_115.2,
      },
      {
        code: "102.01.03",
        name: "18 Nisan’da döner",
        detail: "vadeli …5010",
        subject: "Anadolu Bankası",
        mark: "…5010",
        amount: 25_000_000,
      },
    ],
  },
  {
    code: "102.02",
    name: "Boğaz Bankası",
    amount: 150_000,
    choices: [
      {
        code: "102.02.01",
        name: "Fatura ödemeleri",
        detail: "vadesiz …3120",
        subject: "Boğaz Bankası",
        mark: "…3120",
        amount: 150_000,
      },
    ],
  },
  {
    code: "320",
    name: "Satıcılar",
    amount: 318_400,
    choices: [
      { code: "320.01", name: "Yurt içi satıcılar", amount: 318_400, picksSubject: true },
      { code: "320.02", name: "Yurt dışı satıcılar", amount: 0, picksSubject: true },
    ],
  },
  {
    code: "360",
    name: "Ödenecek vergiler",
    amount: 41_206.1,
    choices: [
      {
        code: "360.03",
        name: "Damga vergisi",
        amount: 41_206.1,
        picksSubject: true,
        // Each tax goes to the same office.
        subjectId: "f5",
        subject: "Örnek Vergi Dairesi",
        mark: "501",
      },
    ],
  },
  {
    code: "770",
    name: "Genel yönetim giderleri",
    amount: 612_940,
    choices: [
      { code: "770.01", name: "Kırtasiye alımları", amount: 86_400 },
      { code: "770.02", name: "Haberleşme giderleri", amount: 41_320 },
      {
        code: "770.03",
        name: "Uzun adıyla başlayan ve hücresine hiçbir zaman sığmayan bakım ve onarım giderleri",
        amount: 485_220,
      },
      // An expense belongs to a budget, and a debt to a firm.
      { code: "770.04", name: "Kiralar", amount: 74_000, picksSubject: true, subjectHint: "Bütçe" },
    ],
  },
];

/** As a server would answer: by the beginning of a code, or by the words of a name. */
const find: LedgerSearch = async (text) => {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const words = foldText(text).split(" ").filter(Boolean);
  // What a page shows when its server does not answer.
  if (words[0] === "baglanti") throw new Error("No connection.");
  const isNumber = /^[0-9. ]+$/.test(text);
  const typed = text.replaceAll(/[. ]/g, "");
  return {
    groups: chart.flatMap((group) => {
      const choices = group.choices.filter(({ code, name }) =>
        isNumber
          ? code.replaceAll(".", "").startsWith(typed)
          : words.every((word) => foldText(`${group.name} ${name}`).includes(word)),
      );
      return choices.length > 0 ? [{ ...group, choices }] : [];
    }),
  };
};

const firms: LedgerSubject[] = [
  { id: "f1", name: "Yıldız Kırtasiye Ltd. Şti.", detail: "VKN 1234567890", mark: "204118" },
  { id: "f2", name: "Anadolu Akaryakıt A.Ş.", detail: "VKN 2345678901", mark: "188204" },
  { id: "f3", name: "Ayşe Şeker", detail: "TCKN …8901", mark: "91000001" },
  { id: "f4", name: "Yıldız İnşaat, Taahhüt, Otomotiv ve Uluslararası Nakliyat Ltd. Şti.", mark: "301775" },
  { id: "f5", name: "Örnek Vergi Dairesi", detail: "kurum", mark: "501" },
].map((firm) => ({ ...firm, icon: ContactIcon }));

const budgets: LedgerSubject[] = [
  { id: "b1", name: "Merkez ofis", mark: "kalan 120.000,00", icon: WalletIcon },
  {
    id: "b2",
    name: "Saha ekipleri",
    detail: "taslaklarda 9.500,00",
    mark: "kalan 48.250,00",
    icon: WalletIcon,
  },
];

/** The firms of earlier papers, and the whole register for those who look further. An expense asks for its budget. */
const findFirm: LedgerSubjectSearch = async ({ code, text, further }) => {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const words = foldText(text).split(" ").filter(Boolean);
  if (words[0] === "baglanti") throw new Error("No connection.");
  if (code.startsWith("770"))
    return {
      groups: [
        {
          title: "Bütçeler",
          subjects: budgets.filter(({ name }) => words.every((word) => foldText(name).includes(word))),
        },
      ],
    };
  if (words.length === 0)
    return { groups: [{ title: "Bu hesapta en son yazılanlar", subjects: firms.slice(0, 3) }] };
  const has = ({ name, detail, mark }: LedgerSubject) =>
    words.every((word) => foldText(`${name} ${detail ?? ""} ${mark}`).includes(word));
  const used = firms.slice(0, 3).filter(has);
  const others = further || used.length === 0 ? firms.slice(3).filter(has) : [];
  return {
    groups: [
      { title: "Fişlerde geçenler", subjects: used },
      { title: "Kayıtlardan", subjects: others },
    ],
    further: used.length > 0 && !further ? "Bütün kayıtlarda ara" : undefined,
    note: used.length + others.length === 0 ? "Kayıtlarda yok. Yazdığınız gibi kalır." : undefined,
  };
};

const code = (text: string, quiet: boolean) => (
  <span className="tabular">
    <span className={quiet ? "font-semibold" : "font-semibold text-strong"}>{text.slice(0, 3)}</span>
    {text.slice(3)}
  </span>
);

const purchase: LedgerLine[] = [
  { id: "1", code: "770.01", name: "Kırtasiye alımları", text: "Mart ayı", debit: 11_840, credit: null },
  {
    id: "2",
    code: "360.03",
    name: "Damga vergisi",
    picksSubject: true,
    subjectId: "f5",
    subject: "Örnek Vergi Dairesi",
    subjectOfCode: true,
    text: "binde 9,48",
    debit: null,
    credit: 93.54,
  },
  {
    id: "3",
    code: "320.01",
    name: "Yurt içi satıcılar",
    picksSubject: true,
    subjectId: "f1",
    subject: "Yıldız Kırtasiye Ltd. Şti.",
    text: "",
    debit: null,
    credit: 11_746.46,
  },
];

const many: LedgerLine[] = Array.from({ length: 1_200 }, (_, at) => ({
  id: `m${at}`,
  code: at % 2 === 0 ? "102.01.02" : "320.01",
  name: at % 2 === 0 ? "Kira gelirleri" : "Yurt içi satıcılar",
  subject: at % 2 === 0 ? "Anadolu Bankası" : undefined,
  mark: at % 2 === 0 ? "…5002" : undefined,
  text: `Kayıt ${at + 1}`,
  debit: at % 2 === 0 ? 1_250.5 + at : null,
  credit: at % 2 === 0 ? null : 1_250.5 + at - 1,
}));

const units = ["Satın alma", "Muhasebe", "Depo"].map((label) => ({ value: label, label }));

function Head({
  text,
  onTextChange,
  error,
}: {
  text: string;
  onTextChange: (text: string) => void;
  error?: string;
}) {
  const [day, setDay] = useState<Date | null>(new Date(2028, 2, 14));
  const [unit, setUnit] = useState<string | null>("Satın alma");
  return (
    <>
      <LedgerField from="code" label="İşlemin günü" required>
        <DatePicker value={day} onValueChange={setDay} />
      </LedgerField>
      <LedgerField from="name" label="Birim" required>
        <Combobox options={units} value={unit} onValueChange={setUnit} placeholder="Birim seçin" />
      </LedgerField>
      <LedgerField from="text" label="Belge" wide>
        <Input defaultValue="Fatura A2028000118" />
      </LedgerField>
      <LedgerField from="code" to="text" label="Açıklama" required wide error={error}>
        <Input value={text} onChange={(event) => onTextChange(event.target.value)} />
      </LedgerField>
    </>
  );
}

function Change({ before, after }: { before: number; after: number }) {
  const format = { decimalSeparator: ",", groupSeparator: ".", fractionDigits: 2 };
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 tabular">
      <span className="text-muted-foreground">{formatAmount(before, format)}</span>
      <ArrowRightIcon aria-hidden className="size-3.5 text-muted-foreground" />
      <span className="font-semibold">{formatAmount(after, format)}</span>
    </span>
  );
}

const cashiers = memoryKeyValueSource(
  [
    { category: "cashiers", key: "1", label: "Elif Doğru" },
    { category: "cashiers", key: "2", label: "Muhammed Abdurrahman Karahanoğulları" },
  ],
  { readOnly: true },
);

/** Whoever signs at the last place is chosen right there, in the frame of its entry. */
function Cashier() {
  const [cashier, setCashier] = useState<string | null>("2");
  return (
    <div className="grid content-start pt-1.5 [--control-h-md:1.5rem]">
      <span className="px-3 text-muted-foreground text-xs max-md:px-4">Kasa</span>
      <LedgerControl>
        <KeyValueSelect
          aria-label="Kasa"
          source={cashiers}
          category="cashiers"
          value={cashier}
          onValueChange={setCashier}
          placeholder="Kasiyer seçin"
          clearable
        />
      </LedgerControl>
    </div>
  );
}

const foot = (
  <>
    <LedgerNote>Yurt içi satıcılara üç aydan eski bir borç var. Önce onu ödeyin.</LedgerNote>
    <LedgerRow title="Kaydedince ne değişir">
      <LedgerEntry label="Satıcılara borcumuz">
        <Change before={318_400} after={330_146.46} />
      </LedgerEntry>
      <LedgerEntry label="Damga vergisi">
        <Change before={41_206.1} after={41_299.64} />
      </LedgerEntry>
    </LedgerRow>
    <LedgerRow
      title="İlgililer"
      action={
        <Button variant="link" size="sm" className="h-6 px-0">
          <PlusIcon aria-hidden />
          Ekle
        </Button>
      }
    >
      <LedgerEntry label="Alacaklı">Yıldız Kırtasiye Ltd. Şti.</LedgerEntry>
      {/* Nothing is paid yet, so the place of the account stays empty. */}
      <span />
      <LedgerEntry label="Borcumuz">11.746,46</LedgerEntry>
    </LedgerRow>
    <LedgerRow title="İmzalayanlar" layout="five">
      <LedgerEntry label="Düzenleyen">Ayşe Yılmazoğlu</LedgerEntry>
      <LedgerEntry label="Birim sorumlusu">Selma Arslan</LedgerEntry>
      <LedgerEntry label="Yardımcı">Onur Demirkan</LedgerEntry>
      <LedgerEntry label="Muhasebe">Hakan Ersoy</LedgerEntry>
      <Cashier />
    </LedgerRow>
  </>
);

/** What follows from the lines: here each expense once more, on an account of its own. */
const following = (lines: readonly LedgerLine[]): LedgerLine[] => {
  const spent = ledgerSums(lines.filter((line) => line.code.startsWith("770"))).debit;
  if (spent === 0) return [];
  return [
    { id: "a", code: "900.01", name: "Kullanılan bütçe", text: "", debit: spent, credit: null },
    { id: "b", code: "901.01", name: "Bütçe karşılığı", text: "", debit: null, credit: spent },
  ];
};

function Typed() {
  const [lines, setLines] = useState(purchase);
  const [text, setText] = useState("Mart ayı kırtasiye alımı");
  const added = useMemo(() => following(lines), [lines]);
  return (
    <LedgerSheet
      caption="Fişin satırları"
      lines={lines}
      onLinesChange={setLines}
      search={find}
      searchSubject={findFirm}
      subjectIcon={() => ContactIcon}
      added={added}
      addedAction={
        <Button variant="link" size="sm" className="h-6 px-0">
          Ekleme
        </Button>
      }
      formatCode={code}
      groupIcon={(group) => (group.code.startsWith("102") ? LandmarkIcon : undefined)}
      head={<Head text={text} onTextChange={setText} />}
      aside={<LedgerNumber label="Yevmiye no" value="1.204" note="kaydedince kesinleşir" />}
      checks={
        <span className="flex items-center gap-1.5 text-strong max-md:hidden">
          <CheckIcon aria-hidden className="size-4 text-(--status-success-fg)" />
          Belgesi var
        </span>
      }
      labels={{
        empty: "Kod, hesap adı, firma veya banka",
        subject: "Firma ya da kişi",
        added: "Otomatik eklenen satırlar",
        addedSum: "Otomatik satırlarla toplam",
      }}
      foot={foot}
    />
  );
}

function Empty() {
  const [lines, setLines] = useState<LedgerLine[]>([]);
  return (
    <LedgerSheet
      caption="Yeni fişin satırları"
      lines={lines}
      onLinesChange={setLines}
      search={find}
      formatCode={code}
    />
  );
}

function Long() {
  const [lines, setLines] = useState(many);
  return (
    <LedgerSheet
      caption="Uzun fişin satırları"
      lines={lines}
      onLinesChange={setLines}
      search={find}
      added={many.slice(0, 40)}
      formatCode={code}
      aside={<LedgerNumber label="Yevmiye no" value="1" />}
      head={
        <LedgerField from="code" to="text" label="Açıklama" wide>
          <Input defaultValue="Açılış" />
        </LedgerField>
      }
      className="md:h-[32rem]"
    />
  );
}

function Wrong() {
  const [lines, setLines] = useState<LedgerLine[]>([
    { id: "w1", code: "770.01", name: "Kırtasiye alımları", text: "", debit: 500, credit: null },
    { id: "w2", code: "", name: "", text: "Kime ödendiği yazılmış", debit: null, credit: 420 },
    {
      id: "w3",
      code: "102.01.01",
      name: "Ana hesap",
      subject: "Anadolu Bankası",
      mark: "…5001",
      text: "",
      debit: null,
      credit: null,
    },
    {
      id: "w4",
      code: "320.01",
      name: "Yurt içi satıcılar",
      picksSubject: true,
      text: "",
      debit: null,
      credit: 80,
    },
  ]);
  const errors: LedgerErrors = {
    w2: { code: "Hesabı seçin." },
    w3: { credit: "Satırın tutarını yazın." },
    w4: { text: "Kime borçlu olduğunuzu yazın." },
  };
  const sheet = useRef<LedgerSheetHandle>(null);
  const gap = ledgerGap(ledgerSums(lines));
  return (
    <div className="grid gap-3">
      <LedgerSheet
        caption="Hatalı satırlar"
        lines={lines}
        onLinesChange={setLines}
        search={find}
        searchSubject={findFirm}
        errors={errors}
        formatCode={code}
        handle={sheet}
      />
      <div>
        <Button variant="outline" onClick={() => sheet.current?.focusLine(1)}>
          {gap ? "2. satıra git" : "Satırlar eşit"}
        </Button>
      </div>
    </div>
  );
}

export function LedgerSheetPage() {
  return (
    <Page
      title="Defter sayfası"
      description="Satırlarında hesap kodu, borç ve alacak olan kâğıdın kendisi: üstte alanları, altında satırları, toplamları ve dibi aynı dikey çizgilerde durur. Satırlar yalnız klavyeyle yazılır."
    >
      <Demo
        title="Yazılan sayfa"
        description="Kodun başını ya da adından bir parçayı yazın, Enter ile ilerleyin. Satıcı ve vergi hesapları firmayı da sorar: adını yazınca altında bulunur, bulunmayan ad yazı olarak kalır. Boş tutarda soluk duran, iki yanı eşitleyen tutardır: Enter alır, = yazar."
        code={`<LedgerSheet
  caption="Fişin satırları"
  lines={lines}
  onLinesChange={setLines}
  search={find}
  searchSubject={findFirm}
  subjectIcon={() => ContactIcon}
  added={added}
  head={<LedgerField from="code" label="İşlemin günü" required><DatePicker … /></LedgerField>}
  aside={<LedgerNumber label="Yevmiye no" value="1.204" note="kaydedince kesinleşir" />}
  foot={<LedgerRow title="Kaydedince ne değişir">…</LedgerRow>}
/>`}
      >
        <Typed />
      </Demo>
      <Demo
        title="Boş sayfa"
        description="Hep bir boş satır bekler; satır eklemek için düğme yoktur."
        code={`<LedgerSheet caption="Yeni fişin satırları" lines={lines} onLinesChange={setLines} search={find} />`}
      >
        <Empty />
      </Demo>
      <Demo
        title="Uzun sayfa"
        description="1.200 satır kendi içinde kayar. Alanlar ve toplam yerinde durur, yalnız görünen satırlar çizilir."
        code={`<LedgerSheet lines={lines} … className="md:h-[32rem]" />`}
      >
        <Long />
      </Demo>
      <Demo
        title="Hatalı satırlar"
        description="İleti hücrenin üzerinde okunur; sayfa dışarıdan da bir hücreye götürülebilir."
        code={`<LedgerSheet errors={{ [line.id]: { code: "Hesabı seçin." } }} handle={sheet} … />

sheet.current?.focusLine(1);`}
      >
        <Wrong />
      </Demo>
      <Demo
        title="Yalnız okunan sayfa"
        description="onLinesChange verilmezse hiçbir hücre yazılmaz. Seçilmiş firma kendi sayfasına götürebilir."
        code={`<LedgerSheet
  caption="Kaydedilmiş fişin satırları"
  lines={lines}
  added={added}
  formatSubject={(line) => <a href={…}>{line.subject}</a>}
/>`}
      >
        <LedgerSheet
          caption="Kaydedilmiş fişin satırları"
          lines={purchase}
          added={following(purchase)}
          formatCode={code}
          subjectIcon={() => ContactIcon}
          formatSubject={(line) => (
            <a href="#firma" className="hover:underline">
              {line.subject}
            </a>
          )}
          aside={<LedgerNumber label="Yevmiye no" value="1.204" note="14.03.2028" />}
          head={
            <LedgerField from="code" to="text" label="Açıklama" wide>
              <p className="truncate px-3 pb-2 text-sm">Mart ayı kırtasiye alımı</p>
            </LedgerField>
          }
        />
      </Demo>
      <Demo
        title="Telefonda"
        description="Her satır bir bloktur; dokununca kendi penceresinde yazılır."
        code={`<LedgerSheet lines={lines} onLinesChange={setLines} search={find} … />`}
      >
        {/* Its own width decides, so a narrow box shows what a phone does. */}
        <div className="mx-auto w-full max-w-90">
          <PhoneSheet />
        </div>
      </Demo>
    </Page>
  );
}

function PhoneSheet() {
  const [lines, setLines] = useState(purchase);
  return (
    <LedgerSheet
      caption="Telefondaki satırlar"
      lines={lines}
      onLinesChange={setLines}
      search={find}
      searchSubject={findFirm}
      subjectIcon={() => ContactIcon}
      added={following(lines)}
      formatCode={code}
      labels={{ subject: "Firma ya da kişi" }}
    />
  );
}
