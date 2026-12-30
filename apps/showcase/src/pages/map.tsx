import { Combobox } from "@kentos/components/common/combobox";
import { CoordinateImport, type CoordinateImportValue } from "@kentos/components/common/coordinate-import";
import { CoordinateMenu } from "@kentos/components/common/coordinate-menu";
import { FilterBar } from "@kentos/components/common/filter-bar";
import { googleSatellite, MapBases, openStreetMap } from "@kentos/components/common/map-base";
import { MapPanel, MapPanelSection } from "@kentos/components/common/map-panel";
import { MapSign } from "@kentos/components/common/map-sign";
import { MapSketchCard } from "@kentos/components/common/map-sketch-card";
import {
  type MapBase,
  type MapExtent,
  type MapGeometry,
  type MapLayer,
  type MapPlace,
  type MapShape,
  type MapSketch,
  type MapSketchPlace,
  MapView,
} from "@kentos/components/common/map-view";
import { RecordList, RecordRow } from "@kentos/components/common/record-list";
import { WindowDialog, WindowDialogBody, WindowDialogHeader } from "@kentos/components/common/window-dialog";
import { AppShell, AppShellHeader, AppShellMain } from "@kentos/components/layout/app-shell";
import { PageAction, PageActionMenu, PageWrapper } from "@kentos/components/layout/page";
import { PageTabs } from "@kentos/components/layout/page-tabs";
import { geometryExtent } from "@kentos/components/lib/map-shapes";
import {
  bearingBetween,
  crossesItself,
  metersAlong,
  metersBetween,
  metersText,
  nearestOnLine,
  squareMetersOf,
  squareMetersText,
} from "@kentos/components/lib/map-sketch";
import { useIsMobile } from "@kentos/components/lib/use-mobile";
import { Button } from "@kentos/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import {
  CircleDotIcon,
  InfoIcon,
  LandPlotIcon,
  MapPinnedIcon,
  PlusIcon,
  RouteIcon,
  SplineIcon,
  WaypointsIcon,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";
import { SitePlan } from "./map-plan";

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

// Invented parks of a town, the middle one with trees around its lawn.
const green = box(0.021, 0.016, 0.0026, 0.0018);
const parks = [
  { name: "Çınar Parkı", at: green },
  { name: "Ihlamur Parkı", at: box(0.004, 0.026, 0.0034, 0.0016) },
  { name: "Söğüt Parkı", at: box(0.036, 0.024, 0.0016, 0.0026) },
  { name: "Kavak Parkı", at: box(0.007, 0.007, 0.0016, 0.0014) },
  { name: "Dere boyu", at: box(0.03, 0.006, 0.0106, 0.0004) },
].map(({ name, at }): MapShape => ({ id: name, label: name, geometry: at }));
const trees = Array.from({ length: 24 }, (_, at) => ({ at, column: at % 6, row: Math.floor(at / 6) }))
  .filter(({ column, row }) => column === 0 || column === 5 || row === 0 || row === 3)
  .map(
    ({ at, column, row }): MapShape => ({
      id: `a${at}`,
      geometry: {
        type: "Point",
        coordinates: [west + 0.0212 + column * 0.00044, south + 0.0162 + row * 0.00046],
      },
    }),
  );

function FarAndNear() {
  const [isFar, setFar] = useState(true);
  return (
    <MapView
      label="Kentin parkları"
      height="24rem"
      layers={[
        { id: "park", label: "Parklar", color: "teal", shapes: parks, overview: isFar, labelsAbove: !isFar },
        {
          id: "agac",
          label: "Ağaçlar",
          color: "green",
          shapes: isFar ? noShapes : trees,
          note: isFar ? "yakınlaştırın" : undefined,
        },
      ]}
      onMove={({ metersPerPixel }) => setFar(metersPerPixel > 2)}
      details={(shape) => <p className="font-semibold">{shape.label ?? "Ağaç"}</p>}
    />
  );
}
const noShapes: readonly MapShape[] = [];

