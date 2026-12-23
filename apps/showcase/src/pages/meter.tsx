import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { Meter, type MeterLevel } from "@kentos/components/common/meter";
import { SliderInput } from "@kentos/components/common/range-input";
import { useState } from "react";
import { Demo, Page } from "../demo";

const budget: MeterLevel[] = [
  { from: 0.8, tone: "warning", label: "Ödeneğin sonuna yaklaşıldı" },
  { from: 1, tone: "danger", label: "Ödenek aşıldı" },
];

// A water tank is the other way around: low is bad.
const tank: MeterLevel[] = [
  { from: 0, tone: "danger", label: "Su kritik düzeyde" },
  { from: 0.2, tone: "warning", label: "Su azaldı" },
  { from: 0.4, tone: "brand" },
];

const load: MeterLevel[] = [
  { from: 0.8, tone: "warning", label: "Yüksek" },
  { from: 0.95, tone: "danger", label: "Kritik" },
];

type Server = { id: string; name: string; cpu: number; memory: number; disk: number };

const servers: Server[] = [
  { id: "app", name: "Uygulama sunucusu", cpu: 41, memory: 86, disk: 62 },
  { id: "database", name: "Veritabanı sunucusu", cpu: 72, memory: 97, disk: 58 },
  { id: "files", name: "Dosya sunucusu", cpu: 3, memory: 24, disk: 100 },
  { id: "backup", name: "Yedekleme sunucusu", cpu: 8, memory: 31, disk: 44 },
];

const loadColumn = (id: "cpu" | "memory" | "disk", header: string): DataColumn<Server> => ({
  id,
  header,
  value: (server) => server[id],
  width: "9rem",
  sortable: true,
  cell: (server) => (
    <Meter layout="inline" label={`${server.name}, ${header}`} value={server[id]} levels={load} />
  ),
});

const serverColumns: DataColumn<Server>[] = [
  { id: "name", header: "Sunucu", value: (server) => server.name, mobile: "title" },
  loadColumn("cpu", "İşlemci"),
  loadColumn("memory", "Bellek"),
  loadColumn("disk", "Disk"),
];

export function MeterPage() {
  const [spent, setSpent] = useState(84);
  return (
    <Page
      title="Doluluk çubuğu"
      description="Bir şeyin ne kadarının dolduğunu ya da kullanıldığını gösterir: ödenek, kota, depo. Süren bir işin ilerlemesi için İlerleme çubuğunu kullanın."
    >
      <Demo
        title="Eşikli doluluk"
        description="levels eşikleri verir; eşik aşılınca renk değişir ve yanında ne olduğu yazar, çünkü renk tek başına yetmez."
        className="grid gap-6"
        code={`<Meter
  label="Akaryakıt ödeneği"
  value={spent}
  levels={[
    { from: 0.8, tone: "warning", label: "Ödeneğin sonuna yaklaşıldı" },
    { from: 1, tone: "danger", label: "Ödenek aşıldı" },
  ]}
  hint="4 milyon ₺ ödenek"
/>`}
      >
        <Meter label="Akaryakıt ödeneği" value={spent} levels={budget} hint="4 milyon ₺ ödenek" />
        <SliderInput label="Harcanan" suffix="%" value={spent} onValueChange={setSpent} min={0} max={120} />
      </Demo>

      <Demo
        title="Düzeyler"
        description="Eşikler tersine de çalışır: su deposunda az olan kötüdür."
        className="grid gap-6"
        code={`const tank = [
  { from: 0, tone: "danger", label: "Su kritik düzeyde" },
  { from: 0.2, tone: "warning", label: "Su azaldı" },
  { from: 0.4, tone: "brand" },
];

<Meter label="Yeşiltepe su deposu" value={140} max={800} levels={tank} valueText="140 / 800 m³" />`}
      >
        <Meter label="Karaçam su deposu" value={640} max={800} levels={tank} valueText="640 / 800 m³" />
        <Meter label="Bahçelievler su deposu" value={260} max={800} levels={tank} valueText="260 / 800 m³" />
        <Meter label="Yeşiltepe su deposu" value={140} max={800} levels={tank} valueText="140 / 800 m³" />
      </Demo>

      <Demo
        title="Hedef işareti ve boyutlar"
        description="target bugün nerede olunması gerektiğini çubuğun üzerinde gösterir. Üç boyut vardır."
        className="grid gap-6"
        code={`<Meter label="Emlak vergisi tahsilatı" value={61} target={75} targetLabel="Kasım hedefi %75" size="lg" />
<Meter label="Toplu konut başvuruları" value={61} />
<Meter label="E-posta kotası" value={3.1} max={10} valueText="3,1 / 10 GB" size="sm" />`}
      >
        <Meter
          label="Emlak vergisi tahsilatı"
          value={61}
          target={75}
          targetLabel="Kasım hedefi %75"
          size="lg"
        />
        <Meter label="Toplu konut başvuruları" value={61} />
        <Meter label="E-posta kotası" value={3.1} max={10} valueText="3,1 / 10 GB" size="sm" />
      </Demo>

      <Demo
        title="Satır içinde"
        description="layout=&quot;inline&quot; bir tablo hücresi ya da sık satırlar için tek satırdır: çubuk ve arkasında değeri. Her satırda sayıya ve simgeye aynı yer ayrılır, çubuklar alt alta aynı yerde biter. Etiketi ekran okuyucu okur; eşiğin sözü fareyle üzerinde durunca da görünür. Telefonda kayıt kartındaki başlığının yanında durur."
        className="block"
        code={`{
  id: "memory",
  header: "Bellek",
  value: (server) => server.memory,
  width: "9rem",
  cell: (server) => (
    <Meter layout="inline" label={\`\${server.name}, Bellek\`} value={server.memory} levels={load} />
  ),
}`}
      >
        <DataTable
          caption="Sunucular"
          columns={serverColumns}
          rows={servers}
          getRowId={(server) => server.id}
          exportable={false}
        />
      </Demo>
    </Page>
  );
}
