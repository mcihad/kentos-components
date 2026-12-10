import type { DataColumn } from "@kentos/components/common/data-table";
import { EntitySelect } from "@kentos/components/common/entity-select";
import { Field } from "@kentos/components/common/field";
import { ForeignSelect } from "@kentos/components/common/foreign-select";
import { KeyValueSelect } from "@kentos/components/common/key-value-select";
import { filterRows, foreignAccessors } from "@kentos/components/lib/foreign-key";
import {
  type KeyValueCategory,
  type KeyValueItem,
  memoryKeyValueSource,
} from "@kentos/components/lib/key-value";
import { formatMoney } from "@kentos/components/lib/money";
import { Badge } from "@kentos/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

// ── Key-value lists ──────────────────────────────────────────────────────

const categories: KeyValueCategory[] = [
  { key: "birim-tipi", label: "Birim tipi", description: "Stok ve hizmet miktarları" },
  { key: "stok-tipi", label: "Stok tipi", description: "Stok kartının türü" },
  { key: "evrak-tipi", label: "Evrak tipi", description: "Gelen ve giden evrak" },
  { key: "odeme-sekli", label: "Ödeme şekli", description: "Sistem listesi; eklenemez", extensible: false },
];

const seed: KeyValueItem[] = [
  { category: "birim-tipi", key: "ADET", label: "Adet", order: 1 },
  { category: "birim-tipi", key: "KG", label: "Kilogram", description: "1000 g", order: 2 },
  { category: "birim-tipi", key: "TON", label: "Ton", order: 3 },
  { category: "birim-tipi", key: "METRE", label: "Metre", order: 4 },
  { category: "birim-tipi", key: "M2", label: "Metrekare", order: 5 },
  { category: "birim-tipi", key: "M3", label: "Metreküp", order: 6 },
  { category: "birim-tipi", key: "LITRE", label: "Litre", order: 7 },
  { category: "birim-tipi", key: "PAKET", label: "Paket", order: 8 },
  { category: "birim-tipi", key: "TAKIM", label: "Takım", order: 9, active: false },
  { category: "stok-tipi", key: "HAMMADDE", label: "Hammadde", order: 1 },
  { category: "stok-tipi", key: "SARF", label: "Sarf malzemesi", order: 2 },
  { category: "stok-tipi", key: "DEMIRBAS", label: "Demirbaş", order: 3 },
  { category: "stok-tipi", key: "YEDEK_PARCA", label: "Yedek parça", order: 4 },
  { category: "evrak-tipi", key: "DILEKCE", label: "Dilekçe" },
  { category: "evrak-tipi", key: "RESMI_YAZI", label: "Resmî yazı" },
  { category: "evrak-tipi", key: "TUTANAK", label: "Tutanak" },
  { category: "odeme-sekli", key: "NAKIT", label: "Nakit", order: 1 },
  { category: "odeme-sekli", key: "KART", label: "Kredi kartı", order: 2 },
  { category: "odeme-sekli", key: "HAVALE", label: "Havale / EFT", order: 3 },
];

// One source for the whole page: both demos read it and see each other's additions.
const lists = memoryKeyValueSource(seed, { delay: 350 });

function KeyValueDemo() {
  const [unit, setUnit] = useState<string | null>("KG");
  const [stock, setStock] = useState<string | null>(null);
  return (
    <Demo
      title="Değer listesi"
      description="KeyValueSelect kategoriye göre bir anahtar–değer listesinden seçer: birim tipi, stok tipi gibi. Kayıt değerin kodunu (KG) saklar, alan adını (Kilogram) gösterir. Aradığınız değer yoksa alana bitişik + ile ad ve kod girip ekleyin; kod addan önerilir. Ya da arayıp “Koli” ekle satırını seçin, değer önerilen kodla hemen eklenir ve seçilir. Kullanımdan kalkmış değerler önerilmez ama eski kayıtta görünmeye devam eder. Liste bir KeyValueSource'tan gelir: burada bellekte tutulur, uygulamada API'dir. Aynı kaynağı ve kategoriyi okuyan alanlar listeyi bir kez yükler ve birbirinin eklediğini görür."
      className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
      code={`const lists = memoryKeyValueSource(seed); // uygulamada: { list, create } bir API'ye

<Field label="Birim" htmlFor="unit" hint={\`Kayıtta: \${unit ?? "—"}\`}>
  <KeyValueSelect id="unit" source={lists} category="birim-tipi" value={unit} onValueChange={setUnit} />
</Field>
<Field label="Stok tipi" htmlFor="stock">
  <KeyValueSelect id="stock" source={lists} category="stok-tipi" value={stock}
    onValueChange={setStock} clearable onAdded={(item) => toast.success(\`\${item.label} eklendi\`)} />
</Field>`}
    >
      <Field label="Birim" htmlFor="kv-unit" hint={`Kayıtta saklanan: ${unit ?? "—"}`}>
        <KeyValueSelect
          id="kv-unit"
          source={lists}
          category="birim-tipi"
          categories={categories}
          value={unit}
          onValueChange={setUnit}
          placeholder="Birim seçin"
          onAdded={(item) => toast.success(`${item.label} birim tiplerine eklendi`)}
        />
      </Field>
      <Field label="Stok tipi" htmlFor="kv-stock" hint={`Kayıtta saklanan: ${stock ?? "—"}`}>
        <KeyValueSelect
          id="kv-stock"
          source={lists}
          category="stok-tipi"
          categories={categories}
          value={stock}
          onValueChange={setStock}
          placeholder="Stok tipi seçin"
          clearable
          onAdded={(item) => toast.success(`${item.label} stok tiplerine eklendi`)}
        />
      </Field>
    </Demo>
  );
}

