import { AdvancedFilterButton, AdvancedFilterPanel } from "@kentos/components/common/advanced-filter";
import { MultiSelect } from "@kentos/components/common/combobox";
import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { EntityMultiSelect } from "@kentos/components/common/entity-select";
import { FilterBar, type FilterFacet, type FilterValues } from "@kentos/components/common/filter-bar";
import { FilterBuilder, type FilterValueEditorProps } from "@kentos/components/common/filter-builder";
import { formatDayNumeric } from "@kentos/components/lib/date";
import {
  countConditions,
  emptyFilter,
  type FilterField,
  type FilterGroup,
  fromWire,
  newCondition,
  parseFilter,
  serializeFilter,
  toWire,
  type WireCondition,
  type WireGroup,
  withoutValues,
} from "@kentos/components/lib/filter";
import { formatMoney } from "@kentos/components/lib/money";
import { foldText } from "@kentos/components/lib/search";
import { Badge } from "@kentos/components/ui/badge";
import { type ReactNode, useMemo, useState } from "react";
import { Demo, Page } from "../demo";

// ── Sample: applications for a workplace licence ─────────────────────────

type Licence = {
  no: string;
  applicant: string;
  kind: "NEW" | "TRANSFER" | "CHANGE";
  area: number;
  fee: number;
  appliedOn: string;
  inspected: boolean | null;
  neighbourhood: string;
  inspector: string | null;
};

const kinds = { NEW: "Yeni", TRANSFER: "Devir", CHANGE: "Değişiklik" } as const;
const neighbourhoods = [
  { value: "BESEVLER", label: "Beşevler" },
  { value: "GORUKLE", label: "Görükle" },
  { value: "CEKIRGE", label: "Çekirge" },
  { value: "MIMARSINAN", label: "Mimarsinan" },
  { value: "GUZELYALI", label: "Güzelyalı" },
];
type Inspector = { id: string; name: string; unit: string };
const inspectors: Inspector[] = [
  { id: "d1", name: "Hakan Yıldız", unit: "Zabıta" },
  { id: "d2", name: "Selin Koç", unit: "Zabıta" },
  { id: "d3", name: "Emre Aydın", unit: "İmar" },
  { id: "d4", name: "Ayşe Demir", unit: "Sağlık" },
];
const applicants = [
  "Ege Kafe",
  "Kuzey Fırın",
  "Mavi Market",
  "Anadolu Eczanesi",
  "Güneş Kırtasiye",
  "Çınar Lokantası",
];

const licences: Licence[] = Array.from({ length: 36 }, (_, i) => ({
  no: `2026/${String(1041 + i * 7)}`,
  applicant: `${applicants[i % applicants.length]} ${i % 4 === 0 ? "Şubesi" : ""}`.trim(),
  kind: (["NEW", "TRANSFER", "CHANGE"] as const)[i % 3] ?? "NEW",
  area: 40 + ((i * 37) % 260),
  fee: 1_250 + ((i * 7331) % 9_000),
  appliedOn: `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + ((i * 5) % 28)).padStart(2, "0")}`,
  inspected: i % 5 === 0 ? null : i % 2 === 0,
  neighbourhood: neighbourhoods[i % neighbourhoods.length]?.value ?? "BESEVLER",
  inspector: i % 6 === 0 ? null : (inspectors[i % inspectors.length]?.id ?? null),
}));

const fields: FilterField[] = [
  {
    name: "applicant",
    label: "Başvuran",
    type: "text",
    operators: ["contains", "notContains", "equal", "notEqual", "startsWith", "endsWith"],
  },
  {
    name: "kind",
    label: "Tür",
    type: "choice",
    operators: ["in", "notIn"],
    choices: Object.entries(kinds).map(([code, name]) => ({ code, name })),
  },
  {
    name: "area",
    label: "Alan (m²)",
    type: "number",
    integer: true,
    operators: [
      "equal",
      "notEqual",
      "greaterThan",
      "greaterThanOrEqual",
      "lessThan",
      "lessThanOrEqual",
      "between",
    ],
  },
  {
    name: "fee",
    label: "Harç",
    type: "number",
    operators: ["equal", "greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual", "between"],
  },
  {
    name: "appliedOn",
    label: "Başvuru tarihi",
    type: "date",
    operators: [
      "equal",
      "notEqual",
      "greaterThan",
      "greaterThanOrEqual",
      "lessThan",
      "lessThanOrEqual",
      "between",
    ],
  },
  { name: "inspected", label: "Denetlendi", type: "boolean", operators: ["equal", "isEmpty", "isNotEmpty"] },
  {
    name: "neighbourhood",
    label: "Mahalle",
    type: "valueList",
    valueList: "mahalle",
    operators: ["in", "notIn"],
  },
  {
    name: "inspector",
    label: "Denetçi",
    type: "records",
    records: "denetciler",
    operators: ["in", "notIn", "isEmpty", "isNotEmpty"],
  },
];

