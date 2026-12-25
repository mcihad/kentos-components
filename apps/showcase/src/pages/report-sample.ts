/*
 * An in-memory report service for the report viewer demos: a "Gelir özeti"
 * report whose form, options, runs and HTML document are made up in the
 * browser. The document is a real paged artifact (pages laid out in points,
 * `kos-page-N` anchors, `data-page` for search, an outline nav), so paging,
 * search, outline, thumbnails, drill-down, sort and links all work.
 */
import type {
  FormChange,
  FormDto,
  FormFieldDto,
  FormValues,
  InteractionState,
  OptionDto,
  ParameterSetDto,
  Region,
  RegionsDocument,
  ReportViewerApi,
  RunOptions,
  RunResultDto,
  RunStatusDto,
  WireValue,
} from "@kentos/components/lib/report";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const ROW_H = 18;

const districts: Record<string, string[]> = {
  Osmangazi: ["Alacahırka", "Çekirge", "Demirtaş", "Hamitler", "Soğanlı", "Yunuseli"],
  Nilüfer: ["Beşevler", "Ertuğrul", "Görükle", "İhsaniye", "Odunluk", "Özlüce", "Üçevler"],
  Yıldırım: ["Beyazıt", "Değirmenönü", "Millet", "Vatan", "Yiğitler"],
  İnegöl: ["Akıncılar", "Cuma", "Mahmudiye", "Osmaniye", "Sinanbey", "Yeni"],
};

const incomeTree: OptionDto[] = [
  { value: "vergi", display: "Vergiler", isDisabled: false },
  { value: "emlak", display: "Emlak vergisi", isDisabled: false, parentValue: "vergi" },
  { value: "ctv", display: "Çevre temizlik vergisi", isDisabled: false, parentValue: "vergi" },
  { value: "ilan", display: "İlan ve reklam vergisi", isDisabled: false, parentValue: "vergi" },
  { value: "harc", display: "Harçlar", isDisabled: false },
  { value: "insaat", display: "İnşaat harcı", isDisabled: false, parentValue: "harc" },
  { value: "isgal", display: "İşgal harcı", isDisabled: false, parentValue: "harc" },
  { value: "ucret", display: "Ücretler", isDisabled: false },
  { value: "kira", display: "Kira gelirleri", isDisabled: false, parentValue: "ucret" },
  { value: "otopark", display: "Otopark ücretleri", isDisabled: false, parentValue: "ucret" },
];
const incomeLeaves = incomeTree.filter((o) => o.parentValue);

const firstNames = [
  "Ayşe",
  "Mehmet",
  "Fatma",
  "Ali",
  "Zeynep",
  "Mustafa",
  "Elif",
  "Hasan",
  "Emine",
  "İbrahim",
];
const lastNames = [
  "Yılmaz",
  "Kaya",
  "Demir",
  "Şahin",
  "Çelik",
  "Yıldız",
  "Aydın",
  "Öztürk",
  "Arslan",
  "Doğan",
];
const taxpayers: OptionDto[] = Array.from({ length: 120 }, (_, i) => ({
  value: 10_000 + i * 37,
  display: `${firstNames[i % 10]} ${lastNames[Math.floor(i / 10) % 10]}`,
  description: `Sicil ${10_000 + i * 37}`,
  isDisabled: false,
}));

const channels: OptionDto[] = [
  { value: "vezne", display: "Vezne", isDisabled: false },
  { value: "banka", display: "Banka", isDisabled: false },
  { value: "online", display: "e-Belediye", isDisabled: false, description: "kartla" },
];

function hash(text: string): number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return Math.abs(h);
}

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const money = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);
const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

function presetRange(preset: string): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case "lastMonth":
      return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
    case "thisYear":
      return { from: iso(new Date(y, 0, 1)), to: iso(new Date(y, 11, 31)) };
    case "lastYear":
      return { from: iso(new Date(y - 1, 0, 1)), to: iso(new Date(y - 1, 11, 31)) };
    default:
      return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)) };
  }
}