function KeyValueCategoryDemo() {
  const [category, setCategory] = useState("evrak-tipi");
  const [value, setValue] = useState<string | null>("DILEKCE");
  return (
    <Demo
      title="Listesi de seçilen değer"
      description="categories ve onCategoryChange verilince alanın önüne bir liste seçici gelir: önce anahtar (hangi liste), sonra değer. Liste değişince değer boşalır ve yeni listenin değerleri yüklenir. Telefonda iki seçici alt alta durur. extensible: false bir sistem listesidir (Ödeme şekli): + görünmez, yalnız seçilir."
      className="grid w-full max-w-xl"
      code={`<KeyValueSelect
  source={lists}
  categories={categories}
  category={category}
  onCategoryChange={setCategory}
  value={value}
  onValueChange={setValue}
/>`}
    >
      <Field label="Liste ve değer" hint={`Kayıtta saklanan: ${category} / ${value ?? "—"}`}>
        <KeyValueSelect
          source={lists}
          categories={categories}
          category={category}
          onCategoryChange={setCategory}
          value={value}
          onValueChange={setValue}
          aria-label="Değer"
        />
      </Field>
    </Demo>
  );
}

// ── Records ──────────────────────────────────────────────────────────────

type Taxpayer = {
  id: string;
  name: string;
  taxId: string;
  kind: "Gerçek" | "Tüzel";
  district: string;
  neighbourhood: string;
  phone: string;
  debt: number;
};

const firstNames = [
  "Ayşe",
  "Mehmet",
  "Zeynep",
  "Ali",
  "Elif",
  "Mustafa",
  "Fatma",
  "Emre",
  "Selin",
  "Hakan",
  "Merve",
  "Burak",
];
const lastNames = ["Yılmaz", "Kaya", "Demir", "Çelik", "Şahin", "Yıldız", "Öztürk", "Aydın", "Arslan", "Koç"];
const companies = [
  "Ege Yapı A.Ş.",
  "Kuzey İnşaat Ltd. Şti.",
  "Mavi Gıda A.Ş.",
  "Anadolu Lojistik Ltd. Şti.",
  "Güneş Enerji A.Ş.",
];
const districts = [
  ["Nilüfer", "Beşevler"],
  ["Nilüfer", "Görükle"],
  ["Osmangazi", "Çekirge"],
  ["Yıldırım", "Mimarsinan"],
  ["Mudanya", "Güzelyalı"],
] as const;

const taxpayers: Taxpayer[] = Array.from({ length: 64 }, (_, i) => {
  const company = i % 6 === 5;
  const [district, neighbourhood] = districts[i % districts.length] ?? ["Nilüfer", "Beşevler"];
  return {
    id: `m${i + 1}`,
    name: company
      ? (companies[i % companies.length] ?? "")
      : `${firstNames[i % firstNames.length]} ${lastNames[(i * 7) % lastNames.length]}`,
    taxId: company ? String(4_810_000_000 + i * 7919) : String(10_000_000_000 + i * 104_729 * 3),
    kind: company ? "Tüzel" : "Gerçek",
    district,
    neighbourhood,
    phone: `0532 ${String(100 + i).padStart(3, "0")} ${String(10 + (i % 80)).padStart(2, "0")} ${String(20 + (i % 70)).padStart(2, "0")}`,
    debt: (i * 3517) % 9 === 0 ? 0 : ((i * 7331) % 48_000) * 100 + 4_250,
  };
});