// What a server does with the JSON, in the browser for the sample.
const order = (a: unknown, b: unknown) => {
  const [x, y] = [a as number | string, b as number | string];
  return x < y ? -1 : x > y ? 1 : 0;
};

function matches(row: Licence, node: WireGroup | WireCondition): boolean {
  if ("conditions" in node) {
    return node.match === "and"
      ? node.conditions.every((child) => matches(row, child))
      : node.conditions.some((child) => matches(row, child));
  }
  const value = row[node.field as keyof Licence];
  const given = node.value;
  const text = (v: unknown) => foldText(String(v ?? ""));
  const list = Array.isArray(given) ? given.map(String) : [];
  switch (node.operator) {
    case "isEmpty":
      return value === null || value === "";
    case "isNotEmpty":
      return value !== null && value !== "";
    case "contains":
      return text(value).includes(text(given));
    case "notContains":
      return !text(value).includes(text(given));
    case "startsWith":
      return text(value).startsWith(text(given));
    case "endsWith":
      return text(value).endsWith(text(given));
    case "equal":
      return typeof value === "string" ? text(value) === text(given) : value === given;
    case "notEqual":
      return typeof value === "string" ? text(value) !== text(given) : value !== given;
    case "in":
      return value !== null && list.includes(String(value));
    case "notIn":
      return value === null || !list.includes(String(value));
    case "between": {
      const [from, to] = Array.isArray(given) ? given : [];
      return value !== null && order(value, from) >= 0 && order(value, to) <= 0;
    }
    case "greaterThan":
      return value !== null && order(value, given) > 0;
    case "greaterThanOrEqual":
      return value !== null && order(value, given) >= 0;
    case "lessThan":
      return value !== null && order(value, given) < 0;
    case "lessThanOrEqual":
      return value !== null && order(value, given) <= 0;
  }
}

const strings = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

/** The form's own components for the lists only the app knows: the values of a list and the records of another table. */
function renderValue(props: FilterValueEditorProps): ReactNode | undefined {
  if (props.field.type === "valueList") {
    return (
      <MultiSelect
        id={props.id}
        aria-label={props.label}
        options={neighbourhoods}
        value={strings(props.value)}
        onValueChange={props.onValueChange}
        mobile={props.mobile}
      />
    );
  }
  if (props.field.type === "records") {
    const chosen = inspectors.filter((inspector) => strings(props.value).includes(inspector.id));
    return (
      <EntityMultiSelect
        id={props.id}
        aria-label={props.label}
        value={chosen}
        onValueChange={(rows) => props.onValueChange(rows.map((row) => row.id))}
        rows={inspectors}
        columns={[
          { id: "name", header: "Ad soyad", value: (row) => row.name, mobile: "title" },
          { id: "unit", header: "Birim", value: (row) => row.unit, mobile: "subtitle" },
        ]}
        getRowId={(row) => row.id}
        getLabel={(row) => row.name}
        title="Denetçi seçin"
        itemLabel="denetçi"
        mobile={props.mobile}
      />
    );
  }
  return undefined;
}

const columns: DataColumn<Licence>[] = [
  { id: "no", header: "Başvuru no", value: (row) => row.no, mobile: "subtitle", className: "tabular" },
  { id: "applicant", header: "Başvuran", value: (row) => row.applicant, mobile: "title" },
  {
    id: "kind",
    header: "Tür",
    value: (row) => kinds[row.kind],
    cell: (row) => <Badge variant="secondary">{kinds[row.kind]}</Badge>,
  },
  { id: "area", header: "Alan (m²)", value: (row) => row.area, align: "end" },
  { id: "fee", header: "Harç", value: (row) => row.fee, cell: (row) => formatMoney(row.fee), align: "end" },
  {
    id: "appliedOn",
    header: "Başvuru tarihi",
    value: (row) => row.appliedOn,
    cell: (row) => formatDayNumeric(new Date(`${row.appliedOn}T00:00`)),
    className: "tabular",
  },
  {
    id: "inspector",
    header: "Denetçi",
    value: (row) => inspectors.find((inspector) => inspector.id === row.inspector)?.name ?? "—",
  },
];

