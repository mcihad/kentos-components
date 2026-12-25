import { type ComponentProps, useMemo, useRef, useState } from "react";
import type { CoordinatePoint } from "../lib/coordinate-file";
import {
  type CoordinateContent,
  type CoordinateOrder,
  coordinateFileTypes,
  coordinateLimits,
  readCoordinates,
  shapeOfPoints,
} from "../lib/coordinate-read";
import { formatNumber } from "../lib/format";
import type { MapGeometry } from "../lib/map-shapes";
import { cn } from "../lib/utils";
import { type KitSay, useKitWords } from "../lib/words";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { type DataColumn, DataTable } from "./data-table";
import { FileUpload, type FileUploadItem } from "./file-upload";
import { Segmented } from "./segmented";

/*
 * Takes coordinates out of a file that somebody brings: points of a drawing
 * program or of the controller of a GNSS receiver, a KML, a KMZ, a GeoJSON. It
 * reads in the browser and saves nothing: the application gets the drawing and
 * decides what to do with it.
 *
 *   <CoordinateImport types={["Polygon"]} onValueChange={(value) => setGeometry(value?.geometry ?? null)} />
 *
 * Metres stay metres: `content.system` says which kind of numbers the file
 * has, and the application knows the plane of its own.
 */

/** What a drawing can be made of. */
export type CoordinateShape = "Point" | "LineString" | "Polygon";

/** The drawing that somebody chose from a file. */
export type CoordinateImportValue = {
  fileName: string;
  /** Everything that the file holds. */
  content: CoordinateContent;
  /** What to draw: made from the points, or a drawing of the file. */
  geometry: MapGeometry;
};

const kindOf = (geometry: MapGeometry) => geometry.type.replace("Multi", "") as CoordinateShape;

/** The drawing of the file itself, which only a KML or a GeoJSON has, joined when it has several parts of one kind. */
function ownShape(content: CoordinateContent, type: CoordinateShape): MapGeometry | null {
  const alike = content.shapes
    .map(({ geometry }) => geometry)
    .filter((geometry) => kindOf(geometry) === type);
  if (alike.length < 2) return alike[0] ?? null;
  if (type === "Polygon") {
    return {
      type: "MultiPolygon",
      coordinates: alike.flatMap((part) =>
        part.type === "MultiPolygon" ? part.coordinates : part.type === "Polygon" ? [part.coordinates] : [],
      ),
    };
  }
  return {
    type: "MultiLineString",
    coordinates: alike.flatMap((part) =>
      part.type === "MultiLineString"
        ? part.coordinates
        : part.type === "LineString"
          ? [part.coordinates]
          : [],
    ),
  };
}

/** What a file gives as a drawing of this kind, or null when it holds too little for one. */
export function drawingOf(content: CoordinateContent, type: CoordinateShape): MapGeometry | null {
  return ownShape(content, type) ?? shapeOfPoints(content.points, type);
}

/** A point with a key of its own, because a file may name two points alike. */
type Row = CoordinatePoint & { row: string };

const digits = { minimumFractionDigits: 3, maximumFractionDigits: 3 } as const;

function columnsOf(say: KitSay, { system, points }: CoordinateContent): DataColumn<Row>[] {
  const metres = system === "projected";
  const number = (value: number) =>
    metres
      ? value.toLocaleString("tr-TR", digits)
      : value.toLocaleString("tr-TR", { maximumFractionDigits: 7 });
  const column = (
    id: string,
    header: string,
    value: (point: CoordinatePoint) => string,
  ): DataColumn<Row> => ({
    id,
    header,
    value,
    align: "end",
    className: "tabular",
    mobile: "detail",
  });
  return [
    { id: "name", header: say("Nokta no"), value: ({ name }) => name },
    column("x", metres ? say("Y (sağa)") : say("Boylam"), ({ x }) => number(x)),
    column("y", metres ? say("X (yukarı)") : say("Enlem"), ({ y }) => number(y)),
    ...(points.some(({ z }) => z !== undefined)
      ? [column("z", say("Z (kot)"), ({ z }) => (z === undefined ? "" : z.toLocaleString("tr-TR", digits)))]
      : []),
    ...(points.some(({ code }) => code !== undefined)
      ? [{ id: "code", header: say("Kod"), value: ({ code = "" }: CoordinatePoint) => code }]
      : []),
  ];
}