const taxpayerColumns: DataColumn<Taxpayer>[] = [
  { id: "name", header: "Ad soyad / unvan", value: (t) => t.name, sortable: true, mobile: "title" },
  { id: "taxId", header: "TCKN / VKN", value: (t) => t.taxId, mobile: "subtitle", className: "tabular" },
  {
    id: "kind",
    header: "Tür",
    value: (t) => t.kind,
    cell: (t) => <Badge variant={t.kind === "Tüzel" ? "info" : "secondary"}>{t.kind}</Badge>,
    mobile: "trailing",
  },
  {
    id: "neighbourhood",
    header: "Mahalle",
    value: (t) => `${t.neighbourhood}, ${t.district}`,
    sortable: true,
  },
  { id: "phone", header: "Telefon", value: (t) => t.phone, hidden: true },
  {
    id: "debt",
    header: "Borç",
    value: (t) => t.debt,
    cell: (t) => (t.debt ? formatMoney(t.debt / 100) : <span className="text-subtle">—</span>),
    align: "end",
    sortable: true,
  },
];

function EntityDemo() {
  const [payer, setPayer] = useState<Taxpayer | null>(taxpayers[3] ?? null);
  return (
    <Demo
      title="Tablodan kayıt seçimi"
      description="EntitySelect başka bir tablodan kayıt seçtirir. Alan seçili kaydı gösterir; dokununca kayıtlar aranabilir bir tabloda açılır: masaüstünde geniş bir pencere, telefonda alttan açılan uzun sayfa ve kitin telefon listesi. Bir satıra tıklamak ya da Enter seçer; aramadan ok tuşlarıyla satırlara inilir, aramada Enter ilk satırı seçer. Sütunlar sıralanır, gizlenir; sayfalama ve arama tarayıcıda ya da onSearchChange ve pagination ile sunucuda çalışır."
      className="grid w-full max-w-md"
      code={`<EntitySelect
  value={payer}
  onValueChange={setPayer}
  rows={taxpayers}
  columns={taxpayerColumns}
  getRowId={(t) => t.id}
  getLabel={(t) => t.name}
  getDetail={(t) => t.taxId}
  title="Mükellef seçin"
  itemLabel="mükellef"
  searchPlaceholder="Ad, TCKN/VKN ya da mahalle"
  clearable
/>`}
    >
      <Field
        label="Mükellef"
        htmlFor="es-payer"
        hint={payer ? `Kayıtta saklanan: ${payer.id} · ${payer.neighbourhood}` : "Seçilmedi."}
      >
        <EntitySelect
          id="es-payer"
          value={payer}
          onValueChange={setPayer}
          rows={taxpayers}
          columns={taxpayerColumns}
          getRowId={(t) => t.id}
          getLabel={(t) => t.name}
          getDetail={(t) => t.taxId}
          title="Mükellef seçin"
          placeholder="Mükellef seçin"
          itemLabel="mükellef"
          searchPlaceholder="Ad, TCKN/VKN ya da mahalle"
          clearable
        />
      </Field>
    </Demo>
  );
}

// ── Foreign keys ─────────────────────────────────────────────────────────

type Unit = { id: number; kod: string; ad: string; mudurluk: string; personel: number };

const units: Unit[] = [
  ["FEN", "Fen İşleri Müdürlüğü", "Teknik Hizmetler", 182],
  ["IMAR", "İmar ve Şehircilik Müdürlüğü", "Teknik Hizmetler", 64],
  ["PARK", "Park ve Bahçeler Müdürlüğü", "Teknik Hizmetler", 141],
  ["ZAB", "Zabıta Müdürlüğü", "Kamu Düzeni", 97],
  ["ITF", "İtfaiye Daire Başkanlığı", "Kamu Düzeni", 233],
  ["MALI", "Mali Hizmetler Müdürlüğü", "Destek Hizmetleri", 48],
  ["IK", "İnsan Kaynakları ve Eğitim Müdürlüğü", "Destek Hizmetleri", 31],
  ["BIM", "Bilgi İşlem Müdürlüğü", "Destek Hizmetleri", 26],
  ["YAZI", "Yazı İşleri Müdürlüğü", "Destek Hizmetleri", 19],
  ["KULT", "Kültür ve Sosyal İşler Müdürlüğü", "Sosyal Hizmetler", 44],
  ["SAG", "Sağlık İşleri Müdürlüğü", "Sosyal Hizmetler", 58],
  ["CEV", "Çevre Koruma ve Kontrol Müdürlüğü", "Teknik Hizmetler", 73],
  ["EMLAK", "Emlak ve İstimlak Müdürlüğü", "Teknik Hizmetler", 22],
  ["HUK", "Hukuk İşleri Müdürlüğü", "Destek Hizmetleri", 15],
  ["ULAS", "Ulaşım Hizmetleri Müdürlüğü", "Teknik Hizmetler", 88],
].map(([kod, ad, mudurluk, personel], i) => ({
  id: 10 + i,
  kod: String(kod),
  ad: String(ad),
  mudurluk: String(mudurluk),
  personel: Number(personel),
}));