/** The list with its filters; `structure` are the fields of a form that is filled in again and again. */
function LicenceList({ caption, structure }: { caption: string; structure?: WireGroup }) {
  const [search, setSearch] = useState("");
  const [facets, setFacets] = useState<FilterValues>({});
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterGroup>(() =>
    structure ? fromWire(structure) : { ...emptyFilter(), conditions: [newCondition()] },
  );
  const [applied, setApplied] = useState<string | undefined>(undefined);
  const rows = useMemo(() => {
    const wire = applied ? (JSON.parse(applied) as WireGroup) : null;
    const kind = typeof facets.kind === "string" ? facets.kind : null;
    return licences.filter(
      (row) =>
        (!search || foldText(row.applicant).includes(foldText(search))) &&
        (!kind || row.kind === kind) &&
        (!wire || matches(row, wire)),
    );
  }, [applied, facets, search]);
  const facetList: FilterFacet[] = [
    { id: "kind", label: "Tür", options: Object.entries(kinds).map(([value, label]) => ({ value, label })) },
  ];
  const clearConditions = () => {
    setDraft(structure ? withoutValues(draft) : { ...emptyFilter(), conditions: [newCondition()] });
    setApplied(undefined);
  };

  return (
    <>
      <FilterBar
        joined
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Başvuran"
        facets={facetList}
        values={facets}
        onValuesChange={setFacets}
        filtered={applied !== undefined}
        onClear={() => {
          setSearch("");
          setFacets({});
          clearConditions();
        }}
        summary={`${rows.length} başvuru`}
        trailing={
          <AdvancedFilterButton
            joined
            count={countConditions(parseFilter(applied))}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          />
        }
      />
      <DataTable
        caption={caption}
        columns={columns}
        rows={rows}
        getRowId={(row) => row.no}
        pageSize={8}
        itemLabel="başvuru"
      />
      <AdvancedFilterPanel
        open={open}
        onOpenChange={setOpen}
        fields={fields}
        value={draft}
        onValueChange={setDraft}
        view={structure ? "form" : "builder"}
        renderValue={renderValue}
        applied={serializeFilter(draft) === applied}
        found={`${rows.length} başvuru`}
        onApply={() => setApplied(serializeFilter(draft))}
        onClear={clearConditions}
      />
    </>
  );
}

function AdvancedFilterDemo() {
  return (
    <Demo
      title="Gelişmiş filtre"
      description="Temel filtrelerin yanında her listede “Gelişmiş filtre” çipi durur ve uygulanan koşulların sayısını gösterir. Herhangi biri uygulanınca “Filtreleri temizle” görünür ve hepsini birden kaldırır. Masaüstünde panel sağdan karartmasız açılır: sayfa kullanılabilir kalır, sayfaya tıklamak paneli kapatmaz, “Uygula” listeyi değiştirir, panel açık kalır ve altında kaç kayıt bulunduğunu söyler; çip, × ya da Esc kapatır. Panel her koşulu tek satırda gösterecek genişlikte açılır ve başlığı üst çubukla aynı yüksekliktedir; kenarından daraltılınca değer alt satıra iner ve panel genişliğini hatırlar. Telefonda alttan açılan sayfadır ve “Uygula” ile kapanır. Eksik koşullar gönderilmez."
      className="grid w-full gap-3"
      code={`<FilterBar joined search={search} onSearchChange={setSearch} facets={facets} values={values} onValuesChange={setValues}
  filtered={applied !== undefined}
  onClear={clearEverything}
  trailing={<AdvancedFilterButton joined count={countConditions(applied)} aria-expanded={open} onClick={() => setOpen(!open)} />}
/>
<AdvancedFilterPanel
  open={open}
  onOpenChange={setOpen}
  fields={fields}
  value={draft}
  onValueChange={setDraft}
  renderValue={renderValue}
  applied={serializeFilter(draft) === applied}
  found={\`\${rows.length} başvuru\`}
  onApply={() => setApplied(serializeFilter(draft))}
  onClear={() => { setDraft(emptyFilter()); setApplied(undefined); }}
/>`}
    >
      <LicenceList caption="Ruhsat başvuruları" />
    </Demo>
  );
}

