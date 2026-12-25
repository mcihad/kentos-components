import { DownloadIcon } from "lucide-react";
import { type ComponentProps, useRef, useState } from "react";
import { toast } from "sonner";
import {
  type CoordinateFormat,
  type CoordinateSystem,
  coordinateFile,
  coordinateFileName,
  coordinateFormats,
} from "../lib/coordinate-file";
import type { MapGeometry } from "../lib/map-shapes";
import { saveFile } from "../lib/save-file";
import { useIsMobile } from "../lib/use-mobile";
import { useKitWords } from "../lib/words";
import { Button } from "../ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { ActionSheet, ActionSheetContent, ActionSheetTrigger } from "./action-sheet";

/*
 * "Koordinatları indir": saves the corners of a drawing as a file of points,
 * for a drawing program, the controller of a GNSS receiver or a globe, and the
 * drawing itself as GeoJSON. The file is made in the browser.
 *
 *   <CoordinateMenu
 *     name="Parsel 101/7"
 *     projection="TUREF / TM36"
 *     load={(system) => readGeometry(id, system)}
 *   />
 *
 * `load` runs when a file is chosen, so a page asks for nothing until then.
 */

/** Which files the panel offers, in its order. */
const groups = [
  { group: "points", formats: ["txt", "ncn"] },
  { group: "device", formats: ["csv-yx", "csv-xy", "gsi", "sdr"] },
  { group: "map", formats: ["kml", "kmz", "geojson", "geojson-points"] },
] as const satisfies readonly { group: string; formats: readonly CoordinateFormat[] }[];

/** A button whose panel saves the coordinates of a drawing as a file, in the format that the next program reads. */
export function CoordinateMenu({
  name,
  load,
  projection,
  label: ownLabel,
  iconOnly = false,
  mobile,
  variant = "outline",
  size,
  disabled,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "asChild" | "onClick" | "name"> & {
  /** What the drawing is, "Parsel 101/7": the name of the file, and of the drawing in it. */
  name: string;
  /**
   * Brings the drawing in the system that the chosen format takes, or null when there is none. The message of a plain
   * `Error` shows as it is, so make it Turkish.
   */
  load: (system: CoordinateSystem) => Promise<MapGeometry | null>;
  /** The plane of the metres, "TUREF / TM36", which the menu says beside the formats that take them. */
  projection: string;
  label?: string;
  /** Draws only the icon, such as in the header of a window. */
  iconOnly?: boolean;
  /** Forces the bottom sheet (true) or the dropdown (false). */
  mobile?: boolean;
}) {
  const say = useKitWords();
  const label = ownLabel ?? say("Koordinatları indir");
  const isMobile = useIsMobile(mobile);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const running = useRef(false);

  const save = async (format: CoordinateFormat) => {
    // A second choice before the first file is there would save it twice.
    if (running.current) return;
    running.current = true;
    setPending(true);
    try {
      const geometry = await load(coordinateFormats[format].system);
      if (!geometry) throw new Error(say("Bu kaydın çizimi yok."));
      saveFile(coordinateFileName(name, format), await coordinateFile(format, { title: name, geometry }));
    } catch (error) {
      const why = error instanceof Error && error.name === "Error" ? error.message : undefined;
      toast.error(say("Koordinatlar indirilemedi"), { description: why });
    } finally {
      running.current = false;
      setPending(false);
    }
  };

  const titles = {
    points: { title: say("Noktalar"), system: projection },
    device: { title: say("Arazi cihazı (CORS)"), system: projection },
    map: { title: say("Harita programı"), system: "WGS 84" },
  };
  const texts: Readonly<Record<CoordinateFormat, { name: string; text: string; order?: string }>> = {
    txt: { name: "TXT", text: say("No, Y ve X, başlıklı") },
    ncn: { name: "NCN", text: say("No, Y, X ve Z") },
    "csv-yx": { name: "CSV", text: say("No, Y, X, Z, kod"), order: "Y, X" },
    "csv-xy": { name: "CSV", text: say("No, X, Y, Z, kod"), order: "X, Y" },
    gsi: { name: "GSI", text: say("16 haneli") },
    sdr: { name: "SDR", text: "SDR33" },
    kml: { name: "KML", text: say("Çizim, nokta") },
    kmz: { name: "KMZ", text: say("Sıkıştırılmış") },
    geojson: { name: "GeoJSON", text: say("Çizim") },
    "geojson-points": { name: "GeoJSON", text: say("Her köşe bir nokta"), order: say("nokta") },
  };
  const panel = (
    <div data-slot="coordinate-panel" className="grid grid-cols-1 divide-y">
      {groups.map(({ group, formats }) => (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset is for fields.
        <div
          key={group}
          role="group"
          aria-label={titles[group].title}
          className="grid gap-1 py-3 first:pt-0 last:pb-0"
        >
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-muted-foreground">{titles[group].title}</span>
            <span className="text-muted-foreground">{titles[group].system}</span>
          </div>
          <div className="-mx-2 flex flex-wrap">
            {formats.map((format) => (
              <button
                key={format}
                type="button"
                title={texts[format].text}
                onClick={() => {
                  setOpen(false);
                  void save(format);
                }}
                className="min-h-10 rounded-md px-2 font-medium text-primary text-sm outline-none hover:bg-(--surface-hover) focus-visible:shadow-(--focus-shadow) md:min-h-8"
              >
                {texts[format].name}
                {texts[format].order ? (
                  <span className="ml-1 font-normal text-muted-foreground">{texts[format].order}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  const trigger = (
    <Button
      data-slot="coordinate-menu"
      type="button"
      variant={variant}
      size={size ?? (iconOnly ? "icon" : undefined)}
      disabled={disabled}
      loading={pending}
      {...(iconOnly ? { "aria-label": label, title: label } : {})}
      {...props}
    >
      <DownloadIcon aria-hidden />
      {iconOnly ? null : label}
    </Button>
  );

  if (isMobile) {
    return (
      <ActionSheet open={open} onOpenChange={setOpen}>
        <ActionSheetTrigger asChild>{trigger}</ActionSheetTrigger>
        <ActionSheetContent title={label} description={name}>
          <div className="px-4 pb-2">{panel}</div>
        </ActionSheetContent>
      </ActionSheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className="w-88 p-4">
        {panel}
      </PopoverContent>
    </Popover>
  );
}