function presetDay(preset: string): string {
  const now = new Date();
  return iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (preset === "yesterday" ? 1 : 0)));
}

function asList(value: WireValue | undefined): WireValue[] {
  return Array.isArray(value) ? value : value === null || value === undefined ? [] : [value];
}

function rangeText(value: WireValue | undefined) {
  const r = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  return { from: r.from == null ? "" : String(r.from), to: r.to == null ? "" : String(r.to) };
}

const monthNames = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

function field(
  partial: Partial<FormFieldDto> & Pick<FormFieldDto, "name" | "caption" | "editor">,
): FormFieldDto {
  return {
    valueType: "string",
    typeChip: "",
    isMultiValue: false,
    isRange: false,
    isRequired: false,
    columnSpan: 1,
    order: 0,
    dependsOn: [],
    dependents: [],
    visible: true,
    enabled: true,
    dirty: false,
    state: "normal",
    value: null,
    hasOptions: false,
    supportsSearch: false,
    supportsPaging: false,
    pageSize: 0,
    errors: [],
    ...partial,
  };
}

/** The form the "server" projects for the given values. */
function project(values: FormValues, touched: ReadonlySet<string>): FormDto {
  const district = typeof values.ilce === "string" ? values.ilce : null;
  const donem = rangeText(values.donem);
  const tutar = rangeText(values.tutar);
  // As a service does: a text that is no number is no value, and the field says so.
  const wrong = [tutar.from, tutar.to].some((end) => Number.isNaN(Number(end.replace(",", "."))));
  const month = typeof values.ay === "string" ? values.ay : null;
  const fields: FormFieldDto[] = [
    field({
      name: "donem",
      caption: "Dönem",
      editor: "dateRange",
      isRange: true,
      isRequired: true,
      order: 1,
      value: values.donem ?? null,
      rangeText: donem,
      presets: ["thisMonth", "lastMonth", "thisYear", "lastYear"],
      helpText: "Tahsilat tarihine göre.",
      errors: donem.from && donem.to ? [] : [{ name: "donem", code: "KRF0001", message: "Dönem seçilmeli." }],
    }),
    field({
      name: "ay",
      caption: "Karşılaştırma ayı",
      editor: "month",
      order: 2,
      value: month ? { from: `${month.slice(0, 7)}-01` } : null,
      rangeText: month
        ? {
            from: month,
            to: month,
            caption: `${monthNames[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`,
          }
        : null,
    }),
    field({
      name: "gun",
      caption: "Veri günü",
      editor: "date",
      order: 3,
      value: values.gun ?? null,
      presets: ["today", "yesterday"],
      helpText: "Bu günden sonra girilen tahsilatlar sayılmaz.",
    }),
    field({
      name: "ilce",
      caption: "İlçe",
      editor: "select",
      order: 4,
      value: district,
      dependents: ["mahalle"],
      hasOptions: true,
      placeholder: "Bütün ilçeler",
      options: Object.keys(districts).map((d) => ({ value: d, display: d, isDisabled: false })),
    }),
    field({
      name: "mahalle",
      caption: "Mahalle",
      editor: "multiSelect",
      isMultiValue: true,
      order: 5,
      dependsOn: ["ilce"],
      enabled: district !== null,
      value: asList(values.mahalle),
      hasOptions: true,
      placeholder: district ? "Bütün mahalleler" : "Önce ilçe seçin",
      options: (district ? (districts[district] ?? []) : []).map((m) => ({
        value: m,
        display: m,
        isDisabled: false,
      })),
    }),
    field({
      name: "gelir",
      caption: "Gelir türü",
      editor: "multiTreePicker",
      isMultiValue: true,
      order: 6,
      value: asList(values.gelir),
      hasOptions: true,
      placeholder: "Bütün gelir türleri",
      options: incomeTree,
    }),
    field({
      name: "mukellef",
      caption: "Mükellef",
      editor: "entityPicker",
      order: 7,
      value: values.mukellef ?? null,
      hasOptions: true,
      supportsSearch: true,
      supportsPaging: true,
      pageSize: 30,
      placeholder: "Ad ya da sicil no",
    }),
    field({
      name: "kanal",
      caption: "Tahsilat kanalı",
      editor: "checkList",
      isMultiValue: true,
      order: 8,
      value: asList(values.kanal),
      hasOptions: true,
      options: channels,
    }),
    field({
      name: "tutar",
      caption: "Tutar aralığı (₺)",
      editor: "numberRange",
      isRange: true,
      order: 9,
      value: wrong ? null : (values.tutar ?? null),
      rangeText: wrong ? null : tutar,
      errors: wrong
        ? [{ name: "tutar", code: "KRF0003", message: "Bir sayı yazın." }]
        : tutar.from && tutar.to && Number(tutar.from) > Number(tutar.to)
          ? [{ name: "tutar", code: "KRF0002", message: "Başlangıç bitişten büyük olamaz." }]
          : [],
    }),
    field({
      name: "detay",
      caption: "Gelir türü kırılımı açık gelsin",
      editor: "boolean",
      order: 10,
      value: values.detay === true,
      dependents: ["enaz"],
    }),
    // Only the breakdown has a use for it.
    field({
      name: "enaz",
      caption: "Kırılımda en az tutar",
      editor: "currency",
      order: 11,
      dependsOn: ["detay"],
      visible: values.detay === true,
      value: values.enaz ?? null,
      helpText: "Bundan az olan gelir türleri kırılımda görünmez.",
    }),
  ].map((f) => ({ ...f, dirty: touched.has(f.name), state: f.errors.length ? "error" : "normal" }));
  return {
    code: "GELIR-01",
    name: "Gelir özeti",
    description: "İlçe ve mahalle bazında tahsil edilen gelirler.",
    level: "publish",
    isEmpty: false,
    sections: [
      { key: "zaman", caption: "Zaman", order: 1, fields: ["donem", "ay", "gun"] },
      { key: "yer", caption: "Yer ve gelir", order: 2, fields: ["ilce", "mahalle", "gelir", "mukellef"] },
      { key: "diger", caption: "Diğer", order: 3, fields: ["kanal", "tutar", "detay", "enaz"] },
    ],
    fields,
    valid: fields.every((f) => f.errors.length === 0),
    errors: fields.flatMap((f) => f.errors),
    formats: ["pdf", "xlsx", "csv", "docx", "html", "png"].map((id) => ({
      id,
      glyph: id,
      label:
        {
          pdf: "Basılı sayfa",
          xlsx: "Excel çalışma kitabı",
          csv: "Virgülle ayrılmış veri",
          docx: "Word belgesi",
          html: "Web sayfası",
          png: "Sayfa görüntüsü",
        }[id] ?? id,
      fidelity: id === "csv" ? "data" : id === "xlsx" ? "grid" : "page",
    })),
    values,
    notes: [
      {
        code: "KRN0100",
        severity: "info",
        message: "Bu bir örnek rapordur; veriler tarayıcıda üretilir.",
      },
    ],
  };
}