// What a metadata-driven form would read from the table description.
const unitKey = foreignAccessors<Unit>({
  table: "birimler",
  keyField: "id",
  display: "{kod} – {ad}",
  description: "mudurluk",
  searchFields: ["kod", "ad", "mudurluk"],
});

/** Pretends to be the API: answers 300 ms later. */
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });
const searchUnits = async (query: string, signal: AbortSignal) => {
  await wait(300, signal);
  return filterRows(units, query, unitKey.getSearchText);
};
const resolveUnit = async (id: string, signal: AbortSignal) => {
  await wait(500, signal);
  return units.find((u) => String(u.id) === id) ?? null;
};

const unitColumns: DataColumn<Unit>[] = [
  { id: "kod", header: "Kod", value: (u) => u.kod, sortable: true, mobile: "trailing", width: "7rem" },
  { id: "ad", header: "Birim", value: (u) => u.ad, sortable: true, mobile: "title" },
  { id: "mudurluk", header: "Hizmet grubu", value: (u) => u.mudurluk, sortable: true, mobile: "subtitle" },
  { id: "personel", header: "Personel", value: (u) => u.personel, align: "end", sortable: true },
];

function ForeignDemo() {
  // An edit form opens with the stored key only; the field looks its row up.
  const [unitId, setUnitId] = useState<string | null>("17");
  const [parentId, setParentId] = useState<string | null>(null);
  return (
    <Demo
      title="Yabancı anahtar"
      description="ForeignSelect bir kaydın sakladığı yabancı anahtarı seçer: değer anahtardır (17), alan onun anlamını gösterir (BIM – Bilgi İşlem Müdürlüğü). Neyin gösterileceğini tablonun tanımı söyler: foreignAccessors({ keyField: “id”, display: “{kod} – {ad}” }) erişimcileri meta veriden kurar. Düzenleme formu yalnız anahtarla açılır; yüklü satırlarda olmayan anahtarın satırını resolve bir kez getirir. Hızlı arama alanın altında açılır (telefonda alttan sayfa); columns verilince bitişik düğme bütün tabloyu açar."
      className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
      code={`const unitKey = foreignAccessors<Unit>({
  table: "birimler", keyField: "id", display: "{kod} – {ad}", description: "mudurluk",
});

<ForeignSelect
  value={unitId}                      // "17": kayıtta saklanan
  onValueChange={(id) => setUnitId(id)}
  {...unitKey}
  search={(q, signal) => api.birimler(q, signal)}
  resolve={(id, signal) => api.birim(id, signal)}
  columns={unitColumns}               // "Tabloda ara"
  placeholder="Birim seçin"
  itemLabel="birim"
/>`}
    >
      <Field
        label="Birim (sunucuda arar)"
        htmlFor="fk-unit"
        hint={`Kayıtta saklanan: birim_id = ${unitId ?? "null"}`}
      >
        <ForeignSelect
          id="fk-unit"
          value={unitId}
          onValueChange={(id) => setUnitId(id)}
          {...unitKey}
          search={searchUnits}
          resolve={resolveUnit}
          columns={unitColumns}
          placeholder="Birim seçin"
          itemLabel="birim"
          clearable
        />
      </Field>
      <Field
        label="Üst birim (dizi)"
        htmlFor="fk-parent"
        hint={`Kayıtta saklanan: ust_birim_id = ${parentId ?? "null"}`}
      >
        <ForeignSelect
          id="fk-parent"
          value={parentId}
          onValueChange={(id) => setParentId(id)}
          {...unitKey}
          getLabel={(u) => u.ad}
          rows={units}
          placeholder="Üst birim seçin"
          itemLabel="birim"
          clearable
        />
      </Field>
    </Demo>
  );
}

export function RecordPickersPage() {
  return (
    <Page
      title="Kayıt seçiciler"
      description="Başka bir listeden ya da tablodan değer seçen alanlar: kategoriye göre anahtar–değer listeleri (yerinde ekleme ile), tablodan kayıt seçimi ve yabancı anahtar alanları."
    >
      <KeyValueDemo />
      <KeyValueCategoryDemo />
      <EntityDemo />
      <ForeignDemo />
    </Page>
  );
}