// An invented network under the streets of that neighborhood: a sewer that falls to the east and then to the south, beside
// it a drain for the rain, and in the second street a water main with its valves.
const columns = 7;
const rows = 4;
const spot = (column: number, row: number, aside = 0): [number, number] => [
  west - 0.0002 + column * 0.0016 + aside,
  south - 0.00015 + row * 0.0011 + aside,
];
const manholes = Array.from({ length: columns * rows }, (_, at): MapShape => {
  const [column, row] = [at % columns, Math.floor(at / columns)];
  return {
    id: `b${column}-${row}`,
    label: `KB${at + 1}`,
    geometry: { type: "Point", coordinates: spot(column, row) },
  };
});
const pipe = (
  id: string,
  from: [number, number],
  to: [number, number],
  label: string,
  direction?: MapShape["direction"],
): MapShape => ({ id, label, direction, geometry: { type: "LineString", coordinates: [from, to] } });
/** Which way the water of a pipe runs, for its sign in the card. */
function bearingOf({ geometry }: MapShape): number | undefined {
  const [from, to] = geometry.type === "LineString" ? geometry.coordinates : [];
  return from && to ? bearingBetween(from, to) : undefined;
}
/** Nobody has measured yet which way the water of the first sewers runs. */
const wayIn = (column: number): MapShape["direction"] => (column < 1 ? "assumed" : "known");
const sewers = manholes.flatMap(({ id }, at): MapShape[] => {
  const [column, row] = [at % columns, Math.floor(at / columns)];
  if (column < columns - 1) {
    const own = pipe(`h${id}`, spot(column, row), spot(column + 1, row), "Ø300 beton", wayIn(column));
    // One that was left in the ground, in which nothing runs.
    return column === 0 && row === 1 ? [{ ...own, direction: undefined, look: "broken" }] : [own];
  }
  return row > 0 ? [pipe(`h${id}`, spot(column, row), spot(column, row - 1), "Ø1000 beton", "known")] : [];
});
const drains = Array.from({ length: (columns - 1) * 2 }, (_, at): MapShape => {
  const [column, row] = [at % (columns - 1), at < columns - 1 ? 0 : 2];
  return pipe(`y${at}`, spot(column, row, 0.00006), spot(column + 1, row, 0.00006), "Ø600 koruge", "known");
});
const gratings = drains.map(
  ({ id }, at): MapShape => ({
    id: `i${id}`,
    geometry: {
      type: "Point",
      coordinates: spot(at % (columns - 1), at < columns - 1 ? 0 : 2, 0.00006),
    },
  }),
);
const mains = Array.from(
  { length: columns - 1 },
  (_, at): MapShape => pipe(`s${at}`, spot(at, 1, -0.00008), spot(at + 1, 1, -0.00008), "Ø200 PE"),
);
const valves = mains.flatMap(({ geometry }, at): MapShape[] =>
  at % 2 === 0 && geometry.type === "LineString"
    ? [
        {
          id: `v${at}`,
          label: `V${at / 2 + 1}`,
          geometry: { type: "Point", coordinates: geometry.coordinates[1] },
        },
      ]
    : [],
);
/** Two devices at the first valve measure what flows into the quarter, and how high the pressure is there. */
const meters: MapShape[] = valves.slice(0, 1).flatMap(({ geometry }) => [
  { id: "o1", label: "Mahalle girişi", geometry },
  { id: "o2", label: "Mahalle basıncı", geometry },
]);
/** The mains that have no water while the third valve is closed. */
const dry = mains.slice(4).map((main): MapShape => ({ ...main, id: `k${main.id}`, look: "bold" }));
const outfalls: MapShape[] = [
  { id: "d1", label: "Dere", geometry: { type: "Point", coordinates: spot(columns - 1, 0, -0.0006) } },
];
/** Where the water of a manhole comes from, the widest lines of the map, and the manhole itself. */
function above({ geometry }: MapShape): MapShape[] {
  if (geometry.type !== "Point") return [];
  const [x, y] = geometry.coordinates;
  const row = manholes.filter(({ geometry: own }) => own.type === "Point" && own.coordinates[1] === y);
  const line = row.flatMap(({ geometry: own }) =>
    own.type === "Point" && own.coordinates[0] <= x ? [own.coordinates] : [],
  );
  const ways = [
    { direction: "assumed" as const, coordinates: line.slice(0, 2) },
    { direction: "known" as const, coordinates: line.slice(1) },
  ];
  return [
    { id: "yer", label: "Su buraya geliyor", geometry },
    ...ways
      .filter(({ coordinates }) => coordinates.length > 1)
      .map(
        ({ direction, coordinates }): MapShape => ({
          id: direction,
          look: "bold",
          direction,
          geometry: { type: "LineString", coordinates },
        }),
      ),
  ];
}
const town: MapExtent = [west - 0.0006, south - 0.0008, west + 0.0098, south + 0.0036];

