import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { Field } from "@kentos/components/common/field";
import { SliderInput } from "@kentos/components/common/range-input";
import { TagBadge, TagList, type TagListItem } from "@kentos/components/common/tag-badge";
import { TagColorPicker } from "@kentos/components/common/tag-color-picker";
import { type TagColor, tagColorNames, tagColors } from "@kentos/components/lib/tag-color";
import { Input } from "@kentos/components/ui/input";
import { DatabaseIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const longName = "Yalnızca mesai saatlerinde güncellenebilir";

const tags = {
  production: { name: "üretim", color: "red" },
  test: { name: "test ortamı", color: "teal" },
  database: { name: "veritabanı", color: "indigo", icon: DatabaseIcon },
  backup: { name: "yedekli", color: "green" },
  old: { name: "yenilenecek", color: "amber" },
  outside: { name: "dışarıya açık", color: "purple" },
  hours: { name: longName, color: "blue" },
} satisfies Record<string, TagListItem>;

type Server = { id: string; name: string; tags: TagListItem[] };

const servers: Server[] = [
  {
    id: "app",
    name: "Uygulama sunucusu",
    tags: [tags.production, tags.outside, tags.backup, tags.hours, tags.old],
  },
  { id: "database", name: "Veritabanı sunucusu", tags: [tags.production, tags.database, tags.backup] },
  { id: "files", name: "Dosya sunucusu", tags: [tags.hours, tags.old] },
  { id: "trial", name: "Deneme sunucusu", tags: [tags.test] },
];

const columns: DataColumn<Server>[] = [
  { id: "name", header: "Sunucu", value: (server) => server.name, mobile: "title" },
  {
    id: "tags",
    header: "Etiketler",
    value: (server) => server.tags.map((tag) => tag.name).join(", "),
    cell: (server) => <TagList tags={server.tags} size="sm" />,
  },
];

type Machine = Record<"id" | "name" | "address" | "place" | "system" | "memory" | "disk" | "seen", string> & {
  tags: TagListItem[];
};

const machines: Machine[] = [
  {
    id: "archive",
    name: "Arşiv sunucusu",
    tags: [{ name: "arşiv odası", color: "amber" }, tags.backup],
    address: "10.20.4.11",
    place: "Ana bina, 2. kat",
    system: "Debian 13",
    memory: "41 / 64 GB",
    disk: "7,2 / 12 TB",
    seen: "2 dakika önce",
  },
  {
    id: "trial",
    name: "Deneme sunucusu",
    tags: [{ name: "deneme", color: "teal" }],
    address: "10.20.4.27",
    place: "Ana bina, 2. kat",
    system: "Ubuntu 26.04",
    memory: "6 / 16 GB",
    disk: "0,1 / 1 TB",
    seen: "1 dakika önce",
  },
  {
    id: "mail",
    name: "E-posta sunucusu",
    tags: [{ name: "Mesai dışında güncellenir", color: "blue" }],
    address: "10.20.6.3",
    place: "Ek bina, bodrum",
    system: "Debian 13",
    memory: "22 / 32 GB",
    disk: "1,8 / 4 TB",
    seen: "şimdi",
  },
];

const machineColumns: DataColumn<Machine>[] = [
  { id: "name", header: "Sunucu", value: (machine) => machine.name, mobile: "title" },
  {
    id: "tags",
    header: "Etiketler",
    value: (machine) => machine.tags.map((tag) => tag.name).join(", "),
    cell: (machine) => <TagList tags={machine.tags} size="sm" />,
  },
  { id: "address", header: "Adres", value: (machine) => machine.address, mobile: "subtitle" },
  { id: "place", header: "Yer", value: (machine) => machine.place },
  { id: "system", header: "Sistem", value: (machine) => machine.system, mobile: "hidden" },
  { id: "memory", header: "Bellek", value: (machine) => machine.memory, mobile: "hidden" },
  { id: "disk", header: "Disk", value: (machine) => machine.disk, mobile: "hidden" },
  { id: "seen", header: "Son bağlantı", value: (machine) => machine.seen, mobile: "hidden" },
];

export function TagBadgePage() {
  const [kept, setKept] = useState<TagListItem[]>([tags.production, tags.backup, tags.old]);
  const [width, setWidth] = useState(320);
  const [name, setName] = useState("üretim");
  const [color, setColor] = useState<TagColor | null>("red");
  return (
    <Page
      title="Etiketler"
      description="Kullanıcının kendi adlandırıp renklendirdiği etiketler. Renk bir durum anlatmaz; “Çalışıyor”, “Hata” gibi durumlar için Rozet kullanın."
    >
      <Demo
        title="Etiket renkleri"
        description="Uygulama rengin adını saklar; nasıl göründüğünü tokenlar belirler, bu yüzden her renk açık ve koyu görünümde okunur. Üç boyu vardır, başına simge alabilir."
        className="grid w-full gap-4"
        code={`<TagBadge name="üretim" color="red" />
<TagBadge name="veritabanı" color="indigo" icon={DatabaseIcon} size="sm" />

import { tagColors, tagColorNames, type TagColor } from "@kentos/components/lib/tag-color";
tagColors;           // ["gray", "red", "orange", "amber", "green", "teal", "blue", "indigo", "purple", "pink"]
tagColorNames.amber; // "Kehribar"`}
      >
        <div className="flex flex-wrap gap-2">
          {tagColors.map((one) => (
            <TagBadge key={one} name={tagColorNames[one]} color={one} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TagBadge name="Küçük" color="indigo" size="sm" />
          <TagBadge name="Orta" color="indigo" />
          <TagBadge name="Büyük" color="indigo" size="lg" />
          <TagBadge name="Simgeli" color="indigo" icon={DatabaseIcon} />
        </div>
      </Demo>

      <Demo
        title="Bağlantı, düğme ve kaldırma"
        description="renderLink etiketi bağlantı, onClick düğme yapar; onRemove yanına kaldırma düğmesi koyar. Parmakla basılan alan 40 pikseldir."
        className="grid w-full gap-4"
        code={`<TagBadge name="üretim" color="red" renderLink={(props) => <Link to="/etiketler/$id" params={{ id }} {...props} />} />
<TagBadge name="veritabanı" color="indigo" onClick={() => filterBy(tag)} />
<TagBadge name="yedekli" color="green" onRemove={() => remove(tag)} />`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <TagBadge {...tags.production} renderLink={(props) => <a href="#tag-badge" {...props} />} />
          <TagBadge
            {...tags.database}
            onClick={() => toast("Liste “veritabanı” etiketine göre filtrelendi.")}
          />
        </div>
        <div className="flex min-h-9 flex-wrap items-center gap-2">
          {kept.map((tag) => (
            <TagBadge
              key={tag.name}
              name={tag.name}
              color={tag.color}
              onRemove={() => setKept(kept.filter((one) => one !== tag))}
            />
          ))}
          {kept.length ? null : (
            <span className="text-muted-foreground text-sm">Bütün etiketler kaldırıldı.</span>
          )}
        </div>
      </Demo>

      <Demo
        title="Sığmayan ad"
        description="Yerinden uzun bir ad üç noktayla biter; tamamı fareyle üzerine gelince, klavyeyle odaklanınca ve dokununca görünür. Sığan bir etiket klavyeyle gezilen bir durak değildir."
        className="grid w-full max-w-48 gap-2"
        code={`<div className="max-w-48">
  <TagBadge name="Yalnızca mesai saatlerinde güncellenebilir" color="blue" />
</div>`}
      >
        <TagBadge {...tags.hours} />
        <TagBadge {...tags.hours} onRemove={() => toast("Etiket kaldırıldı.")} />
        <TagBadge {...tags.backup} />
      </Demo>

      <Demo
        title="Tek satırda etiketler"
        description="TagList bulunduğu yerin genişliğine sığanları gösterir, kalanları “+3” diye sayar; adları ipucunda durur. max, yer olsa da en çok kaç etiket görüneceğini söyler."
        className="grid w-full gap-5"
        code={`<TagList tags={server.tags} />
<TagList tags={server.tags} max={3} size="sm" />

// Tabloda
{ id: "tags", header: "Etiketler", value: (s) => s.tags.map((t) => t.name).join(", "), cell: (s) => <TagList tags={s.tags} size="sm" /> }`}
      >
        <div className="grid min-w-0 grid-cols-1 gap-3">
          <SliderInput
            label="Yerin genişliği"
            value={width}
            onValueChange={setWidth}
            min={80}
            max={720}
            step={10}
            suffix="px"
            className="max-w-sm"
          />
          <div className="max-w-full rounded-md border border-dashed p-2" style={{ width: width + 18 }}>
            <TagList tags={Object.values(tags)} />
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 font-medium text-sm">ana-sunucu</span>
          <TagList tags={Object.values(tags)} max={3} size="sm" />
        </div>
        <DataTable
          caption="Sunucular ve etiketleri"
          rows={servers}
          columns={columns}
          getRowId={(server) => server.id}
        />
      </Demo>

      <Demo
        title="Yana kayan tabloda"
        description="Sütunlara yer yetmeyen bir tablo yana kayar ve her sütuna yalnızca istediği en az yeri verir. TagList o zaman ilk etiketin yerini ister, en çok 8rem: kısa bir ad bütün kalır, uzun ad üç noktayla biter, öteki etiketler sayaca geçer."
        className="grid w-full max-w-[44rem]"
        code={`<DataTable
  rows={machines}
  columns={[
    { id: "name", header: "Sunucu", value: (m) => m.name },
    { id: "tags", header: "Etiketler", cell: (m) => <TagList tags={m.tags} size="sm" /> },
    // … altı sütun daha
  ]}
/>`}
      >
        <DataTable
          caption="Sunucular, etiketleri ve kaynakları"
          rows={machines}
          columns={machineColumns}
          getRowId={(machine) => machine.id}
        />
      </Demo>

      <Demo
        title="Etiket rengi seçimi"
        description="Etiketin tanımlandığı formda renkler adlarıyla durur ve etiketin alacağı görünümü gösterir. Ok tuşları seçimi değiştirir. Herhangi bir renk gerekiyorsa Renk seçici kullanın."
        className="grid w-full gap-(--form-gap)"
        code={`const [color, setColor] = useState<TagColor | null>("red");

<Field label="Renk" group>
  <TagColorPicker value={color} onValueChange={setColor} />
</Field>`}
      >
        <Field label="Etiketin adı" className="max-w-xs">
          <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
        </Field>
        <Field label="Renk" group>
          <TagColorPicker value={color} onValueChange={setColor} />
        </Field>
        <div className="flex min-w-0 items-center gap-2 text-muted-foreground text-sm">
          Görünümü: <TagBadge name={name.trim() || "etiket"} color={color ?? undefined} />
        </div>
      </Demo>
    </Page>
  );
}
