import { CoordinateImport, type CoordinateImportValue } from "@kentos/components/common/coordinate-import";
import { CoordinateMenu } from "@kentos/components/common/coordinate-menu";
import {
  type MapBase,
  type MapGeometry,
  type MapLayer,
  type MapShape,
  MapView,
} from "@kentos/components/common/map-view";
import { WindowDialog, WindowDialogBody, WindowDialogHeader } from "@kentos/components/common/window-dialog";
import { Button } from "@kentos/components/ui/button";
import { MapPinnedIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Demo, Page } from "../demo";

// Invented drawings in the middle of Ankara: no record of any land register.
const parcel: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [32.8537, 39.9207],
      [32.85437, 39.92078],
      [32.8543, 39.92118],
      [32.85364, 39.92109],
      [32.8537, 39.9207],
    ],
  ],
};
const building: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [32.85383, 39.92082],
      [32.85418, 39.92086],
      [32.85415, 39.92101],
      [32.85401, 39.920993],
      [32.854, 39.92104],
      [32.8538, 39.921015],
      [32.85383, 39.92082],
    ],
  ],
};
const street: MapGeometry = {
  type: "LineString",
  coordinates: [
    [32.8512, 39.9196],
    [32.8529, 39.92],
    [32.8548, 39.92045],
    [32.8563, 39.9213],
    [32.8571, 39.9224],
  ],
};
const door: MapGeometry = { type: "Point", coordinates: [32.854, 39.92081] };
const district: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [32.74, 39.9],
      [32.79, 39.86],
      [32.87, 39.85],
      [32.93, 39.88],
      [32.95, 39.93],
      [32.9, 39.97],
      [32.83, 39.965],
      [32.77, 39.945],
      [32.74, 39.9],
    ],
  ],
};

// An invented neighborhood: blocks of parcels between streets, each with a building and a door.
const [west, south] = [32.8512, 39.9196];
const box = (x: number, y: number, width: number, height: number): MapGeometry => ({
  type: "Polygon",
  coordinates: [
    [
      [west + x, south + y],
      [west + x + width, south + y],
      [west + x + width, south + y + height],
      [west + x, south + y + height],
      [west + x, south + y],
    ],
  ],
});
const lots = Array.from({ length: 6 * 4 * 8 }, (_, at) => {
  const [column, row, lot] = [Math.floor(at / 32), Math.floor(at / 8) % 4, at % 8];
  return {
    id: `${at}`,
    label: `${101 + column * 4 + row}/${lot + 1}`,
    x: column * 0.0016 + (lot % 4) * 0.00033,
    y: row * 0.0011 + Math.floor(lot / 4) * 0.0004,
  };
});
const parcels = lots.map(
  ({ id, label, x, y }): MapShape => ({ id: `p${id}`, label, geometry: box(x, y, 0.00033, 0.0004) }),
);
const buildings = lots.map(
  ({ id, x, y }): MapShape => ({ id: `b${id}`, geometry: box(x + 0.00008, y + 0.0001, 0.00017, 0.0002) }),
);
const doors = lots.map(
  ({ id, x, y }, at): MapShape => ({
    id: `d${id}`,
    label: `${at + 1}`,
    geometry: { type: "Point", coordinates: [west + x + 0.00016, south + y + 0.0001] },
  }),
);
const streets = ["Çınar", "Ihlamur", "Söğüt", "Kavak"].map(
  (name, at): MapShape => ({
    id: `s${at}`,
    label: `${name} Sokak`,
    geometry: {
      type: "LineString",
      coordinates: [
        [west - 0.0002, south - 0.00015 + at * 0.0011],
        [west + 0.0094, south - 0.00015 + at * 0.0011],
      ],
    },
  }),
);
const quarter = box(-0.0004, -0.0004, 0.0102, 0.0049);

