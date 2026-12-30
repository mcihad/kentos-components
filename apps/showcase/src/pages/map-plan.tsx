import {
  type MapGeometry,
  type MapKind,
  type MapLayer,
  type MapShape,
  MapView,
} from "@kentos/components/common/map-view";
import {
  BasketballIcon,
  BenchIcon,
  FloodlightIcon,
  GazeboIcon,
  SlideIcon,
  SwingIcon,
} from "@kentos/components/common/place-icons";
import { CoffeeIcon, DumbbellIcon, ToiletIcon, TreeDeciduousIcon, TreePineIcon } from "lucide-react";
import { useState } from "react";

// An invented park between two invented neighborhoods, measured in metres from its corner in the south west.
type Place = readonly [east: number, north: number];
const [west, south] = [32.8602, 39.9162];
const on = ([east, north]: Place): [number, number] => [west + east / 85_400, south + north / 111_000];
const area = (...corners: Place[]): MapGeometry => ({
  type: "Polygon",
  coordinates: [[...corners, ...corners.slice(0, 1)].map(on)],
});
const field = (east: number, north: number, width: number, height: number): MapGeometry =>
  area([east, north], [east + width, north], [east + width, north + height], [east, north + height]);
/** A place with a round edge, such as a pond. */
const pool = (east: number, north: number, wide: number, high: number): MapGeometry =>
  area(
    ...Array.from({ length: 28 }, (_, at): Place => {
      const turn = (at / 28) * 2 * Math.PI;
      return [east + Math.cos(turn) * wide, north + Math.sin(turn) * high];
    }),
  );

const border: Place[] = [
  [-60, 40],
  [10, 34],
  [74, 47],
  [150, 38],
  [230, 52],
];
const neighborhoods: MapShape[] = [
  {
    id: "m1",
    label: "ÇINARALTI MAH.",
    geometry: area(...border, [215, 150], [90, 165], [-50, 140]),
  },
  {
    id: "m2",
    label: "DERE MAH.",
    geometry: area(...border, [225, -70], [80, -85], [-55, -60]),
  },
];

const kinds = {
  grass: { label: "Çim", color: "green", pattern: "grass" },
  meadow: { label: "Çayır", color: "green", pattern: "meadow" },
  shrubs: { label: "Çalı", color: "teal", pattern: "shrubs" },
  flowers: { label: "Çiçek", color: "pink", pattern: "flowers" },
  gravel: { label: "Yürüyüş yolu", color: "amber", pattern: "gravel" },
  bricks: { label: "Kaldırım", color: "amber", pattern: "bricks" },
  slabs: { label: "Sert zemin", color: "amber", pattern: "slabs" },
  planks: { label: "Köprü", color: "orange", pattern: "planks" },
  steps: { label: "Merdiven", color: "amber", pattern: "steps" },
  chevrons: { label: "Bisiklet yolu", color: "red", pattern: "chevrons" },
  water: { label: "Su", color: "blue", pattern: "waves" },
  other: { label: "Diğer", color: "gray", pattern: "hatch" },
  playground: { label: "Çocuk oyun alanı", color: "orange", icon: SwingIcon },
  court: { label: "Basketbol sahası", color: "orange", icon: BasketballIcon },
  exercise: { label: "Egzersiz alanı", color: "orange", icon: DumbbellIcon },
  cafe: { label: "Kafe", color: "indigo", icon: CoffeeIcon },
  toilet: { label: "Tuvalet", color: "indigo", icon: ToiletIcon },
  leaves: { label: "Yapraklı ağaç", color: "green", icon: TreeDeciduousIcon },
  needles: { label: "İğne yapraklı ağaç", color: "green", icon: TreePineIcon },
  bench: { label: "Bank", color: "purple", icon: BenchIcon },
  gazebo: { label: "Kamelya", color: "purple", icon: GazeboIcon },
  light: { label: "Projektör direği", color: "purple", icon: FloodlightIcon },
  slide: { label: "Oyun grubu", color: "pink", icon: SlideIcon },
} as const satisfies Record<string, MapKind>;

