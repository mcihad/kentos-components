import { CodeField } from "@kentos/components/common/code-field";
import { ColorPalette } from "@kentos/components/common/color-picker";
import { GridSizePicker } from "@kentos/components/common/grid-size-picker";
import {
  AlignmentPad,
  InspectorAlign,
  type InspectorAlignment,
  InspectorBorders,
  type InspectorBox,
  InspectorChoice,
  InspectorColor,
  type InspectorColorValue,
  type InspectorEdge,
  InspectorFlags,
  InspectorFont,
  type InspectorFontValue,
  InspectorNumber,
  InspectorPadding,
  InspectorSelect,
  InspectorSwitch,
  InspectorText,
  InspectorWindow,
} from "@kentos/components/common/inspector-fields";
import { type InspectorProperty, ObjectInspector } from "@kentos/components/common/object-inspector";
import { RichTextEditor, type RichTextEditorHandle } from "@kentos/components/common/rich-text-editor";
import { RULER_SIZE, Ruler } from "@kentos/components/common/ruler";
import {
  TemplateField,
  type TemplateFieldHandle,
  templateSummary,
} from "@kentos/components/common/template-field";
import {
  Toolbar,
  ToolbarButton,
  ToolbarMenu,
  ToolbarPanel,
  ToolbarSeparator,
} from "@kentos/components/common/toolbar";
import { Toolbox, type ToolboxGroup } from "@kentos/components/common/toolbox";
import { DockLayout } from "@kentos/components/layout/dock-layout";
import { useDock } from "@kentos/components/lib/dock";
import { richTextLetters } from "@kentos/components/lib/rich-text";
import type { TemplatePart } from "@kentos/components/lib/template";
import { Button } from "@kentos/components/ui/button";
import {
  AlignLeftIcon,
  BaselineIcon,
  BoldIcon,
  BoxIcon,
  CalendarIcon,
  CircleIcon,
  HashIcon,
  ImageIcon,
  LayersIcon,
  ListTreeIcon,
  MinusIcon,
  PlusIcon,
  RotateCcwIcon,
  ShapesIcon,
  SigmaIcon,
  SlidersHorizontalIcon,
  SquareIcon,
  TableIcon,
  TriangleAlertIcon,
  TypeIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const tools: ToolboxGroup[] = [
  {
    id: "basic",
    label: "Genel",
    items: [
      { id: "text", label: "Yazı", icon: TypeIcon, description: "Tek ya da çok satırlı yazı" },
      { id: "picture", label: "Resim", icon: ImageIcon, keywords: ["logo", "görsel"] },
      { id: "line", label: "Çizgi", icon: MinusIcon },
    ],
  },
  {
    id: "shapes",
    label: "Şekiller",
    foldable: true,
    items: [
      { id: "box", label: "Kutu", icon: SquareIcon },
      { id: "circle", label: "Daire", icon: CircleIcon },
      { id: "solid", label: "Kap", icon: BoxIcon, disabled: true },
    ],
  },
];

function ToolboxDemo() {
  const [armed, setArmed] = useState<string | null>(null);
  const [last, setLast] = useState("Henüz bir araç kullanılmadı.");
  const groups = useMemo<ToolboxGroup[]>(
    () =>
      tools.map((group) =>
        group.id === "basic"
          ? {
              ...group,
              items: [
                ...group.items,
                {
                  id: "table",
                  label: "Tablo",
                  icon: TableIcon,
                  panel: (close) => (
                    <GridSizePicker
                      label="Tablonun boyutu"
                      onPick={({ rows, columns }) => {
                        close();
                        setLast(`${columns} sütun ve ${rows} satırlık bir tablo eklendi.`);
                      }}
                    />
                  ),
                },
              ],
            }
          : group,
      ),
    [],
  );
  return (
    <div className="@container w-full">
      <div className="grid gap-4 @xl:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="rounded-md border">
          <Toolbox
            label="Araç kutusu"
            groups={groups}
            armed={armed}
            onArmedChange={setArmed}
            onAdd={(tool) => setLast(`${tool.label} eklendi.`)}
            onDrag={(tool, step) => {
              if (step.phase === "end")
                setLast(`${tool.label}, ${Math.round(step.x)} × ${Math.round(step.y)} noktasına bırakıldı.`);
            }}
          />
        </div>
        <p className="self-center text-muted-foreground text-sm">
          {armed
            ? `Elde: ${tools.flatMap((group) => group.items).find((tool) => tool.id === armed)?.label}`
            : last}
        </p>
      </div>
    </div>
  );
}

const columns: ToolboxGroup[] = [
  {
    id: "rows",
    label: "Tahsilatlar",
    items: [
      { id: "person", label: "Mükellefin adı ve soyadı", icon: TypeIcon },
      { id: "day", label: "Ödeme günü", icon: CalendarIcon },
      { id: "amount", label: "Tahsil edilen tutar", icon: HashIcon, keywords: ["para"] },
    ],
  },
  {
    id: "page",
    label: "Sayfa",
    foldable: true,
    items: [{ id: "number", label: "Sayfa numarası", icon: HashIcon }],
  },
];

function FieldsDemo() {
  const [taken, setTaken] = useState<string[]>([]);
  return (
    <div className="@container w-full">
      <div className="grid gap-4 @xl:grid-cols-[16rem_minmax(0,1fr)]">
        <div className="rounded-md border">
          <Toolbox
            layout="list"
            label="Alanlar"
            groups={columns}
            onAdd={(field) => setTaken((now) => [...now, field.label])}
          />
        </div>
        <p className="self-center text-muted-foreground text-sm">
          {taken.length === 0 ? "Bir ada iki kez basın." : taken.join(", ")}
        </p>
      </div>
    </div>
  );
}

function ToolbarPanelDemo() {
  const [color, setColor] = useState<string | null>(null);
  const [place, setPlace] = useState<InspectorAlignment>({ vertical: "middle", horizontal: "left" });
  const [bold, setBold] = useState(false);
  return (
    <div className="flex w-full flex-wrap items-center gap-6">
      <Toolbar aria-label="Biçim" keepFocus>
        <ToolbarButton icon={BoldIcon} label="Kalın" pressed={bold} onClick={() => setBold(!bold)} />
        <ToolbarSeparator />
        <ToolbarPanel icon={BaselineIcon} label="Yazı rengi" mark={color} contentClassName="p-0">
          <ColorPalette value={color} onValueChange={setColor} />
        </ToolbarPanel>
        <ToolbarSeparator />
        <ToolbarPanel icon={AlignLeftIcon} label="Hizalama">
          {(close) => (
            <AlignmentPad
              value={place}
              onValueChange={(next) => {
                setPlace(next);
                close();
              }}
            />
          )}
        </ToolbarPanel>
      </Toolbar>
      <div
        className="flex h-20 w-60 rounded-md border p-2 text-sm has-focus-visible:shadow-(--focus-shadow)"
        style={{
          color: color ?? undefined,
          fontWeight: bold ? 700 : undefined,
          alignItems: { top: "flex-start", middle: "center", bottom: "flex-end" }[place.vertical],
        }}
      >
        <input
          aria-label="Başlık"
          defaultValue="Tahakkuk listesi"
          className="w-full bg-transparent outline-none"
          style={{ textAlign: place.horizontal }}
        />
      </div>
    </div>
  );
}

function RulerDemo() {
  const [zoom, setZoom] = useState(1);
  const millimetre = (96 / 25.4) * zoom;
  const bands = [18, 32, 14];
  let top = 0;
  const segments = bands.map((height) => {
    const segment = { start: top, length: height * millimetre };
    top += height * millimetre + 8;
    return segment;
  });
  return (
    <div className="grid w-full gap-3">
      <div className="flex gap-1">
        <Button size="icon-sm" variant="outline" aria-label="Uzaklaştır" onClick={() => setZoom(zoom / 1.25)}>
          <ZoomOutIcon />
        </Button>
        <Button
          size="icon-sm"
          variant="outline"
          aria-label="Yakınlaştır"
          onClick={() => setZoom(zoom * 1.25)}
        >
          <ZoomInIcon />
        </Button>
      </div>
      <section
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls has to be reached with the keyboard.
        tabIndex={0}
        aria-label="Cetvelli çizim"
        className="relative max-w-full overflow-auto rounded-md border"
      >
        <div className="flex">
          <div className="shrink-0 border-r border-b bg-(--surface-muted)" style={{ width: RULER_SIZE }} />
          <Ruler
            segments={[{ start: 0, length: 120 * millimetre }]}
            length={120 * millimetre}
            pixelsPerUnit={millimetre}
            highlight={[20 * millimetre, 52 * millimetre]}
          />
        </div>
        <div className="flex">
          <Ruler orientation="vertical" segments={segments} length={top} pixelsPerUnit={millimetre} />
          <div className="relative" style={{ width: 120 * millimetre, height: top }}>
            {segments.map((segment) => (
              <div
                key={segment.start}
                className="absolute inset-x-0 border border-dashed bg-(--surface-card)"
                style={{ top: segment.start, height: segment.length }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

const groups = [
  { id: "data", label: "Veri" },
  { id: "look", label: "Görünüm" },
  { id: "layout", label: "Yerleşim" },
];
const units = { mm: 1, cm: 10, in: 25.4 };

function useSampleProperties(): InspectorProperty[] {
  const [text, setText] = useState("Tahakkuk listesi");
  const [format, setFormat] = useState("");
  const [x, setX] = useState<number | undefined>(12.5);
  const [visible, setVisible] = useState(true);
  const [line, setLine] = useState<string | undefined>();
  const [color, setColor] = useState<InspectorColorValue | undefined>();
  const [font, setFont] = useState<InspectorFontValue | undefined>();
  const [edges, setEdges] = useState<InspectorEdge[]>(["bottom"]);
  const [padding, setPadding] = useState<InspectorBox | undefined>();
  const [align, setAlign] = useState<InspectorAlignment | undefined>();
  const [pages, setPages] = useState<string[]>(["first"]);
  const [margin, setMargin] = useState<number | undefined>(15);
  const [formula, setFormula] = useState(false);
  return [
    {
      id: "text",
      label: "Metin",
      group: "data",
      favorite: true,
      modified: true,
      description: "Kontrolün üzerine yazılan. Satır eklemek için Enter, yazmak için Ctrl+Enter.",
      editor: () => <InspectorText multiline value={text} onValueChange={setText} />,
      marker: {
        icon: SigmaIcon,
        label: "Formül",
        active: formula,
        onSelect: () => setFormula(!formula),
      },
      menu: () => [{ label: "Varsayılana dön", icon: RotateCcwIcon, onSelect: () => setText("") }],
    },
    {
      id: "format",
      label: "Biçim",
      group: "data",
      keywords: ["format"],
      modified: format !== "",
      description: "Sayının ya da tarihin nasıl yazılacağı.",
      editor: () => (
        <InspectorChoice
          mono
          value={format}
          onValueChange={setFormat}
          placeholder="Yok"
          options={[
            { value: "N2", label: "1.234,56" },
            { value: "dd.MM.yyyy", label: "22.12.2026" },
          ]}
        />
      ),
    },
    {
      id: "items",
      label: "Filtreler",
      group: "data",
      editor: () => <InspectorWindow text="3 öge" onOpen={() => toast("Pencere açılır")} />,
    },
    {
      id: "font",
      label: "Yazı tipi",
      group: "look",
      modified: !!font,
      editor: () => (
        <InspectorFont
          value={font}
          onValueChange={setFont}
          fallback={{ family: "Arial", size: 9 }}
          families={["Arial", "Calibri", "Times New Roman", "Verdana"]}
        />
      ),
    },
    {
      id: "color",
      label: "Yazı rengi",
      group: "look",
      modified: !!color,
      editor: () => <InspectorColor value={color} onValueChange={setColor} />,
    },
    {
      id: "align",
      label: "Hizalama",
      group: "look",
      modified: !!align,
      editor: () => <InspectorAlign value={align} onValueChange={setAlign} />,
    },
    {
      id: "edges",
      label: "Kenarlıklar",
      group: "look",
      modified: edges.length > 0,
      editor: () => <InspectorBorders value={edges} onValueChange={setEdges} />,
    },
    {
      id: "line",
      label: "Çizgi stili",
      group: "look",
      modified: !!line,
      editor: () => (
        <InspectorSelect
          value={line}
          onValueChange={setLine}
          noneLabel="Devralınan"
          options={[
            { value: "solid", label: "Düz" },
            { value: "dash", label: "Kesik" },
          ]}
        />
      ),
    },
    {
      id: "padding",
      label: "İç boşluk",
      group: "look",
      modified: !!padding,
      editor: () => <InspectorPadding value={padding} onValueChange={setPadding} unit="mm" units={units} />,
    },
    {
      id: "x",
      label: "X",
      group: "layout",
      modified: x !== undefined,
      description: "Sol kenardan uzaklık. “2 cm” ya da “210/2” de yazılabilir.",
      editor: () => <InspectorNumber value={x} unit="mm" units={units} step={0.5} onValueChange={setX} />,
    },
    {
      id: "visible",
      label: "Görünür",
      group: "layout",
      editor: () => <InspectorSwitch value={visible} onValueChange={setVisible} />,
    },
    {
      id: "pages",
      label: "Sayfalar",
      group: "layout",
      modified: true,
      editor: () => (
        <InspectorFlags
          value={pages}
          onValueChange={setPages}
          options={[
            { value: "first", label: "İlk" },
            { value: "middle", label: "Ortadakiler" },
            { value: "last", label: "Son" },
          ]}
        />
      ),
    },
    {
      id: "margins",
      label: "Kenar boşlukları",
      group: "layout",
      modified: margin !== 15,
      editor: () => <span className="px-2 text-muted-foreground">{margin} mm</span>,
      children: [
        {
          id: "margins.left",
          label: "Sol",
          modified: margin !== 15,
          editor: () => <InspectorNumber value={margin} unit="mm" units={units} onValueChange={setMargin} />,
        },
      ],
    },
  ];
}

function InspectorDemo() {
  const properties = useSampleProperties();
  return (
    <div className="flex h-[36rem] w-full max-w-sm overflow-hidden rounded-md border">
      <ObjectInspector label="Özellikler" groups={groups} properties={properties} />
    </div>
  );
}

function CodeFieldDemo() {
  const [sql, setSql] = useState(
    "SELECT ad, tutar -- yalnız ödenenler\nFROM tahakkuk\nWHERE donem = 2026 AND durum = 'odendi'",
  );
  const problems = useMemo(() => {
    const at = sql.indexOf("tahakuk");
    return at < 0 ? [] : [{ start: at, length: 7, message: "Böyle bir tablo yok." }];
  }, [sql]);
  return (
    <div className="grid w-full gap-2">
      <CodeField
        label="SQL ifadesi"
        language="sql"
        lineNumbers
        value={sql}
        onValueChange={setSql}
        problems={problems}
      />
      <p className="text-muted-foreground text-sm">
        {problems[0]?.message ?? "“tahakuk” yazın: yanlış ad kırmızı çizgiyle gösterilir."}
      </p>
    </div>
  );
}

const places = [
  { id: "tools", side: "left" },
  { id: "tree", side: "left" },
  { id: "layers", side: "left" },
  { id: "properties", side: "right" },
  { id: "problems", side: "bottom" },
] as const;
const shown = { left: "tools", right: "properties" } as const;

const people: Record<string, string> = { name: "Ad soyad", address: "Adres", date: "Tebliğ tarihi" };

function TemplateFieldDemo() {
  const field = useRef<TemplateFieldHandle>(null);
  const [text, setText] = useState<TemplatePart[]>(["Sayın ", { id: "name" }, ", yazınız elimize ulaştı."]);
  const token = (id: string) => ({ label: people[id] ?? id, invalid: !(id in people) });
  return (
    <div className="grid w-full max-w-xl gap-2">
      <TemplateField
        ref={field}
        label="Mektup"
        placeholder="Mektubunuzu yazın"
        value={text}
        onValueChange={setText}
        token={token}
      />
      <div className="flex flex-wrap gap-2">
        {Object.entries(people).map(([id, name]) => (
          <Button key={id} variant="outline" size="sm" onClick={() => field.current?.insert({ id })}>
            <PlusIcon />
            {name}
          </Button>
        ))}
      </div>
      <p className="text-muted-foreground text-sm">{templateSummary(text, token)}</p>
    </div>
  );
}

const letter =
  '<h2>Ruhsat başvurunuz</h2><p>Sayın <span data-token="name"></span>,</p><p>Başvurunuz <b>uygun bulunmuştur</b>. Gerekenler:</p><ul><li>Kimlik</li><li>Vergi levhası</li></ul>';

function RichTextDemo() {
  const editor = useRef<RichTextEditorHandle>(null);
  const [html, setHtml] = useState(letter);
  const token = (id: string) => ({ label: people[id] ?? id, invalid: !(id in people) });
  return (
    <div className="grid w-full max-w-3xl gap-2">
      <RichTextEditor
        ref={editor}
        label="Yazı"
        placeholder="Yazınızı yazın"
        value={html}
        onValueChange={setHtml}
        token={token}
        paper
        className="h-80"
        tools={
          <ToolbarMenu
            icon={PlusIcon}
            label="Alan ekle"
            showLabel
            entries={Object.entries(people).map(([id, label]) => ({
              label,
              onSelect: () => editor.current?.insert(id),
            }))}
          />
        }
      />
      <p className="whitespace-pre-line text-muted-foreground text-sm">
        {richTextLetters(html, (id) => people[id] ?? id)}
      </p>
    </div>
  );
}

const sqlWords = ["select", "from", "where", "order by", "group by"];
const sqlTables = [
  { name: "tahakkuk", about: "Tahakkuk eden borçlar" },
  { name: "tahsilat", about: "Yapılan ödemeler" },
];

function completeSql(text: string, caret: number, asked: boolean) {
  const word = /[a-zçğıöşü_]*$/i.exec(text.slice(0, caret))?.[0] ?? "";
  if (!word && !asked) return null;
  const items = [
    ...sqlTables.map(({ name, about }) => ({
      label: name,
      insert: name,
      icon: TableIcon,
      hint: "tablo",
      description: about,
    })),
    ...sqlWords.map((one) => ({ label: one, insert: `${one} `, icon: TypeIcon })),
  ].filter((item) => item.label.startsWith(word.toLowerCase()) && item.label !== word);
  return { from: caret - word.length, items };
}

function CompletionDemo() {
  const [sql, setSql] = useState("select * from ");
  return (
    <CodeField
      label="Tamamlanan ifade"
      language="sql"
      value={sql}
      onValueChange={setSql}
      complete={completeSql}
      rows={3}
    />
  );
}

function DockDemo() {
  const dock = useDock({ panels: places, defaultShown: shown });
  const properties = useSampleProperties();
  const note = (text: string) => <p className="p-3 text-muted-foreground text-sm">{text}</p>;
  return (
    <div className="flex h-[32rem] w-full overflow-hidden rounded-md border">
      <DockLayout
        dock={dock}
        label="Paneller"
        status={<span className="truncate">Kaydedildi</span>}
        panels={[
          {
            id: "tools",
            title: "Araçlar",
            icon: ShapesIcon,
            content: (
              <Toolbox
                label="Araçlar"
                groups={tools}
                onAdd={() => {}}
                className="relative min-h-0 flex-1 overflow-y-auto"
              />
            ),
          },
          { id: "tree", title: "Gezgin", icon: ListTreeIcon, content: note("Çizimdeki her şeyin ağacı.") },
          { id: "layers", title: "Katmanlar", icon: LayersIcon, content: note("Üstte duran önce.") },
          {
            id: "properties",
            title: "Özellikler",
            icon: SlidersHorizontalIcon,
            content: <ObjectInspector label="Özellikler" groups={groups} properties={properties} />,
          },
          {
            id: "problems",
            title: "Sorunlar",
            icon: TriangleAlertIcon,
            badge: <span className="tabular">2</span>,
            content: note("İki uyarı var."),
          },
        ]}
      >
        <div className="grid flex-1 place-items-center bg-(--surface-sunken) text-muted-foreground text-sm">
          Çizim alanı
        </div>
      </DockLayout>
    </div>
  );
}

/** DockLayout, Toolbox, Ruler, ObjectInspector with its cells, and CodeField. */
export function DesignToolsPage() {
  return (
    <Page title="Tasarım araçları" description="Bir çizimin, formun ya da raporun çevresinde duran parçalar.">
      <Demo
        title="Yerleşen paneller"
        description="Her kenar bir seferde bir paneli gösterir, simgelerine kadar katlanır ve kenarından genişletilir; bir panel sekmesinden tutularak ya da sağ tıkla başka kenara taşınır. Düzen tarayıcıda kalır. Dar pencerede paneller çizimin üzerine gelir, telefonda alttaki çubuktan açılır."
        code={`const dock = useDock({ storageKey: "plan.panels", panels: places, defaultShown: { left: "tools" } });

<DockLayout
  dock={dock}
  label="Paneller"
  status="Kaydedildi"
  panels={[
    { id: "tools", title: "Araçlar", icon: ShapesIcon, content: <Toolbox … /> },
    { id: "properties", title: "Özellikler", icon: SlidersHorizontalIcon, content: <ObjectInspector … /> },
  ]}
>
  …çizim…
</DockLayout>`}
      >
        <DockDemo />
      </Demo>
      <Demo
        title="Nesne gözlemcisi"
        description="Seçili olanın özellikleri: kategoriler ya da alfabetik sıra, sık kullanılanlar, arama, alt özellikler ve altta açıklama. Tab hücreden hücreye, Ctrl ile yukarı ve aşağı oklar satırdan satıra gider."
        code={`<ObjectInspector
  label="Özellikler"
  storageKey="plan.inspector"
  groups={[{ id: "layout", label: "Yerleşim" }]}
  properties={[
    {
      id: "x",
      label: "X",
      group: "layout",
      modified: true,
      description: "Sol kenardan uzaklık.",
      editor: () => <InspectorNumber value={x} unit="mm" units={{ cm: 10 }} onValueChange={setX} />,
      menu: () => [{ label: "Varsayılana dön", icon: RotateCcwIcon, onSelect: reset }],
    },
  ]}
/>`}
      >
        <InspectorDemo />
      </Demo>
      <Demo
        title="Araç kutusu"
        description="Bir basış aracı ele alır, çift basış ya da Enter ekler, araç kutudan sürüklenerek de çıkarılır. Dokunmatik ekranda önce araca, sonra çizime basılır. Tablo gibi önce bir şey soran araç, sorusunu yanında açar."
        code={`<Toolbox
  label="Araç kutusu"
  groups={[{ id: "basic", label: "Genel", items: [{ id: "text", label: "Yazı", icon: TypeIcon }] }]}
  armed={armed}
  onArmedChange={setArmed}
  onAdd={(tool) => add(tool.id)}
  onDrag={(tool, step) => step.phase === "end" && drop(tool.id, step.x, step.y)}
/>`}
      >
        <ToolboxDemo />
      </Demo>
      <Demo
        title="Uzun adlar"
        description="Bir tablonun sütunları ya da bir raporun alanları alt alta durur. Bir basış burada hiçbir şeyi ele almaz: alan sürüklenir ya da iki kez basılır."
        code={`<Toolbox
  layout="list"
  label="Alanlar"
  groups={[{ id: "rows", label: "Tahsilatlar", items: [{ id: "day", label: "Ödeme günü", icon: CalendarIcon }] }]}
  onAdd={(field) => insert(field.id)}
  onDrag={(field, step) => step.phase === "end" && drop(field.id, step.x, step.y)}
/>`}
      >
        <FieldsDemo />
      </Demo>
      <Demo
        title="Panel açan düğmeler"
        description="Araç çubuğunda bir palet, bir resim ya da birkaç alan açan düğme; simgesinin altındaki çizgi seçili rengi gösterir. Fareyle basmak imleci yazıdan almaz."
        code={`<Toolbar aria-label="Biçim" keepFocus>
  <ToolbarButton icon={BoldIcon} label="Kalın" pressed={bold} onClick={toggleBold} />
  <ToolbarPanel icon={BaselineIcon} label="Yazı rengi" mark={color}>
    <ColorPalette value={color} onValueChange={setColor} />
  </ToolbarPanel>
  <ToolbarPanel icon={AlignLeftIcon} label="Hizalama">
    {(close) => <AlignmentPad value={place} onValueChange={(next) => { setPlace(next); close(); }} />}
  </ToolbarPanel>
</Toolbar>`}
      >
        <ToolbarPanelDemo />
      </Demo>
      <Demo
        title="Cetvel"
        description="Yakınlaştırmaya uyan çizgiler ve sayılar; her parça kendi sıfırından başlar, eldeki nesnenin yeri gölgelenir."
        code={`<Ruler segments={[{ start: 0, length: 454 }]} length={454} pixelsPerUnit={3.78 * zoom} highlight={[76, 196]} />
<Ruler orientation="vertical" segments={bands} length={height} pixelsPerUnit={3.78 * zoom} />`}
      >
        <RulerDemo />
      </Demo>
      <Demo
        title="Kod kutusu"
        description="Yazılırken renklenen çok satırlı alan: formül, SQL, JSON. Yanlış yerin altı çizilir."
        code={`<CodeField label="SQL ifadesi" language="sql" lineNumbers value={sql} onValueChange={setSql}
  problems={[{ start: 41, length: 7, message: "Böyle bir tablo yok." }]} />`}
      >
        <CodeFieldDemo />
      </Demo>
      <Demo
        title="Tamamlayan kod kutusu"
        description="Bir sözcük yazılırken nasıl sürebileceği önerilir; Ctrl ile boşluk hepsini gösterir. Oklar seçer, Enter ya da Tab alır, Escape listeyi kapatır."
        code={`<CodeField label="SQL ifadesi" language="sql" value={sql} onValueChange={setSql}
  complete={(text, caret) => ({ from: wordStart(text, caret), items: [{ label: "tahakkuk", insert: "tahakkuk", hint: "tablo" }] })} />`}
      >
        <CompletionDemo />
      </Demo>
      <Demo
        title="Alanlı yazı"
        description="Sonradan dolacak yerler yazının içinde durur; bir harf gibi gezilir ve silinir. Kendi geri alması vardır, yapıştırılan yazı biçimsiz gelir."
        code={`<TemplateField ref={field} label="Mektup" value={["Sayın ", { id: "name" }, ","]} onValueChange={setText}
  token={(id) => ({ label: names[id] })} />
<Button onClick={() => field.current?.insert({ id: "address" })}>Adres</Button>`}
      >
        <TemplateFieldDemo />
      </Demo>
      <Demo
        title="Biçimli yazı"
        description="Bir mektup gibi yazılır: başlık, liste, tablo, renk. Yapıştırılan yazının yalnız kâğıtta karşılığı olan biçimi alınır. İçindeki alanlar bir harf gibi gezilir."
        code={`<RichTextEditor ref={editor} label="Yazı" value={html} onValueChange={setHtml}
  token={(id) => ({ label: names[id] })} paper
  tools={<ToolbarMenu label="Alan ekle" entries={…} />} />`}
      >
        <RichTextDemo />
      </Demo>
    </Page>
  );
}
