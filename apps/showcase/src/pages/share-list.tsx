import { BenchIcon, FloodlightIcon, GazeboIcon, SwingIcon } from "@kentos/components/common/place-icons";
import { ShareList, type SharePart, ShareStrip } from "@kentos/components/common/share-list";
import { formatNumber } from "@kentos/components/lib/format";
import { CoffeeIcon, Trash2Icon } from "lucide-react";
import { Demo, Page } from "../demo";

const area = (value: number, count: number) => ({
  value,
  valueText: `${formatNumber(value)} m²`,
  note: formatNumber(count),
});

const ground: SharePart[] = [
  { id: "lawn", label: "Çim", color: "green", pattern: "grass", ...area(5_480, 6) },
  { id: "flowers", label: "Çiçek", color: "pink", pattern: "flowers", ...area(260, 3) },
  { id: "paths", label: "Yürüyüş yolu", color: "amber", pattern: "gravel", ...area(1_120, 4) },
  { id: "hard", label: "Sert zemin", color: "amber", pattern: "slabs", ...area(860, 2) },
  { id: "water", label: "Su", color: "blue", pattern: "waves", ...area(740, 1) },
  {
    id: "playground",
    label: "Çocuk oyun alanı",
    color: "orange",
    icon: SwingIcon,
    mark: "area",
    ...area(620, 2),
  },
  { id: "cafe", label: "Kafe", color: "indigo", icon: CoffeeIcon, mark: "area", ...area(140, 1) },
  { id: "rest", label: "Çizilmemiş alan", unknown: true, value: 780, valueText: "780 m²" },
];

const equipment: SharePart[] = [
  { id: "bench", label: "Bank", color: "purple", icon: BenchIcon, value: 46 },
  { id: "bin", label: "Çöp kutusu", color: "purple", icon: Trash2Icon, value: 21 },
  { id: "light", label: "Projektör direği", color: "purple", icon: FloodlightIcon, value: 12 },
  { id: "gazebo", label: "Kamelya", color: "purple", icon: GazeboIcon, value: 5 },
];

const total = ground.reduce((sum, { value }) => sum + value, 0);

export function ShareListPage() {
  return (
    <Page
      title="Pay şeridi ve listesi"
      description="Bir bütünün nelerden oluştuğunu haritadaki renk, desen ve simgelerle gösterir. Şerit bir bakışta anlatır, liste sayıları verir."
    >
      <Demo
        title="Bir parkın zemini"
        description="İkisi de aynı parts dizisini alır. unknown, ne olduğu bilinmeyen bölümdür: rengi yoktur ve en sonda durur."
        code={`<ShareStrip label="Parkın zemini" parts={ground} />
<ShareList title="Zemin" parts={ground} total={total} noteTitle="Adet" valueTitle="Alan" />`}
      >
        <div className="grid w-full max-w-2xl gap-4">
          <ShareStrip label="Parkın zemini" parts={ground} />
          <ShareList title="Zemin" parts={ground} total={total} noteTitle="Adet" valueTitle="Alan" />
        </div>
      </Demo>
      <Demo
        title="Yalnızca sayılar"
        description="total verilmezse pay sütunu çıkmaz. Çubuklar en büyük satıra göre uzar."
        code={`<ShareList title="Donatılar" parts={equipment} />`}
      >
        <div className="w-full max-w-md">
          <ShareList title="Donatılar" parts={equipment} />
        </div>
      </Demo>
    </Page>
  );
}