function Neighborhood() {
  const [hidden, setHidden] = useState<readonly string[]>(["bina", "kapi"]);
  const layers = useMemo(
    (): MapLayer[] =>
      [
        { id: "parsel", label: "Parseller", shapes: parcels },
        { id: "bina", label: "Binalar", shapes: buildings, solid: true },
        { id: "sokak", label: "Sokaklar", shapes: streets },
        { id: "kapi", label: "Kapılar", shapes: doors },
      ].map((layer) => ({
        ...layer,
        hidden: hidden.includes(layer.id),
        note: layer.shapes.length.toLocaleString("tr-TR"),
      })),
    [hidden],
  );
  return (
    <MapView
      label="Mahallenin haritası"
      height="26rem"
      shapes={[{ id: "mahalle", geometry: quarter, label: "Örnek Mahallesi" }]}
      layers={layers}
      onLayerHiddenChange={(id, off) =>
        setHidden((before) => (off ? [...before, id] : before.filter((other) => other !== id)))
      }
      details={(shape) => (
        <>
          <p className="font-semibold">{shape.label ?? "Bina"}</p>
          <p className="text-muted-foreground text-sm">Örnek Mahallesi</p>
        </>
      )}
    />
  );
}

// The same parcel in metres, as a server gives it.
const parcelInMetres: MapGeometry = {
  type: "Polygon",
  coordinates: [
    [
      [401250.412, 4419650.118],
      [401307.664, 4419658.302],
      [401302.108, 4419702.771],
      [401245.733, 4419693.404],
      [401250.412, 4419650.118],
    ],
  ],
};
const loadParcel = async (system: "projected" | "geographic") => {
  await new Promise((done) => setTimeout(done, 400));
  return system === "projected" ? parcelInMetres : parcel;
};

function Import() {
  const [value, setValue] = useState<CoordinateImportValue | null>(null);
  return (
    <>
      <CoordinateImport onValueChange={setValue} />
      <p className="text-muted-foreground text-sm">
        {value ? `${value.fileName}: ${value.geometry.type}` : "Henüz çizim yok."}
      </p>
    </>
  );
}

// A tile server that is not there, as without a connection.
const unreachable: MapBase = { url: "/harita-yok/{z}/{x}/{y}.png", attribution: "Zemin: deneme sunucusu" };

function InWindow() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <MapPinnedIcon aria-hidden />
        Haritada göster
      </Button>
      <WindowDialog open={open} onOpenChange={setOpen} size="lg" dismissOnOutside>
        <WindowDialogHeader
          icon={MapPinnedIcon}
          title="Parsel 101/7"
          actions={
            <CoordinateMenu size="sm" name="Parsel 101/7" projection="TUREF / TM36" load={loadParcel} />
          }
        />
        <WindowDialogBody className="flex flex-col overflow-hidden p-0 [scrollbar-gutter:auto]">
          <MapView
            label="Parselin yeri"
            shapes={[{ id: "parsel", geometry: parcel }]}
            className="h-auto min-h-[60dvh] flex-1 rounded-none border-0"
          />
        </WindowDialogBody>
      </WindowDialog>
    </>
  );
}