function Network() {
  const [hidden, setHidden] = useState<readonly string[]>(["parsel"]);
  const [selected, setSelected] = useState<MapShape | null>(null);
  const [answer, setAnswer] = useState<MapShape[]>([]);
  const layers = useMemo(
    (): MapLayer[] =>
      [
        { id: "parsel", label: "Parseller", shapes: parcels },
        {
          id: "atiksu",
          label: "Atık su hatları",
          shapes: sewers,
          color: "amber" as const,
          mark: "line" as const,
        },
        {
          id: "yagmur",
          label: "Yağmur suyu hatları",
          shapes: drains,
          color: "green" as const,
          mark: "line" as const,
        },
        {
          id: "su",
          label: "İçme suyu hatları",
          shapes: mains,
          color: "blue" as const,
          mark: "line" as const,
        },
        {
          id: "susuz",
          label: "Susuz hatlar",
          shapes: dry,
          color: "red" as const,
          mark: "line" as const,
          still: true,
        },
        {
          id: "vana",
          label: "Vanalar",
          shapes: valves,
          color: "blue" as const,
          mark: "bowtie" as const,
        },
        {
          id: "baca",
          label: "Atık su bacaları",
          shapes: manholes,
          color: "amber" as const,
          mark: "ring" as const,
        },
        {
          id: "izgara",
          label: "Izgaralar",
          shapes: gratings,
          color: "green" as const,
          mark: "square" as const,
        },
        {
          id: "desarj",
          label: "Deşarj noktaları",
          shapes: outfalls,
          color: "amber" as const,
          mark: "triangle" as const,
        },
        {
          id: "olcum",
          label: "Ölçüm noktaları",
          shapes: meters,
          color: "blue" as const,
          mark: "gauge" as const,
        },
      ].map((layer) => ({ ...layer, hidden: hidden.includes(layer.id), quiet: answer.length > 0 })),
    [hidden, answer],
  );
  return (
    <MapView
      label="Şebekenin haritası"
      height="30rem"
      home={town}
      fitLabel="Şebekenin tamamı"
      shapes={answer}
      layers={layers}
      onLayerHiddenChange={(id, off) =>
        setHidden((before) => (off ? [...before, id] : before.filter((other) => other !== id)))
      }
      selected={selected}
      onSelectedChange={(shape) => {
        setSelected(shape);
        // The answer was about the manhole before. It stays while somebody looks at a pipe under it.
        if (shape?.geometry.type !== "LineString") setAnswer([]);
      }}
      details={(shape) => (
        <>
          <p className="font-semibold">{shape.label ?? "Izgara"}</p>
          {shape.direction ? (
            <p className="mt-1 flex items-center gap-1.5 text-sm">
              <MapSign
                mark="line"
                color={shape.color}
                direction={shape.direction}
                bearing={bearingOf(shape)}
                className="size-4"
              />
              {shape.direction === "known" ? "Su bu yöne akıyor" : "Su bu yöne akıyor (doğrulanmadı)"}
            </p>
          ) : null}
          {shape.mark === "ring" ? (
            <Button size="sm" className="mt-3 w-full" onClick={() => setAnswer(above(shape))}>
              Nereden geliyor
            </Button>
          ) : null}
        </>
      )}
    />
  );
}

/** Points that somebody measured along a new water main, the first of them on the main from which it leaves. */
const surveyed = [
  [0.08, 0],
  [0.27, 0.0002],
  [0.46, 0.0002],
  [0.65, 0.00022],
  [0.84, 0.00012],
  [0.46, -0.00015],
].map(([share = 0, beside = 0], at): MapShape => {
  const [x, y] = spot(1, 1, -0.00008);
  return {
    id: `o${at + 1}`,
    label: `${at + 1}`,
    look: "bold",
    geometry: { type: "Point", coordinates: [x + share * 0.0032, y + beside] },
  };
});

/**
 * What somebody draws on the water mains of that neighborhood: something new, by hand or from the points of a survey, or a shape
 * that takes another place.
 */
type Task = { title: string; done: string; kind: MapSketch["kind"]; picks?: boolean; moved?: MapShape };

const cornersOf = ({ geometry }: MapShape): readonly MapSketchPlace[] => {
  // The last corner of an area repeats its first.
  const corners =
    geometry.type === "LineString"
      ? geometry.coordinates
      : geometry.type === "Polygon"
        ? (geometry.coordinates[0]?.slice(0, -1) ?? [])
        : [];
  return corners.map(([x, y]) => ({ at: [x, y] }));
};

/** What somebody does with a shape that is there. */
const changeOf = (shape: MapShape): Task => {
  if (shape.geometry.type === "Point") {
    return { title: `${shape.label} taşınıyor`, done: "Taşı", kind: "point", moved: shape };
  }
  return shape.geometry.type === "Polygon"
    ? { title: "Sınırı düzelt", done: "Bitir", kind: "area", moved: shape }
    : { title: "Güzergâhı düzelt", done: "Bitir", kind: "line", moved: shape };
};

/** What a place means that somebody pressed for a valve. */
function saysPlace({ at, on }: MapSketchPlace) {
  if (on?.geometry.type !== "LineString") return "Boş bir yerde duruyor, hiçbir hattın üzerinde değil.";
  const found = nearestOnLine(on.geometry.coordinates, at);
  return `${on.label} hattının üzerinde. Batı ucundan ${metersText(found?.along ?? 0)} uzakta.`;
}