type Run = {
  id: string;
  values: FormValues;
  interaction: InteractionState;
  pages: { title: string; district: string | null; rows: Row[] }[];
  regions: RegionsDocument;
  url: string;
  rowCount: number;
};
type Row = {
  label: string;
  amount: number;
  key: string;
  depth: number;
  region?: Omit<Region, "x" | "y" | "width" | "height">;
};

function amountOf(...parts: string[]): number {
  return (hash(parts.join("|")) % 900_000) + 40_000;
}

function build(id: string, values: FormValues, interaction: InteractionState): Run {
  const chosen = typeof values.ilce === "string" ? [values.ilce] : Object.keys(districts);
  const pickedMahalle = asList(values.mahalle).map(String);
  const leaves = asList(values.gelir).length
    ? incomeLeaves.filter((o) => asList(values.gelir).includes(o.value))
    : incomeLeaves;
  const least = values.detay === true && typeof values.enaz === "number" ? values.enaz : 0;
  const descending = interaction.sort?.descending ?? false;
  const byAmount = interaction.sort?.fieldName.toLowerCase() === "tutar";
  const byName = interaction.sort?.fieldName.toLowerCase() === "mahalle";
  const pages: Run["pages"] = [];
  let rowCount = 0;

  // Page 1: one line per district, each a link to the district report.
  pages.push({
    title: "Özet",
    district: null,
    rows: chosen.map((d) => ({
      label: d,
      key: `ozet:${d}`,
      depth: 0,
      amount: (districts[d] ?? []).reduce(
        (sum, m) => sum + leaves.reduce((s, l) => s + amountOf(d, m, String(l.value)), 0),
        0,
      ),
      region: {
        kind: "navigate",
        key: `nav:${d}`,
        expanded: null,
        label: `${d} ilçe raporu`,
        target: `report://GELIR-02?p_ilce=${encodeURIComponent(d)}`,
      },
    })),
  });

  for (const d of chosen) {
    let mahalleler = (districts[d] ?? []).filter(
      (m) => pickedMahalle.length === 0 || pickedMahalle.includes(m),
    );
    const total = (m: string) => leaves.reduce((s, l) => s + amountOf(d, m, String(l.value)), 0);
    if (byAmount) mahalleler = [...mahalleler].sort((a, b) => total(a) - total(b));
    if (byName) mahalleler = [...mahalleler].sort((a, b) => a.localeCompare(b, "tr"));
    if ((byAmount || byName) && descending) mahalleler.reverse();
    const rows: Row[] = [];
    for (const m of mahalleler) {
      const key = `mah:${d}:${m}`;
      const open =
        values.detay === true ? !interaction.toggled.includes(key) : interaction.toggled.includes(key);
      rows.push({
        label: `${open ? "▾" : "▸"} ${m}`,
        amount: total(m),
        key,
        depth: 0,
        region: { kind: "drillDown", key, expanded: open, label: `${m} kırılımı`, target: null },
      });
      rowCount += 1;
      if (open) {
        for (const l of leaves) {
          const amount = amountOf(d, m, String(l.value));
          if (amount < least) continue;
          rows.push({
            label: l.display,
            amount,
            key: `${key}:${l.value}`,
            depth: 1,
          });
          rowCount += 1;
        }
      }
    }
    pages.push({ title: `${d} ilçesi`, district: d, rows });
  }

  const regions: RegionsDocument = {
    unit: "pt",
    pageWidth: PAGE_W,
    pageHeight: PAGE_H,
    pages: pages.map((page, index) => {
      const list: Region[] = [];
      if (page.district) {
        list.push(
          {
            kind: "sort",
            key: "detail|mahalle",
            expanded: null,
            label: "Mahalle",
            target: sortTarget(interaction, "mahalle"),
            x: 40,
            y: 110,
            width: 300,
            height: ROW_H,
          },
          {
            kind: "sort",
            key: "detail|tutar",
            expanded: null,
            label: "Tutar",
            target: sortTarget(interaction, "tutar"),
            x: 400,
            y: 110,
            width: 155,
            height: ROW_H,
          },
        );
      }
      page.rows.forEach((row, i) => {
        if (row.region) list.push({ ...row.region, x: 40, y: 128 + i * ROW_H, width: 515, height: ROW_H });
      });
      return { index, regions: list };
    }),
  };

  const url = URL.createObjectURL(new Blob([html(pages, values)], { type: "text/html" }));
  return { id, values, interaction, pages, regions, url, rowCount };
}

