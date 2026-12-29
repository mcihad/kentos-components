import type { LucideIcon } from "lucide-react";
import { MapIcon, SatelliteIcon } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
import { useKitWords } from "../lib/words";

/*
 * The grounds that the maps of an application offer, and the one that its reader took: a street map, pictures from
 * above, or none. An application names its grounds once, around everything, and every `MapView` in it has them behind
 * the button with the layers:
 *
 *   <MapBases value={[openStreetMap, googleSatellite]}>…</MapBases>
 *
 * The browser remembers the choice, which holds for all maps.
 */

/** The ground under the shapes: a tile server and whom to credit for it. */
export type MapBase = {
  /** Address of a tile, with `{z}`, `{x}` and `{y}`. */
  url: string;
  /** Always shown on the map. */
  attribution: ReactNode;
  /** The closest zoom the server has tiles for (default 19). */
  maxZoom?: number;
  /** Pictures from above. They are of every colour, so thin lines get a white rim on them. */
  picture?: boolean;
  /** Its name among the grounds (default "Harita"). */
  label?: string;
  icon?: LucideIcon;
};

function OpenStreetMapCredit() {
  const say = useKitWords();
  return (
    // The tile server wants to know who asks: no `noreferrer`.
    <a
      href="https://www.openstreetmap.org/copyright"
      target="_blank"
      rel="noopener"
      className="inline-block rounded-sm py-1 underline underline-offset-2 outline-none focus-visible:shadow-(--focus-shadow-inset)"
    >
      {say("© OpenStreetMap katkıda bulunanlar")}
    </a>
  );
}

function GoogleCredit() {
  const say = useKitWords();
  return <span className="inline-block py-1">{say("Görüntüler © Google")}</span>;
}

/**
 * The street map of OpenStreetMap, the default ground. Its public tile server is for modest use
 * (operations.osmfoundation.org/policies/tiles); a busy application brings a `MapBase` of its own.
 */
export const openStreetMap: MapBase = {
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: <OpenStreetMapCredit />,
  maxZoom: 19,
  label: "Sokak haritası",
  icon: MapIcon,
};

/**
 * The pictures from above of Google, without a key. Google does not document this address and promises nothing for it, so
 * it may stop one day, and its terms do not allow anybody to draw off its pictures: an application decides whether it offers them.
 */
export const googleSatellite: MapBase = {
  url: "https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}",
  attribution: <GoogleCredit />,
  maxZoom: 21,
  picture: true,
  label: "Uydu görüntüsü",
  icon: SatelliteIcon,
};

const Bases = createContext<readonly MapBase[]>([openStreetMap]);

/** Names the grounds of every map inside it, the usual one first. Without it a map has the street map alone. */
export const MapBases = Bases.Provider;

/** What stands in the memory of the browser for a map without a ground. No address is this word. */
export const noMapBase = "none";

const storageKey = "kentos-map-base";
const readers = new Set<() => void>();
// What the browser could not keep: it holds until the page is left.
let unsaved: string | null = null;

function readChoice(): string | null {
  if (unsaved !== null) return unsaved;
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function subscribe(reader: () => void) {
  // Another window of the application chose.
  const changed = ({ key }: StorageEvent) => {
    if (key !== storageKey && key !== null) return;
    unsaved = null;
    reader();
  };
  readers.add(reader);
  window.addEventListener("storage", changed);
  return () => {
    readers.delete(reader);
    window.removeEventListener("storage", changed);
  };
}

function choose(value: string) {
  try {
    localStorage.setItem(storageKey, value);
    unsaved = null;
  } catch {
    unsaved = value;
  }
  for (const reader of readers) reader();
}

/**
 * The grounds of a map, the one that it shows, or null for none, and the way to take another by its `url`, or none with
 * `noMapBase`. `own` is a ground that only this map has, in place of those of the application: taking it away there says
 * nothing about the other maps.
 */
export function useMapBase(own?: MapBase): {
  bases: readonly MapBase[];
  base: MapBase | null;
  setBase: (value: string) => void;
} {
  const offered = useContext(Bases);
  const chosen = useSyncExternalStore(subscribe, readChoice, () => null);
  const [isBare, setIsBare] = useState(false);
  const setOwn = useCallback((value: string) => setIsBare(value === noMapBase), []);
  if (own) return { bases: [own], base: isBare ? null : own, setBase: setOwn };
  // A choice that is no longer offered gives way to the first ground.
  const base =
    chosen === noMapBase ? null : (offered.find(({ url }) => url === chosen) ?? offered[0] ?? null);
  return { bases: offered, base, setBase: choose };
}