// What a person chose once with the builder: the fields and their comparisons, without values.
const dailyForm: WireGroup = {
  match: "and",
  conditions: [
    { field: "applicant", operator: "contains" },
    { field: "neighbourhood", operator: "in" },
    { field: "appliedOn", operator: "between" },
    { field: "area", operator: "greaterThanOrEqual" },
    { field: "inspected", operator: "equal" },
    { field: "inspector", operator: "in" },
  ],
};

function FilterFormDemo() {
  return (
    <Demo
      title="Filtre formu"
      description="Bir kez hazırlanan ve her gün doldurulan filtre: panel view=“form” ile yalnız alanların adını ve değerini gösterir, alan ve karşılaştırma seçtirmez. Beklenenden başka bir karşılaştırma, adın yanında sönük yazar. Boş bırakılan alan filtrelemez, Enter uygular, “Temizle” değerleri boşaltır ve form kalır. Görünümü uygulamanın formlarıyla aynıdır (FormViewProvider). Panelin dışında, bir sayfada FilterForm tek başına kullanılır."
      className="grid w-full gap-3"
      code={`const structure = filterStructure(draft); // alanlar ve karşılaştırmalar, değersiz: şablona kaydedilir
const form = fromWire(structure);         // doldurulacak form
const filled = fillFilter(form, parseFilter(applied)); // yürürlükteki filtrenin değerleriyle; uymazsa null

<AdvancedFilterPanel view="form" fields={fields} value={draft} onValueChange={setDraft} renderValue={renderValue}
  onApply={() => setApplied(serializeFilter(draft))}
  onClear={() => { setDraft(withoutValues(draft)); setApplied(undefined); }} … />`}
    >
      <LicenceList caption="Ruhsat başvuruları: form ile" structure={dailyForm} />
    </Demo>
  );
}

function FilterBuilderDemo() {
  const [value, setValue] = useState<FilterGroup>(() => ({
    ...emptyFilter(),
    conditions: [
      { id: "s1", field: "applicant", operator: "contains", value: "kafe" },
      {
        id: "s2",
        match: "or",
        conditions: [
          { id: "s3", field: "area", operator: "between", value: [50, 120] },
          { id: "s4", field: "inspected", operator: "equal", value: false },
        ],
      },
    ],
  }));
  return (
    <Demo
      title="Filtre oluşturucu"
      description="FilterBuilder koşulları ve grupları düzenler: alan, karşılaştırma ve değer; “Tümü” (ve) ya da “Herhangi biri” (veya) ile birleşen koşullar ve iç içe gruplar. Her alan türü formdaki bileşeniyle düzenlenir: metin, sayı, gün ya da gün aralığı, Evet/Hayır, seçenekler; değer listeleri ve kayıtlar renderValue ile uygulamanın kendi bileşenleriyle. Genişliğine göre dizilir. Altta listeye giden JSON var: tamamlanmamış koşullar yazılmaz."
      className="grid w-full gap-3"
      code={`<FilterBuilder fields={fields} value={value} onValueChange={setValue} renderValue={renderValue} />
toWire(value) // { match: "and", conditions: [{ field: "applicant", operator: "contains", value: "kafe" }, …] }`}
    >
      <FilterBuilder fields={fields} value={value} onValueChange={setValue} renderValue={renderValue} />
      <pre
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable block must take focus to be scrolled by keyboard.
        tabIndex={0}
        className="relative max-h-64 overflow-auto rounded-lg border bg-(--surface-muted) p-3 text-xs outline-none focus-visible:shadow-(--focus-shadow)"
      >
        {JSON.stringify(toWire(value), null, 2) ?? "null"}
      </pre>
    </Demo>
  );
}

export function AdvancedFilterPage() {
  return (
    <Page
      title="Gelişmiş filtre"
      description="Koşullar, “Tümü” ve “Herhangi biri” grupları, iç içe gruplar; listeye JSON olarak giden filtre ve onu düzenleyen panel."
    >
      <AdvancedFilterDemo />
      <FilterFormDemo />
      <FilterBuilderDemo />
    </Page>
  );
}