function sortTarget(interaction: InteractionState, name: string): string | null {
  if (interaction.sort?.fieldName.toLowerCase() !== name) return null;
  return interaction.sort.descending ? "desc" : "asc";
}

function html(pages: Run["pages"], values: FormValues): string {
  const donem = rangeText(values.donem);
  const outline = `<nav class="kos-outline"><ul>${pages
    .map((p, i) => `<li><a href="#kos-page-${i + 1}">${escapeHtml(p.title)}</a></li>`)
    .join("")}</ul></nav>`;
  const body = pages
    .map((page, i) => {
      const n = i + 1;
      const head = page.district
        ? `<div class="a th" style="left:40pt;top:110pt;width:300pt">Mahalle ⇅</div><div class="a th r" style="left:400pt;top:110pt;width:155pt">Tutar ⇅</div>`
        : `<div class="a th" style="left:40pt;top:110pt;width:300pt">İlçe</div><div class="a th r" style="left:400pt;top:110pt;width:155pt">Tutar</div>`;
      const rows = page.rows
        .map(
          (row, r) =>
            `<div class="a td${row.depth ? " sub" : ""}${page.district ? "" : " link"}" style="left:${40 + row.depth * 18}pt;top:${128 + r * ROW_H}pt;width:${300 - row.depth * 18}pt">${escapeHtml(row.label)}</div><div class="a td r" style="left:400pt;top:${128 + r * ROW_H}pt;width:155pt">${money(row.amount)}</div>`,
        )
        .join("");
      const sum = page.rows.filter((row) => row.depth === 0).reduce((s, row) => s + row.amount, 0);
      return `<section class="page" id="kos-page-${n}" data-page="${n}">
<div class="a h1" style="left:40pt;top:40pt">Gelir özeti · ${escapeHtml(page.title)}</div>
<div class="a muted" style="left:40pt;top:66pt">Dönem: ${escapeHtml(donem.from)} – ${escapeHtml(donem.to)}${typeof values.gun === "string" ? ` · Veri günü: ${escapeHtml(values.gun)}` : ""}</div>
${head}${rows}
<div class="a td total" style="left:40pt;top:${140 + page.rows.length * ROW_H}pt;width:300pt">Toplam</div>
<div class="a td total r" style="left:400pt;top:${140 + page.rows.length * ROW_H}pt;width:155pt">${money(sum)}</div>
<div class="a muted" style="left:40pt;top:800pt">Bursa Büyükşehir Belediyesi · Örnek rapor</div>
<div class="a muted r" style="left:400pt;top:800pt;width:155pt">Sayfa ${n} / ${pages.length}</div>
</section>`;
    })
    .join("\n");
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
html,body{margin:0}
body{background:rgb(226 230 236);padding:18px 29px 100svh 18px;font:9pt/1.2 system-ui,sans-serif;color:rgb(29 36 51);scrollbar-width:none}
body::-webkit-scrollbar{display:none}
nav.kos-outline{display:none}
.page{position:relative;width:${PAGE_W}pt;height:${PAGE_H}pt;margin:0 auto 18px;background:white;box-shadow:0 1px 3px rgb(0 0 0 / .2)}
.a{position:absolute;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.h1{font-size:16pt;font-weight:700}
.muted{color:rgb(100 110 125);font-size:8pt}
.th{height:${ROW_H}pt;line-height:${ROW_H}pt;font-weight:600;border-bottom:1px solid rgb(29 36 51);box-sizing:border-box}
.td{height:${ROW_H}pt;line-height:${ROW_H}pt;border-bottom:1px solid rgb(226 230 236);box-sizing:border-box}
.sub{color:rgb(80 90 105)}
.link{color:rgb(29 78 216);text-decoration:underline}
.total{font-weight:700;border-top:1px solid rgb(29 36 51);border-bottom:0}
.r{text-align:right}
</style></head><body>${outline}${body}</body></html>`;
}

function thumbnail(run: Run, page: number): string {
  const p = run.pages[page - 1];
  const lines = (p?.rows ?? [])
    .slice(0, 30)
    .map(
      (row, i) =>
        `<rect x="${20 + row.depth * 6}" y="${54 + i * 7}" width="${row.depth ? 90 : 110}" height="3" fill="rgb(190 196 205)"/><rect x="150" y="${54 + i * 7}" width="40" height="3" fill="rgb(150 158 170)"/>`,
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297"><rect width="210" height="297" fill="white"/><rect x="20" y="18" width="120" height="8" fill="rgb(29 36 51)"/><rect x="20" y="32" width="70" height="4" fill="rgb(150 158 170)"/>${lines}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/** Opens the given report; set by the demo. */
export type SampleNavigate = (code: string, values: Record<string, string>) => void;

/** A fresh in-memory report service for one demo. */
export function createSampleReportApi(onNavigate?: SampleNavigate): ReportViewerApi {
  const runs = new Map<string, Run>();
  const queuedUntil = new Map<string, number>();
  const touched = new Set<string>();
  let last: FormValues | null = null;
  let sets: ParameterSetDto[] = [
    {
      id: 1,
      name: "Nilüfer bu yıl",
      values: { donem: presetRange("thisYear"), ilce: "Nilüfer" },
      isShared: true,
      isMine: false,
      ownerName: "Gelirler Müdürlüğü",
      updatedUtc: "2026-11-02T08:00:00Z",
    },
  ];
  let counter = 0;

  const result = (run: Run, outcome: RunResultDto["outcome"], started: number): RunResultDto => ({
    outcome,
    runId: run.id,
    format: "html",
    pageCount: run.pages.length,
    durationMs: Math.max(300, Date.now() - started),
    rowCount: run.rowCount,
    warnings: asList(run.values.gelir).length
      ? []
      : [{ code: "KRW0310", severity: "warning", message: "Gelir türü seçilmedi; bütün türler raporlandı." }],
    filterSummary: typeof run.values.ilce === "string" ? `İlçe = ${run.values.ilce}` : null,
    reportFilter: [
      {
        source: "Tahsilat",
        placement: "inline",
        appliedCount: 1,
        droppedCount: 1,
        conditions: [
          {
            key: "applied",
            field: "Dönem",
            target: "TAHSIL_TARIHI",
            operator: "arasında",
            value: `${rangeText(run.values.donem).from} – ${rangeText(run.values.donem).to}`,
            outcome: "applied",
          },
          ...(asList(run.values.mahalle).length
            ? []
            : [
                {
                  key: "dropped",
                  field: "Mahalle",
                  target: "MAHALLE_ID",
                  operator: "içinde",
                  outcome: "dropped" as const,
                },
              ]),
        ],
      },
    ],
    viewUrl: outcome === "queued" ? null : run.url,
    printUrl: outcome === "queued" ? null : run.url,
    exportUrlPattern: "",
    pageWidth: PAGE_W,
    pageHeight: PAGE_H,
    interactive: true,
    interaction: run.interaction,
  });

  const api: ReportViewerApi = {
    async getForm(_code, values = {}) {
      await delay(250);
      return project(values, touched);
    },
    async applyForm(_code, state, change: FormChange) {
      await delay(120);
      let values: FormValues = { ...state };
      if (change.kind === "reset") {
        touched.clear();
        values = {};
      } else if (change.kind === "preset") {
        if (change.field === "gun") values.gun = presetDay(change.preset);
        else values.donem = presetRange(change.preset);
        touched.add(change.field);
      } else {
        touched.add(change.field);
        if (change.value === null || (Array.isArray(change.value) && change.value.length === 0)) {
          delete values[change.field];
        } else {
          values[change.field] = change.value;
        }
        if (change.field === "ilce") delete values.mahalle;
      }
      return project(values, touched);
    },
    async getOptions(_code, name, search = "", _parent, page) {
      await delay(200);
      if (name !== "mukellef") return { items: [], totalCount: 0, hasMore: false };
      const term = search.trim().toLocaleLowerCase("tr");
      const all = taxpayers.filter(
        (t) => !term || t.display.toLocaleLowerCase("tr").includes(term) || String(t.value).includes(term),
      );
      const skip = page?.skip ?? 0;
      const take = page?.take ?? 30;
      return {
        items: all.slice(skip, skip + take),
        totalCount: all.length,
        hasMore: skip + take < all.length,
      };
    },
    async resolveDisplay(_code, _field, _values, resolve) {
      return {
        items: taxpayers.filter((t) => resolve.some((v) => String(v) === String(t.value))),
        totalCount: resolve.length,
        hasMore: false,
      };
    },
    async run(_code, values, format, options?: RunOptions) {
      const started = Date.now();
      await delay(500);
      const id = `run-${++counter}`;
      const run = build(id, values, options?.interaction ?? { toggled: [], sort: null, expandAll: false });
      runs.set(id, run);
      last = values;
      if (format !== "html") return { ...result(run, "ready", started), format };
      // Every district at once goes to the queue, the way a large report does.
      if (typeof values.ilce !== "string") {
        queuedUntil.set(id, Date.now() + 3000);
        return result(run, "queued", started);
      }
      return result(run, "ready", started);
    },
    async getRunStatus(runId): Promise<RunStatusDto> {
      const run = runs.get(runId);
      const until = queuedUntil.get(runId) ?? 0;
      const running = Date.now() < until;
      const done = Math.min(
        run?.pages.length ?? 0,
        Math.floor((1 - (until - Date.now()) / 3000) * (run?.pages.length ?? 0)),
      );
      return {
        runId,
        status: running ? "running" : "completed",
        pagesCompleted: running ? Math.max(0, done) : (run?.pages.length ?? 0),
        rowsRead: running ? Math.max(0, done) * 1840 : undefined,
        format: "html",
        pageCount: run?.pages.length ?? 0,
        durationMs: 3200,
        isRunning: running,
        viewUrl: running ? null : (run?.url ?? null),
        printUrl: running ? null : (run?.url ?? null),
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
      };
    },
    async cancelRun(runId) {
      queuedUntil.delete(runId);
    },
    outputUrl(target, format) {
      const runId = typeof target === "string" ? target : target.runId;
      const run = runId ? runs.get(runId) : undefined;
      if (!run) return "";
      if (format === "html") return run.url;
      const lines = run.pages.flatMap((p) =>
        p.rows.map((row) => `${p.title};${row.label.replace(/^[▸▾] /, "")};${row.amount}`),
      );
      const text = `Sayfa;Satır;Tutar\n${lines.join("\n")}`;
      return `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
    },
    thumbnailUrl(runId, page) {
      const run = runs.get(runId);
      return run ? thumbnail(run, page) : "";
    },
    async getRegions(_code, runId) {
      const run = runs.get(runId);
      if (!run) throw new Error("run");
      return run.regions;
    },
    async interact(code, _runId, state, request) {
      const answer = await api.run(code, request.values, request.format, { ...request, interaction: state });
      return answer.outcome === "queued"
        ? {
            ...answer,
            outcome: "ready",
            viewUrl: runs.get(answer.runId)?.url ?? null,
            printUrl: runs.get(answer.runId)?.url ?? null,
          }
        : answer;
    },
    navigateToReport(code, values) {
      onNavigate?.(code, values);
    },
    async getLastValues() {
      return last ? { runId: `run-${counter}`, ranUtc: new Date().toISOString(), values: last } : null;
    },
    async getParameterSets() {
      return sets;
    },
    async saveParameterSet(_code, input) {
      const set: ParameterSetDto = {
        id: Date.now(),
        name: input.name,
        values: input.values ?? {},
        isShared: input.share === true,
        isMine: true,
        updatedUtc: new Date().toISOString(),
      };
      sets = [...sets, set];
      return set;
    },
    async deleteParameterSet(_code, id) {
      sets = sets.filter((s) => s.id !== id);
    },
    async parametersDocument(code) {
      const form = project({}, new Set());
      const text = `# ${form.name} (${code})\n\n${form.fields.map((f) => `- **${f.caption}** (\`${f.name}\`, ${f.editor})${f.isRequired ? " — zorunlu" : ""}`).join("\n")}\n`;
      return { format: "markdown", contentType: "text/markdown", fileName: `${code}-parametreler.md`, text };
    },
  };
  return api;
}