function Drawing() {
  const [pipes, setPipes] = useState<readonly MapShape[]>(mains);
  const [points, setPoints] = useState<readonly MapShape[]>(valves);
  const [lawns, setLawns] = useState<readonly MapShape[]>([]);
  const [task, setTask] = useState<Task | null>(null);
  /** The places after each step, so that "Geri al" takes back whatever came last, such as a corner that was dragged. */
  const [steps, setSteps] = useState<readonly (readonly MapSketchPlace[])[]>([[]]);
  const places = steps.at(-1) ?? [];
  const [selected, setSelected] = useState<MapShape | null>(null);
  const [last, setLast] = useState<MapGeometry | null>(null);
  const [network, setNetwork] = useState("");
  const begin = (next: Task | null) => {
    setTask(next);
    setSteps([next?.moved ? cornersOf(next.moved) : []]);
    if (!next?.moved) setSelected(null);
  };
  const from = task?.moved?.geometry.type === "Point" ? task.moved.geometry.coordinates : undefined;
  const sketch = useMemo(
    (): MapSketch | null =>
      task && {
        kind: task.kind,
        places,
        // The old course of a line must not hold its corners back, and a lawn lies beside another one, not on a main.
        joins: ({ id }) =>
          task.kind === "point" || (id !== task.moved?.id && (task.kind === "line") !== id.startsWith("y")),
        whole: task.kind !== "point" && task.moved !== undefined,
        picks: task.picks,
        from: from && [from[0], from[1]],
        direction: "assumed",
        color: task.kind === "area" ? "green" : "blue",
        mark: "bowtie",
      },
    [task, places, from],
  );
  const [place] = places;
  const taken = task?.kind === "point" && place?.on?.geometry.type === "Point" ? place.on : undefined;
  // Beside every main nothing on the map says to which network the valve belongs.
  const asks = task?.kind === "point" && !from && place !== undefined && !place.on;
  const outline = places.map(({ at }) => at);
  const isCrossed = task?.kind === "area" && places.length > 2 && crossesItself(outline);
  const isReady =
    task?.kind === "area"
      ? places.length > 2 && !isCrossed
      : task?.kind === "line"
        ? places.length > 1
        : place !== undefined && !taken && (!asks || network !== "");
  const save = () => {
    if (!task || !place || !isReady) return;
    const corners = places.map(({ at }) => [at[0], at[1]] as const);
    const geometry: MapGeometry =
      task.kind === "area"
        ? { type: "Polygon", coordinates: [[...corners, ...corners.slice(0, 1)]] }
        : task.kind === "line"
          ? { type: "LineString", coordinates: corners }
          : { type: "Point", coordinates: [place.at[0], place.at[1]] };
    if (task.kind === "area") {
      setLawns(
        task.moved
          ? lawns.map((lawn) => (lawn.id === task.moved?.id ? { ...lawn, geometry } : lawn))
          : [...lawns, { id: `y${lawns.length}`, label: `Çim ${lawns.length + 1}`, geometry }],
      );
    } else if (task.kind === "line") {
      setPipes(
        task.moved
          ? pipes.map((pipe) => (pipe.id === task.moved?.id ? { ...pipe, geometry } : pipe))
          : [...pipes, { id: `s${pipes.length}`, label: "Ø110 PE", geometry }],
      );
    } else if (task.moved && from) {
      // The mains that end at the valve come along.
      const isThere = ([x, y]: readonly number[]) => x === from[0] && y === from[1];
      setPipes(
        pipes.map((pipe) =>
          pipe.geometry.type === "LineString" && pipe.geometry.coordinates.some(isThere)
            ? {
                ...pipe,
                geometry: {
                  type: "LineString",
                  coordinates: pipe.geometry.coordinates.map((corner) =>
                    isThere(corner) ? place.at : corner,
                  ),
                },
              }
            : pipe,
        ),
      );
      setPoints(points.map((point) => (point.id === task.moved?.id ? { ...point, geometry } : point)));
    } else {
      setPoints([...points, { id: `v+${points.length}`, label: `V${points.length + 1}`, geometry }]);
    }
    setLast(geometry);
    begin(null);
    setSelected(null);
  };
  const status = () => {
    if (task?.kind === "area") {
      const area = `${places.length} köşe, ${squareMetersText(squareMetersOf(outline))}.`;
      if (task.moved) {
        return steps.length > 1
          ? area
          : "Köşeleri sürükleyin. Kenarı çekince yeni köşe olur, köşeye basınca kalkar.";
      }
      return places.length > 2
        ? `${area} İlk köşeye basınca biter.`
        : places.length > 0
          ? "Köşelere sırayla basın."
          : "Yeşil alanın bir köşesine basın.";
    }
    if (task?.kind === "line") {
      const length = `${places.length} köşe, ${metersText(metersAlong(places.map(({ at }) => at)))}.`;
      if (task.picks) {
        return places.length > 1
          ? `${length} Noktaya bir daha basınca çizgiden çıkar.`
          : "Ölçülen noktalara sırayla basın.";
      }
      if (task.moved) {
        return steps.length > 1
          ? length
          : "Köşeleri sürükleyin. Çizgiyi çekince yeni köşe olur, köşeye basınca kalkar.";
      }
      return places.length > 1
        ? `${length} Son köşeye bir daha basınca biter.`
        : places.length > 0
          ? "Köşelere sırayla basın."
          : "Hattın başladığı yere basın.";
    }
    if (from) {
      return place
        ? `Eski yerinden ${metersText(metersBetween(from, place.at))} uzakta.`
        : "Yeni yerine basın ya da vanayı sürükleyin.";
    }
    return place ? saysPlace(place) : "Vananın yerine basın. Yakınındaki hattın üzerine oturur.";
  };
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => begin({ title: "Vana ekle", done: "Ekle", kind: "point" })}>
          <PlusIcon aria-hidden />
          Vana ekle
        </Button>
        <Button variant="outline" onClick={() => begin({ title: "Hat çiz", done: "Bitir", kind: "line" })}>
          <SplineIcon aria-hidden />
          Hat çiz
        </Button>
        <Button
          variant="outline"
          onClick={() => begin({ title: "Yeşil alan çiz", done: "Bitir", kind: "area" })}
        >
          <LandPlotIcon aria-hidden />
          Yeşil alan çiz
        </Button>
        <Button
          variant="outline"
          onClick={() => begin({ title: "Noktaları birleştir", done: "Bitir", kind: "line", picks: true })}
        >
          <WaypointsIcon aria-hidden />
          Noktaları birleştir
        </Button>
      </div>
      <MapView
        label="Çizim yapılan harita"
        height="30rem"
        home={[spot(1, 1)[0], spot(1, 1)[1] - 0.0005, spot(3, 1)[0], spot(3, 1)[1] + 0.0003]}
        maxZoom={22}
        layers={[
          ...(lawns.length > 0
            ? [{ id: "yesil", label: "Yeşil alanlar", shapes: lawns, color: "green" as const, solid: true }]
            : []),
          { id: "hat", label: "İçme suyu hatları", shapes: pipes, color: "blue", mark: "line" },
          { id: "vana", label: "Vanalar", shapes: points, color: "blue", mark: "bowtie" },
          ...(task?.picks
            ? [{ id: "olculen", label: "Ölçülen noktalar", shapes: surveyed, color: "purple" as const }]
            : []),
        ]}
        selected={selected}
        onSelectedChange={setSelected}
        details={(shape) => (
          <>
            <p className="font-semibold">{shape.label}</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-3 w-full"
              onClick={() => begin(changeOf(shape))}
            >
              {shape.geometry.type === "Point" ? "Taşı" : changeOf(shape).title}
            </Button>
          </>
        )}
        sketch={sketch}
        onSketchChange={(next) => setSteps([...steps, next])}
        onSketchEnd={save}
        onSketchCancel={() => begin(null)}
        card={
          task ? (
            <MapSketchCard
              title={task.title}
              status={status()}
              problem={
                taken
                  ? `Burada zaten ${taken.label} var.`
                  : isCrossed
                    ? "Alanın kenarları birbirini kesiyor."
                    : undefined
              }
              onCancel={() => begin(null)}
              onUndo={task.kind !== "point" ? () => setSteps(steps.slice(0, -1)) : undefined}
              undoDisabled={steps.length < 2}
              action={
                <Button size="sm" disabled={!isReady} onClick={save}>
                  {task.done}
                </Button>
              }
            >
              {asks ? (
                <Select value={network} onValueChange={setNetwork}>
                  <SelectTrigger size="sm" className="w-full" aria-label="Şebeke">
                    <SelectValue placeholder="Şebeke seçin" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="icme">İçme suyu şebekesi</SelectItem>
                    <SelectItem value="kullanma">Kullanma suyu şebekesi</SelectItem>
                  </SelectContent>
                </Select>
              ) : null}
            </MapSketchCard>
          ) : undefined
        }
      />
      <p className="break-all text-muted-foreground text-sm">
        {last ? `Son çizim: ${JSON.stringify(last)}` : "Henüz çizim yok."}
      </p>
    </>
  );
}