/** A file field that reads coordinates, shows what it found, and lets somebody say what they draw. */
export function CoordinateImport({
  types = ["Point", "LineString", "Polygon"],
  onValueChange,
  disabled = false,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onChange"> & {
  /** What the drawing may be, the likeliest first. */
  types?: readonly [CoordinateShape, ...CoordinateShape[]];
  /** The drawing after each choice, and null while there is none. */
  onValueChange?: (value: CoordinateImportValue | null) => void;
  disabled?: boolean;
}) {
  const say = useKitWords();
  const [files, setFiles] = useState<FileUploadItem[]>([]);
  const [read, setRead] = useState<{ id: string; content: CoordinateContent } | null>(null);
  const [order, setOrder] = useState<CoordinateOrder>("yx");
  const [chosen, setChosen] = useState<CoordinateShape>(types[0]);

  const [file] = files;
  // The file was taken away or replaced by another one that is still being read.
  const content = read && read.id === file?.id ? read.content : null;
  const geometry = content && drawingOf(content, chosen);
  const rows = useMemo(
    () => (content?.points ?? []).map((point, at): Row => ({ ...point, row: `${at}` })),
    [content],
  );

  const tell = (name: string, next: CoordinateContent, type: CoordinateShape) => {
    const drawing = drawingOf(next, type);
    onValueChange?.(drawing && { fileName: name, content: next, geometry: drawing });
  };
  // Only the newest reading counts: another file, or none, may be there before a large one is read.
  const reading = useRef(0);
  const take = async (item: FileUploadItem, first: CoordinateOrder, keep?: CoordinateShape) => {
    if (!item.file) return;
    reading.current += 1;
    const mine = reading.current;
    const next = await readCoordinates(item.file, { order: first });
    if (mine !== reading.current) return;
    // A file with a drawing of its own opens with it, when the application takes that kind.
    const own = types.find((type) => ownShape(next, type) !== null);
    const type = keep ?? own ?? types.find((candidate) => drawingOf(next, candidate) !== null) ?? types[0];
    setRead({ id: item.id, content: next });
    setChosen(type);
    tell(item.name, next, type);
  };

  const names: Readonly<Record<CoordinateShape, string>> = {
    Point: say("Nokta"),
    LineString: say("Çizgi"),
    Polygon: say("Alan"),
  };
  return (
    <div data-slot="coordinate-import" className={cn("grid min-w-0 grid-cols-1 gap-3", className)} {...props}>
      <FileUpload
        value={files}
        onValueChange={(items) => {
          setFiles(items);
          if (items.length > 0) return;
          reading.current += 1;
          onValueChange?.(null);
        }}
        multiple={false}
        accept={coordinateFileTypes}
        maxSize={coordinateLimits.bytes}
        disabled={disabled}
        hint={say("TXT, NCN, CSV, GSI, SDR, KML, KMZ veya GeoJSON, en çok 20 MB")}
        onUpload={(item) => {
          onValueChange?.(null);
          return take(item, order);
        }}
      />
      {file && content ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span>
              {[
                content.points.length > 0 ? say("{0} nokta", formatNumber(content.points.length)) : null,
                content.shapes.length > 0 ? say("{0} çizim", formatNumber(content.shapes.length)) : null,
                content.system === "projected" ? say("metre") : say("boylam ve enlem"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {types.length > 1 ? (
              <Segmented
                label={say("Ne çizilsin?")}
                value={chosen}
                onValueChange={(type) => {
                  setChosen(type);
                  tell(file.name, content, type);
                }}
                options={types.map((type) => ({ value: type, label: names[type] }))}
                disabled={disabled}
              />
            ) : null}
            {content.order === "unsure" ? (
              <Segmented
                label={say("Hangi sayı önce geliyor?")}
                value={order}
                onValueChange={(next) => {
                  setOrder(next);
                  void take(file, next, chosen);
                }}
                options={[
                  { value: "yx", label: say("Önce Y") },
                  { value: "xy", label: say("Önce X") },
                ]}
                disabled={disabled}
              />
            ) : null}
          </div>
          {geometry ? null : (
            <Alert variant="warning">
              <AlertTitle>{say("Bu noktalardan böyle bir çizim çıkmıyor")}</AlertTitle>
              <AlertDescription>
                {say("Çizgi için en az iki, alan için en az üç nokta gerekir.")}
              </AlertDescription>
            </Alert>
          )}
          {content.unread.length > 0 ? (
            <Alert variant="warning">
              <AlertTitle>{say("{0} satır okunamadı", formatNumber(content.unread.length))}</AlertTitle>
              <AlertDescription>
                {content.unread
                  .slice(0, 3)
                  .map(({ line, text }) => say("Satır {0}: {1}", line, text.slice(0, 60)))
                  .join(" · ")}
              </AlertDescription>
            </Alert>
          ) : null}
          {content.points.length > 0 ? (
            <DataTable
              caption={say("Dosyadaki noktalar")}
              columns={columnsOf(say, content)}
              rows={rows}
              getRowId={({ row }) => row}
              pageSize={10}
              exportable={false}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