type Part = readonly [kind: keyof typeof kinds, geometry: MapGeometry];
const point = (...at: Place): MapGeometry => ({ type: "Point", coordinates: on(at) });

const ground: Part[] = [
  ["grass", area([2, 58], [60, 60], [60, 118], [2, 116])],
  ["meadow", area([66, 60], [108, 60], [108, 84], [66, 84])],
  ["shrubs", field(2, 120, 58, 7)],
  ["flowers", field(66, 88, 20, 12)],
  ["gravel", field(60, 60, 6, 67)],
  ["bricks", field(2, 52, 146, 6)],
  ["chevrons", field(2, 127, 146, 4)],
  ["slabs", field(112, 60, 36, 24)],
  ["steps", field(112, 84, 8, 10)],
  ["other", field(90, 88, 18, 12)],
  ["water", pool(88, 114, 18, 9)],
  ["planks", field(86, 104, 4, 21)],
];
const play: Part[] = [
  ["playground", area([10, 68], [32, 66], [36, 82], [22, 90], [9, 84])],
  ["court", field(122, 90, 26, 15)],
  ["exercise", field(122, 109, 26, 14)],
];
const buildings: Part[] = [
  ["cafe", field(118, 64, 13, 11)],
  ["toilet", field(138, 64, 6, 6)],
];
const trees: Part[] = Array.from({ length: 16 }, (_, at) => [
  at % 3 === 0 ? "needles" : "leaves",
  point(6 + (at % 8) * 7, at < 8 ? 113 : 95 + (at % 2) * 5),
]);
const things: Part[] = [
  ["bench", point(57, 72)],
  ["bench", point(57, 82)],
  ["bench", point(69, 78)],
  ["gazebo", point(48, 74)],
  ["light", point(119, 107)],
];
const devices: Part[] = [["slide", point(17, 74)]];

const shapesOf = (id: string, parts: readonly Part[]) =>
  parts.map(([kind, geometry], at): MapShape => ({ id: `${id}${at}`, geometry, ...kinds[kind] }));
const kindsOf = (parts: readonly Part[]): MapKind[] =>
  [...new Set(parts.map(([kind]) => kind))].map((kind) => kinds[kind]);
const layerOf = (id: string, label: string, parts: readonly Part[], look: Partial<MapLayer>): MapLayer => ({
  id,
  label,
  shapes: shapesOf(id, parts),
  kinds: kindsOf(parts),
  ...look,
});

const layers: readonly MapLayer[] = [
  { id: "mahalle", label: "Mahalleler", color: "purple", dashed: true, shapes: neighborhoods },
  layerOf("zemin", "Zeminler", ground, { color: "green", pattern: "grass" }),
  layerOf("oyun", "Oyun ve spor", play, { color: "orange", mark: "area", solid: true }),
  layerOf("yapi", "Yapılar", buildings, { color: "indigo", mark: "area", solid: true }),
  layerOf("agac", "Ağaçlar", trees, { color: "green" }),
  layerOf("donati", "Donatılar", things, { color: "purple", mark: "square" }),
  layerOf("alet", "Aletler", devices, { color: "pink", mark: "diamond" }),
];

/** The plan of a park: each kind of ground has its pattern, each place its pictogram, and the key names them. */
export function SitePlan() {
  const [hidden, setHidden] = useState<readonly string[]>([]);
  return (
    <MapView
      label="Çınaraltı Parkı planı"
      height="34rem"
      maxZoom={22}
      home={[...on([-6, 46]), ...on([156, 137])]}
      layers={layers.map((layer) => ({ ...layer, hidden: hidden.includes(layer.id) }))}
      onLayerHiddenChange={(id, off) =>
        setHidden((before) => (off ? [...before, id] : before.filter((other) => other !== id)))
      }
      details={(shape) => <p className="font-semibold">{shape.label}</p>}
    />
  );
}