/** The manholes of a street, from its beginning on. */
const manholesIn = (street: string | null) =>
  manholes.filter((_, at) => streets[Math.floor(at / columns)]?.id === street);

/** Those that somebody has to clean, by the numbers that they have on the map and beside it. */
const toClean = (street: string | null, marked: readonly string[]) =>
  manholesIn(street)
    .map((manhole, column) => ({ manhole, column }))
    .filter(({ manhole }) => marked.includes(manhole.id))
    .map(({ manhole, column }, at) => ({
      shape: { ...manhole, label: `${at + 1}`, mark: "number" } satisfies MapShape,
      name: manhole.label,
      distance: column * 137,
      note: column === 3 ? "Kapağı asfaltın altında" : undefined,
    }));

/** A page that a map fills to its edges, under the row of its search, which takes the map to a street and tells about it. */
function InPage() {
  const [found, setFound] = useState<string | null>(null);
  const [chosen, setChosen] = useState<MapShape | null>(null);
  const [target, setTarget] = useState<MapExtent | MapPlace>();
  /** Where the map stands, and where it stood before the search. */
  const now = useRef<MapPlace>(undefined);
  const before = useRef<MapPlace>(undefined);
  const street = streets.find(({ id }) => id === found);
  /** The manholes to clean, which somebody adds and leaves out on the map. */
  const [marked, setMarked] = useState<readonly string[]>([]);
  const stops = useMemo(() => toClean(found, marked), [found, marked]);
  // On a phone the panel and the card of a shape need the room of the floating button.
  const isBusy = useIsMobile() && (street !== undefined || chosen !== null);
  const find = (id: string | null) => {
    setFound(id);
    setMarked([0, 2, 3, 6].flatMap((column) => manholesIn(id)[column]?.id ?? []));
    setChosen(null);
    const next = streets.find((one) => one.id === id);
    if (next) {
      before.current ??= now.current;
      setTarget(geometryExtent([next.geometry]) ?? undefined);
    } else {
      setTarget(before.current);
      before.current = undefined;
    }
  };
  return (
    <AppShell height="clamp(36rem, 92dvh, 46rem)" pageHeader="tabs" sidebarShortcut={null}>
      <AppShellHeader>
        <PageTabs
          label="Açık sayfalar"
          tabs={[{ id: "harita", label: "Şebeke haritası", icon: RouteIcon }]}
          value="harita"
          onValueChange={() => undefined}
        />
      </AppShellHeader>
      <AppShellMain>
        <PageWrapper
          title="Şebeke haritası"
          description="Hatlar ve bacalar."
          fills
          bodyClassName="flex flex-col md:flex-row"
          actions={
            <PageActionMenu icon={PlusIcon} label="Ekle" variant="default" hidden={isBusy}>
              <PageAction
                icon={SplineIcon}
                label="Hat"
                description="Yolu haritada çizilir"
                onClick={() => toast("Hat çizimi açıldı")}
              />
              <PageAction
                icon={CircleDotIcon}
                label="Baca"
                description="Yerine haritada basılır"
                onClick={() => toast("Baca çizimi açıldı")}
              />
            </PageActionMenu>
          }
          filters={
            <FilterBar facets={[]} values={{}} onValuesChange={() => undefined} label="Haritada arama">
              <Combobox
                aria-label="Haritada ara"
                placeholder="Sokak ara"
                options={streets.map(({ id, label = "" }) => ({ value: id, label }))}
                value={found}
                clearable
                onValueChange={find}
                className="md:w-80"
              />
            </FilterBar>
          }
        >
          <MapView
            label="Sayfadaki harita"
            className="h-auto min-h-0 flex-1 rounded-none border-0"
            home={town}
            target={target}
            stays
            onMove={({ place }) => {
              now.current = place;
            }}
            shapes={street ? [{ ...street, tone: "context" }, ...stops.map(({ shape }) => shape)] : []}
            layers={[
              { id: "atiksu", label: "Atık su", shapes: sewers, color: "amber", mark: "line" },
              { id: "baca", label: "Bacalar", shapes: manholes, color: "amber", mark: "ring" },
            ]}
            selected={chosen}
            onSelectedChange={setChosen}
            details={({ id, label }) => (
              <>
                <p className="font-semibold">{manholes.find((one) => one.id === id)?.label ?? label}</p>
                {manholesIn(found).some((one) => one.id === id) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3 w-full"
                    onClick={() =>
                      setMarked((before) =>
                        before.includes(id) ? before.filter((one) => one !== id) : [...before, id],
                      )
                    }
                  >
                    {marked.includes(id) ? "Listeden çıkar" : "Listeye ekle"}
                  </Button>
                ) : null}
              </>
            )}
          />
          {street ? (
            <MapPanel
              label="Bulunan sokak"
              icon={WaypointsIcon}
              title={street.label}
              description="Atık su şebekesi · Örnek Mahallesi"
              closeLabel="Sokağı kapat"
              onClose={() => find(null)}
            >
              <MapPanelSection title="Temizlenecek bacalar" count={stops.length} trailing="Uzaklık">
                <RecordList flush dense>
                  {stops.map(({ shape, name, distance, note }) => (
                    <RecordRow
                      key={shape.id}
                      leading={<MapSign mark="number" label={shape.label} />}
                      title={name}
                      description={note}
                      trailing={`${distance} m`}
                      selected={chosen?.id === shape.id}
                      onSelect={() => setChosen(shape)}
                    />
                  ))}
                </RecordList>
              </MapPanelSection>
              <MapPanelSection title="Sokaktaki şebeke">
                <RecordList flush dense>
                  <RecordRow
                    leading={<MapSign mark="line" color="amber" className="size-3.5" />}
                    title="Atık su hattı"
                    trailing="6 hat (822 m)"
                  />
                  <RecordRow
                    leading={<MapSign mark="ring" color="amber" className="size-3.5" />}
                    title="Baca"
                    trailing="7"
                  />
                </RecordList>
              </MapPanelSection>
              <MapPanelSection title="Dikkat edilecekler">
                <RecordList flush dense>
                  <RecordRow
                    leading={<MapSign mark="line" color="amber" look="broken" className="size-3.5" />}
                    title={
                      <span className="font-normal text-muted-foreground">
                        Kesikli çizilen hat kullanılmıyor, bacaları yine de dolu olabilir.
                      </span>
                    }
                  />
                  <RecordRow
                    leading={<InfoIcon aria-hidden className="size-4 text-muted-foreground" />}
                    title={
                      <span className="font-normal text-muted-foreground">
                        Uzaklıklar sokağın başından ölçüldü.
                      </span>
                    }
                  />
                </RecordList>
              </MapPanelSection>
            </MapPanel>
          ) : null}
        </PageWrapper>
      </AppShellMain>
    </AppShell>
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
const unreachable: MapBase = {
  url: "/harita-yok/{z}/{x}/{y}.png",
  attribution: "Altlık: deneme sunucusu",
  label: "Deneme altlığı",
};

/** The grounds of every map on the page. */
const bases = [openStreetMap, googleSatellite];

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
    <MapBases value={bases}>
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
                ? [
                    {
                      id: "kapi-2",
                      geometry: { type: "Point", coordinates: [32.8553, 39.9207] },
                      label: "14",
                    },
                  ]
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
          title="Uzaktan ve yakından"
          description="Uzaktan bakınca parkların içi hafifçe dolar ve sınırı kalınlaşır, çünkü ince bir çizgi sokakların arasında kaybolur. Yakınlaşınca dolgu kalkar ve parkın içindekiler çizilir."
          className="grid w-full grid-cols-1"
          code={`<MapView
  label="Kentin parkları"
  layers={[
    { id: "park", label: "Parklar", color: "teal", shapes: parks, overview: isFar, labelsAbove: !isFar },
    { id: "agac", label: "Ağaçlar", color: "green", shapes: isFar ? [] : trees },
  ]}
  onMove={({ metersPerPixel }) => setFar(metersPerPixel > 2)}
/>`}
        >
          <FarAndNear />
        </Demo>

        <Demo
          title="Park planı"
          description="Her zemin türünün kendi deseni, her alanın ve yakından bakınca her donatının kendi simgesi var. Renk grubu, desen ve simge türü söyler. Mahalleler kesikli sınırla en altta durur. Bir yere basınca üstteki küçük alan seçilir, boş yere basınca mahalle. Kitap simgeli düğme haritadaki türlerin lejantını açar."
          className="grid w-full grid-cols-1"
          code={`<MapView
  label="Çınaraltı Parkı planı"
  layers={[
    { id: "mahalle", label: "Mahalleler", shapes: neighborhoods, color: "purple", dashed: true },
    {
      id: "zemin",
      label: "Zeminler",
      color: "green",
      pattern: "grass", // in the switch, and for shapes without one of their own
      shapes: ground, // { …, color: "amber", pattern: "bricks" }
      kinds: [{ label: "Kaldırım", color: "amber", pattern: "bricks" }, …], // for the key
    },
    { id: "oyun", label: "Oyun ve spor", color: "orange", mark: "area", solid: true, shapes: play /* { …, icon: SwingIcon } */ },
    { id: "donati", label: "Donatılar", color: "purple", mark: "square", shapes: things /* { …, icon: BenchIcon } */ },
  ]}
  details={(shape) => <p className="font-semibold">{shape.label}</p>}
/>`}
        >
          <SitePlan />
        </Demo>

        <Demo
          title="Şebeke ve bir sorunun cevabı"
          description="Katmanların rengi ve işareti olur; kullanılmayan hat kesikli çizilir. Hattın ucundaki ok suyun aktığı yönü gösterir: dolu ok bilinen yön, içi boş ok ölçülmemiş yöndür. Susuz hatlar altlarındaki mavi hattı örter. Bir bacaya basıp suyun nereden geldiğini sorun: cevap haritanın en kalın çizgisidir, okları bir süre akar, diğer katmanlar geri çekilir. Cevabın altındaki bir hatta basılınca yeri daha da kalınlaşır. Sığmayan katmanlar sondaki listede durur."
          className="grid w-full grid-cols-1"
          code={`<MapView
  label="Şebekenin haritası"
  home={town}
  shapes={answer /* { …, look: "bold", direction: "known" }, { …, direction: "assumed" } */}
  layers={[
    { id: "atiksu", label: "Atık su hatları", shapes: sewers, color: "amber", mark: "line", quiet: answer.length > 0 },
    { id: "susuz", label: "Susuz hatlar", shapes: dry /* { …, look: "bold" } */, color: "red", mark: "line", still: true },
    { id: "vana", label: "Vanalar", shapes: valves, color: "blue", mark: "bowtie" },
    { id: "baca", label: "Atık su bacaları", shapes: manholes, color: "amber", mark: "ring" },
    …
  ]}
  selected={selected}
  onSelectedChange={setSelected}
  details={(shape) => …}
/>`}
        >
          <Network />
        </Demo>

        <Demo
          title="Haritada çizim"
          description="Vana ekleyin ya da hat çizin: her basış bir yer koyar, yakındaki hatta ya da noktaya tam oturur, uzunluk çizginin ucunda yazar, oklar hattın yönünü gösterir. Konan yer sürüklenebilir. Bir vanaya basıp “Taşı” deyin: ucu orada olan hatlar onunla gelir. Bir hatta basıp “Güzergâhı düzelt” deyin: köşeleri sürüklenir, çizgi çekilince yeni köşe olur. “Yeşil alan çiz” bir alanın köşelerini sırayla alır ve büyüklüğünü ortasına yazar; ikinci alanın köşeleri birincinin kenarına oturur, aralarında boşluk kalmaz. “Noktaları birleştir” ölçülmüş noktalardan hat çizer: basılan nokta çizgiye girer, bir daha basılınca çıkar, çizgi bir noktaya çekilince o nokta araya girer. Klavyeyle: haritaya odaklanın, oklarla gezin, Enter ortadaki yeri koyar, Geri tuşu son yeri alır, Esc bırakır."
          className="grid w-full grid-cols-1 gap-3"
          code={`<MapView
  maxZoom={22}
  layers={layers}
  sketch={{
    kind: "point", // or "line", or "area"
    places, // [{ at: [32.85, 39.92], on: shape }]
    joins: (shape) => isInNetwork(shape.id),
    picks: false, // true for a line through points that the map shows already
    from: moved && [32.85, 39.92],
    direction: "assumed", // arrows on a line, from its first corner to its last
    mark: "bowtie",
  }}
  onSketchChange={setPlaces}
  onSketchEnd={save /* the last corner of a line pressed once more, or the first one of an area */}
  onSketchCancel={stop /* Escape */}
  card={
    <MapSketchCard
      title="Vana ekle"
      status={place ? "Ø200 PE hattının üzerinde." : "Vananın yerine basın."}
      problem={taken && "Burada zaten V2 var."}
      onCancel={stop}
      action={<Button size="sm" disabled={!place} onClick={save}>Ekle</Button>}
    />
  }
/>`}
        >
          <Drawing />
        </Demo>

        <Demo
          title="Sayfayı dolduran harita"
          description="Harita sayfanın kenarlarına kadar uzanır, arama üstündeki ince satırda durur. Bir sokak arayın: harita oraya gider, temizlenecek bacalar yandaki panoda haritadaki numaralarıyla durur ve satırına basılan baca haritada seçilir. Haritada bir bacaya basıp listeye ekleyin ya da çıkarın: harita yerinde kalır. Pano kapanınca harita eski yerine döner. Telefonda pano haritanın altındadır, Ekle düğmesi de haritanın üstünde, haritanın kendi düğmelerinin altında durur."
          className="block p-0 md:p-0"
          code={`<PageWrapper
  title="Şebeke haritası"
  fills
  bodyClassName="flex flex-col md:flex-row"
  filters={<FilterBar …><Combobox placeholder="Sokak ara" … /></FilterBar>}
  actions={
    // On a phone the panel and the card of a shape need the room of the floating button.
    <PageActionMenu icon={PlusIcon} label="Ekle" variant="default" hidden={isPhone && Boolean(street || chosen)}>
      <PageAction icon={SplineIcon} label="Hat" onClick={drawPipe} />
      <PageAction icon={CircleDotIcon} label="Baca" onClick={drawManhole} />
    </PageActionMenu>
  }
>
  <MapView
    label="…"
    className="h-auto min-h-0 flex-1 rounded-none border-0"
    home={town}
    target={target /* the extent of the street, and the place before the search once the panel closes */}
    stays // somebody adds a manhole to the list on its card, and goes on where they are
    onMove={({ place }) => { now.current = place; }}
    layers={layers}
    shapes={stops /* { …, label: "1", mark: "number" } */}
    selected={chosen}
    onSelectedChange={setChosen}
  />
  {street ? (
    <MapPanel
      label="Bulunan sokak"
      icon={WaypointsIcon}
      title={street.label}
      description="Atık su şebekesi · Örnek Mahallesi"
      onClose={close}
    >
      <MapPanelSection title="Temizlenecek bacalar" count={stops.length} trailing="Uzaklık">
        <RecordList flush dense>
          {stops.map(({ shape, name, distance }) => (
            <RecordRow
              leading={<MapSign mark="number" label={shape.label} />}
              title={name}
              trailing={\`\${distance} m\`}
              selected={chosen?.id === shape.id}
              onSelect={() => setChosen(shape)}
            />
          ))}
        </RecordList>
      </MapPanelSection>
      …
    </MapPanel>
  ) : null}
</PageWrapper>`}
        >
          <div className="isolate">
            <InPage />
          </div>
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
          <MapView
            label="İlçenin sınırı"
            shapes={[{ id: "ilce", geometry: district, label: "Örnek İlçe" }]}
          />
        </Demo>

        <Demo
          title="Altlık"
          description="Katman düğmesi sokak haritası ile uydu görüntüsü arasında geçirir ya da altlığı kaldırır. Seçim bütün haritalar için geçerlidir, tarayıcı hatırlar. Harita yerinde kalır."
          className="grid w-full grid-cols-1"
          code={`<MapBases value={[openStreetMap, googleSatellite]}>
  <MapView label="Uydu görüntüsünde bina" shapes={shapes} />
</MapBases>`}
        >
          <MapView
            label="Uydu görüntüsünde bina"
            shapes={[
              { id: "parsel", geometry: parcel, label: "Parsel 7", tone: "context" },
              { id: "bina", geometry: building, label: "A Blok" },
            ]}
          />
        </Demo>

        <Demo
          title="Altlık yüklenemediğinde"
          description="Bağlantı yokken çizimler kalır, haritanın üstünde bir satır durumu söyler. Bu haritanın kendi altlığı var."
          className="grid w-full grid-cols-1"
          code={`<MapView label="Altlıksız harita" base={{ url: "/harita-yok/{z}/{x}/{y}.png", attribution: "…" }} shapes={shapes} />`}
        >
          <MapView
            label="Altlıksız harita"
            height="16rem"
            base={unreachable}
            shapes={[{ id: "bina", geometry: building, label: "A Blok" }]}
          />
        </Demo>
      </Page>
    </MapBases>
  );
}