export function MapPage() {
  const [second, setSecond] = useState(false);
  return (
    <Page
      title="Harita"
      description="Bir ya da birkaç çizimi sokak haritasında gösterir. Harita kitaplığı ilk harita açılınca yüklenir."
    >
      <Demo
        title="Bina ve parseli"
        description="Asıl çizim kalın ve dolgulu, çevresi (parsel) ince ve kesikli. Harita asıl çizime odaklanır."
        className="grid w-full grid-cols-1"
        code={`<MapView
  label="Binanın haritadaki yeri"
  shapes={[
    { id: "parsel", geometry: parcel, label: "Parsel 7", tone: "context" },
    { id: "bina", geometry: building, label: "A Blok" },
  ]}
/>`}
      >
        <MapView
          label="Binanın haritadaki yeri"
          shapes={[
            { id: "parsel", geometry: parcel, label: "Parsel 7", tone: "context" },
            { id: "bina", geometry: building, label: "A Blok" },
          ]}
        />
      </Demo>

      <Demo
        title="Sokak"
        description="Çizgi, sokak haritasında seçilsin diye altında beyaz bir kenarla çizilir."
        className="grid w-full grid-cols-1"
        code={`<MapView label="Sokağın güzergâhı" shapes={[{ id: "sokak", geometry: street, label: "Deneme Sokak" }]} />`}
      >
        <MapView
          label="Sokağın güzergâhı"
          shapes={[{ id: "sokak", geometry: street, label: "Deneme Sokak" }]}
        />
      </Demo>

      <Demo
        title="Kapı"
        description="Tek nokta 18. yakınlıkta açılır. Çizimler değişince harita yeniden odaklanır."
        className="grid w-full grid-cols-1 gap-3"
        code={`<MapView label="Kapının yeri" height="16rem" shapes={[{ id: "kapi", geometry: door, label: "12/A" }]} />`}
      >
        <MapView
          label="Kapının yeri"
          height="16rem"
          shapes={
            second
              ? [{ id: "kapi-2", geometry: { type: "Point", coordinates: [32.8553, 39.9207] }, label: "14" }]
              : [{ id: "kapi", geometry: door, label: "12/A" }]
          }
        />
        <Button variant="outline" className="justify-self-start" onClick={() => setSecond(!second)}>
          Diğer kapıyı göster
        </Button>
      </Demo>

      <Demo
        title="Mahalle ve içindekiler"
        description="Çok sayıda çizim katmanlarda gelir; katman açılıp kapatılır, adlar yer olunca yazılır, sokağın adı yolu izler. Bir çizime basınca kartı açılır."
        className="grid w-full grid-cols-1"
        code={`<MapView
  label="Mahallenin haritası"
  shapes={[{ id: "mahalle", geometry: quarter, label: "Örnek Mahallesi" }]}
  layers={[
    { id: "parsel", label: "Parseller", shapes: parcels, note: "192" },
    { id: "sokak", label: "Sokaklar", shapes: streets },
    …
  ]}
  onLayerHiddenChange={(id, hidden) => …}
  onMove={({ extent, metersPerPixel }) => …}
  details={(shape) => <p>{shape.label}</p>}
/>`}
      >
        <Neighborhood />
      </Demo>

      <Demo
        title="Koordinatları indir"
        description="Çizimin köşeleri nokta dosyası olur: metin, NCN, arazi cihazının okuduğu CSV, GSI ve SDR, KML, KMZ, GeoJSON. Alanın ilk noktası sonda bir kez daha yazılır. Çizim ancak dosya seçilince istenir."
        code={`<CoordinateMenu name="Parsel 101/7" projection="TUREF / TM36" load={(system) => readGeometry(id, system)} />`}
      >
        <CoordinateMenu name="Parsel 101/7" projection="TUREF / TM36" load={loadParcel} />
        <CoordinateMenu name="Parsel 101/7" projection="TUREF / TM36" load={loadParcel} iconOnly />
      </Demo>

      <Demo
        title="Penceredeki harita"
        description="Harita pencereyi çerçevesiz doldurur; indirme düğmesi pencerenin başlığında durur."
        code={`<WindowDialogHeader
  icon={MapPinnedIcon}
  title="Parsel 101/7"
  actions={<CoordinateMenu size="sm" name="Parsel 101/7" projection="TUREF / TM36" load={…} />}
/>
<WindowDialogBody className="flex flex-col overflow-hidden p-0">
  <MapView label="Parselin yeri" shapes={shapes} className="h-auto min-h-[60dvh] flex-1 rounded-none border-0" />
</WindowDialogBody>`}
      >
        <InWindow />
      </Demo>

      <Demo
        title="Koordinat dosyası oku"
        description="Aynı biçimleri okur, noktaları gösterir ve nokta, çizgi ya da alan çizer. Hangi sayının sağa, hangisinin yukarı olduğu sayılardan anlaşılmıyorsa sorar."
        className="grid w-full grid-cols-1 gap-3"
        code={`<CoordinateImport types={["Polygon"]} onValueChange={(value) => setGeometry(value?.geometry ?? null)} />`}
      >
        <Import />
      </Demo>

      <Demo
        title="İlçe sınırı"
        description="Büyük bir alan da bütünüyle sığar."
        className="grid w-full grid-cols-1"
        code={`<MapView label="İlçenin sınırı" shapes={[{ id: "ilce", geometry: district, label: "Örnek İlçe" }]} />`}
      >
        <MapView label="İlçenin sınırı" shapes={[{ id: "ilce", geometry: district, label: "Örnek İlçe" }]} />
      </Demo>

      <Demo
        title="Zemin yüklenemediğinde"
        description="Bağlantı yokken çizimler kalır, haritanın üstünde bir satır durumu söyler."
        className="grid w-full grid-cols-1"
        code={`<MapView label="Zeminsiz harita" base={{ url: "/harita-yok/{z}/{x}/{y}.png", attribution: "…" }} shapes={shapes} />`}
      >
        <MapView
          label="Zeminsiz harita"
          height="16rem"
          base={unreachable}
          shapes={[{ id: "bina", geometry: building, label: "A Blok" }]}
        />
      </Demo>
    </Page>
  );
}
