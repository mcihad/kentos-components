import { SearchInput } from "@kentos/components/common/input-group";
import { Tour, type TourStep } from "@kentos/components/common/tour";
import { useTour } from "@kentos/components/lib/tour";
import { Button } from "@kentos/components/ui/button";
import { DownloadIcon, MapIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

const steps: TourStep[] = [
  {
    title: "Başvuru ekranına hoş geldiniz",
    text: "Ekranın en çok kullanılan üç yerini gösterelim. Bir dakika sürmez.",
  },
  {
    target: "[data-tour=ara]",
    title: "Başvuru arayın",
    text: "Ad, TC kimlik no ya da başvuru numarasının bir parçasını yazmanız yeterli.",
  },
  {
    target: "[data-tour=yeni]",
    title: "Yeni başvuru açın",
    text: "Gişede ya da telefonla gelen başvuruyu buradan kaydedin.",
  },
  {
    target: "[data-tour=liste]",
    side: "top",
    title: "Bekleyenler burada",
    text: "Süresi yaklaşan başvurular en üstte durur. Açmak için satıra basın.",
  },
];

const rows = [
  { no: "2026/4812", who: "Yol ve kaldırım onarımı", left: "1 gün kaldı" },
  { no: "2026/4797", who: "Ağaç budama", left: "3 gün kaldı" },
  { no: "2026/4790", who: "İşyeri açma ruhsatı", left: "9 gün kaldı" },
];

export function TourPage() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [finished, setFinished] = useState(false);
  const own = useTour("kentos-vitrin-turu", { auto: false });
  return (
    <Page
      title="Tanıtım turu"
      description="Yeni gelen kullanıcıya ekranı adım adım gösterir: anlatılan yeri aydınlatır, yanında ne işe yaradığını yazar."
    >
      <Demo
        title="Ekran turu"
        description="Hedefi olmayan adım ortada durur. Ok tuşlarıyla gezilir, Esc ile kapanır; telefonda kart ekranın altına, hedef alttaysa üstüne yerleşir."
        className="grid gap-4"
        code={`<Tour
  open={open}
  onOpenChange={setOpen}
  steps={[
    { title: "Başvuru ekranına hoş geldiniz", text: "Ekranın en çok kullanılan üç yerini gösterelim." },
    { target: "[data-tour=ara]", title: "Başvuru arayın", text: "Ad ya da başvuru numarası yazın." },
    { target: "[data-tour=liste]", side: "top", title: "Bekleyenler burada", text: "…" },
  ]}
/>

<SearchInput data-tour="ara" … />`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              setFinished(false);
              setOpen(true);
            }}
          >
            <MapIcon /> Turu başlat
          </Button>
          {finished ? <span className="text-muted-foreground text-sm">Tur tamamlandı.</span> : null}
        </div>
        <div className="grid grid-cols-1 gap-3 rounded-lg border p-3 md:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div data-tour="ara" className="min-w-0 flex-1 basis-48">
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Başvuru ara"
                aria-label="Başvuru ara"
              />
            </div>
            <Button variant="outline" size="icon" aria-label="Listeyi indir">
              <DownloadIcon />
            </Button>
            <Button data-tour="yeni">
              <PlusIcon /> Yeni başvuru
            </Button>
          </div>
          <ul data-tour="liste" className="divide-y">
            {rows.map((row) => (
              <li key={row.no} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="text-muted-foreground tabular">{row.no}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{row.who}</span>
                <span className="shrink-0 text-muted-foreground">{row.left}</span>
              </li>
            ))}
          </ul>
        </div>
        <Tour open={open} onOpenChange={setOpen} steps={steps} onFinish={() => setFinished(true)} />
      </Demo>

      <Demo
        title="İlk girişte açma"
        description="useTour turu ilk gelişte kendiliğinden açar ve görüldüğünü tarayıcıda saklar. Yardım menüsünden yeniden başlatılabilir olsun. Bu örnek kendiliğinden açılmaz."
        code={`const tour = useTour("basvuru-turu");

<Button variant="outline" onClick={() => tour.onOpenChange(true)}>Ekranı tanıt</Button>
<Tour {...tour} steps={steps} />`}
      >
        <Button variant="outline" onClick={() => own.onOpenChange(true)}>
          Ekranı tanıt
        </Button>
        <Tour
          {...own}
          steps={[
            {
              title: "İki adımlı kısa tur",
              text: "Kapatınca görüldü sayılır ve bir daha kendiliğinden açılmaz.",
            },
            { target: "h1", title: "Sayfanın başlığı", text: "Nerede olduğunuzu buradan görürsünüz." },
          ]}
        />
      </Demo>
    </Page>
  );
}
