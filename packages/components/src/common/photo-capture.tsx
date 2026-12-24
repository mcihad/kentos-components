import { CameraIcon, ImagesIcon, MapPinIcon, MapPinOffIcon, XIcon } from "lucide-react";
import { type ChangeEvent, type ComponentProps, useRef, useState } from "react";
import { formatDay } from "../lib/date";
import { formatTime } from "../lib/format";
import {
  type CapturedPhoto,
  type GeoPoint,
  getLocation,
  type LocationProblem,
  stampLines,
  stampPhoto,
} from "../lib/photo";
import { cn } from "../lib/utils";
import { Button } from "../ui/button";
import { ImageViewer } from "./image-viewer";
import { Spinner } from "./spinner";

/*
 * Photos for a field record (zabıta tutanağı, denetim): the phone's camera
 * opens straight away, the time and the location are written onto each
 * picture, and the picture is scaled down before it is uploaded. The
 * photos are the application's state (`value`); upload `photo.file`.
 *
 *   <PhotoCapture value={photos} onValueChange={setPhotos} note="Tutanak 2026/118" max={6} />
 */

/** The texts of `PhotoCapture`. */
export type PhotoCaptureLabels = {
  take: string;
  gallery: string;
  processing: string;
  remove: (index: number) => string;
  open: (index: number) => string;
  limit: (max: number) => string;
  located: (accuracy: string) => string;
  locating: string;
  noLocation: Record<LocationProblem, string>;
  failed: string;
};

const defaultLabels: PhotoCaptureLabels = {
  take: "Fotoğraf çek",
  gallery: "Galeriden seç",
  processing: "Fotoğraf hazırlanıyor",
  remove: (i) => `${i}. fotoğrafı kaldır`,
  open: (i) => `${i}. fotoğrafı büyüt`,
  limit: (max) => `En çok ${max} fotoğraf eklenebilir.`,
  located: (accuracy) => `Konum fotoğraflara yazılıyor${accuracy}.`,
  locating: "Konum alınıyor…",
  noLocation: {
    unsupported: "Bu cihaz konum vermiyor; fotoğraflara yalnızca saat yazıldı.",
    denied: "Konum izni verilmedi; fotoğraflara yalnızca saat yazıldı.",
    unavailable: "Konum bulunamadı; fotoğraflara yalnızca saat yazıldı.",
    timeout: "Konum zamanında alınamadı; fotoğraflara yalnızca saat yazıldı.",
  },
  failed: "Fotoğraf hazırlanamadı. Yeniden deneyin.",
};

let counter = 0;

/**
 * Takes photos with the camera (or picks them from the gallery), stamps the
 * time, the location (`location`) and a `note` on them, scales them to
 * `maxSize`, and shows them as tiles that open full screen. A photo's
 * object URL is revoked when it is removed here.
 */
export function PhotoCapture({
  value,
  onValueChange,
  max = 10,
  location = true,
  stamp = true,
  note,
  maxSize = 2048,
  gallery = true,
  compact = false,
  disabled = false,
  now = () => new Date(),
  labels,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "defaultValue"> & {
  value: readonly CapturedPhoto[];
  onValueChange: (value: CapturedPhoto[]) => void;
  /** Most photos. */
  max?: number;
  /** Asks for the location and writes it on the photos. */
  location?: boolean;
  /** Writes the time, location and note on the picture itself. */
  stamp?: boolean;
  /** A line under the time and place: the record it belongs to. */
  note?: string;
  /** Longest side of the saved picture, in pixels. */
  maxSize?: number;
  /** Also offers "Galeriden seç" (an existing picture; its stamp still says now). */
  gallery?: boolean;
  /** Small outline buttons, for use inside a row of a longer form. */
  compact?: boolean;
  disabled?: boolean;
  /** The clock, for tests. */
  now?: () => Date;
  /** Texts to change; the Turkish defaults for the rest. */
  labels?: Partial<PhotoCaptureLabels>;
}) {
  const texts = { ...defaultLabels, ...labels };
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState<{ point?: GeoPoint; problem?: LocationProblem; asking?: boolean }>({});
  const [viewing, setViewing] = useState<number | null>(null);
  const full = value.length >= max;
  // A ref, so photos finished one after another all land in the list.
  const latest = useRef(value);
  latest.current = value;

  const add = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.currentTarget.files ?? [])].slice(0, Math.max(0, max - value.length));
    e.currentTarget.value = "";
    if (!files.length) return;
    setFailed(false);
    setBusy((n) => n + files.length);
    let point: GeoPoint | undefined;
    let problem: LocationProblem | undefined;
    if (location) {
      setPlace((p) => ({ ...p, asking: true }));
      try {
        point = await getLocation();
      } catch (reason) {
        problem = reason as LocationProblem;
      }
      setPlace({ point, problem });
    }
    for (const original of files) {
      const takenAt = now();
      try {
        const file = stamp
          ? await stampPhoto(original, stampLines({ takenAt, location: point, note }), { maxSize })
          : original;
        const photo: CapturedPhoto = {
          id: `photo-${Date.now()}-${++counter}`,
          file,
          url: URL.createObjectURL(file),
          takenAt,
          ...(point ? { location: point } : {}),
          ...(problem ? { locationProblem: problem } : {}),
        };
        const next = [...latest.current, photo];
        latest.current = next;
        onValueChange(next);
      } catch {
        setFailed(true);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };

  const remove = (photo: CapturedPhoto) => {
    URL.revokeObjectURL(photo.url);
    onValueChange(value.filter((p) => p.id !== photo.id));
  };

  const accuracy = place.point?.accuracy ? ` (±${Math.round(place.point.accuracy)} m)` : "";
  const status = place.asking
    ? { icon: MapPinIcon, text: texts.locating, tone: "text-muted-foreground" }
    : place.problem
      ? { icon: MapPinOffIcon, text: texts.noLocation[place.problem], tone: "text-(--status-warning-fg)" }
      : place.point
        ? { icon: MapPinIcon, text: texts.located(accuracy), tone: "text-muted-foreground" }
        : null;

  return (
    <div data-slot="photo-capture" className={cn("grid gap-3", className)} {...props}>
      <div className={compact ? "flex flex-wrap gap-2" : "grid grid-cols-1 gap-2 sm:flex sm:flex-wrap"}>
        <Button
          type="button"
          variant={compact ? "outline" : "default"}
          size={compact ? "sm" : "default"}
          disabled={disabled || full}
          onClick={() => camera.current?.click()}
        >
          <CameraIcon />
          {texts.take}
        </Button>
        {gallery ? (
          <Button
            type="button"
            variant={compact ? "ghost" : "outline"}
            size={compact ? "sm" : "default"}
            disabled={disabled || full}
            onClick={() => picker.current?.click()}
          >
            <ImagesIcon />
            {texts.gallery}
          </Button>
        ) : null}
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          tabIndex={-1}
          onChange={add}
        />
        <input ref={picker} type="file" accept="image/*" multiple hidden tabIndex={-1} onChange={add} />
      </div>

      {value.length > 0 || busy > 0 ? (
        // Three to a row on a phone, five at most, by the width of the form, which may stand in a drawer.
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(max(5rem,calc(100%/6+1px)),1fr))] gap-2">
          {value.map((photo, i) => (
            <li
              key={photo.id}
              // The picture fills its frame, so the frame shows that it has the focus.
              className="relative aspect-square overflow-hidden rounded-md border bg-(--surface-muted) has-[>[data-slot=photo-open]:focus-visible]:shadow-(--focus-shadow)"
            >
              <button
                type="button"
                data-slot="photo-open"
                aria-label={texts.open(i + 1)}
                onClick={() => setViewing(i)}
                className="block size-full outline-none"
              >
                <img src={photo.url} alt="" className="size-full object-cover" />
              </button>
              <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1 bg-(--media-backdrop) px-1.5 py-1 text-(--media-fg) text-2xs tabular">
                {photo.location ? <MapPinIcon aria-hidden className="size-3 shrink-0" /> : null}
                <span className="truncate">{formatTime(photo.takenAt)}</span>
              </span>
              <button
                type="button"
                aria-label={texts.remove(i + 1)}
                disabled={disabled}
                onClick={() => remove(photo)}
                className="absolute end-1 top-1 grid size-8 place-items-center rounded-full bg-(--media-backdrop) text-(--media-fg) outline-none after:absolute after:-inset-1 after:content-[''] focus-visible:shadow-(--focus-shadow) md:size-6 md:pointer-coarse:size-8 [&>svg]:size-3.5"
              >
                <XIcon />
              </button>
            </li>
          ))}
          {Array.from({ length: busy }, (_, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: placeholders have no identity
              key={i}
              className="grid aspect-square place-items-center rounded-md border border-dashed bg-(--surface-muted)"
            >
              <Spinner label={texts.processing} />
            </li>
          ))}
        </ul>
      ) : null}

      <div aria-live="polite" className="grid gap-1 text-xs empty:absolute">
        {status ? (
          <p className={cn("flex items-start gap-1.5", status.tone)}>
            <status.icon aria-hidden className="mt-px size-3.5 shrink-0" />
            {status.text}
          </p>
        ) : null}
        {full ? <p className="text-muted-foreground">{texts.limit(max)}</p> : null}
        {failed ? <p className="text-destructive">{texts.failed}</p> : null}
      </div>

      <ImageViewer
        images={value.map((photo, i) => ({
          src: photo.url,
          alt: texts.open(i + 1),
          caption: stampLines({ takenAt: photo.takenAt, location: photo.location, note }).join(" · "),
        }))}
        index={viewing ?? 0}
        onIndexChange={setViewing}
        open={viewing !== null}
        onOpenChange={(open) => setViewing(open ? (viewing ?? 0) : null)}
      />
    </div>
  );
}

/** The time a photo was taken, as its tile and viewer write it ("10 Ara 2026 14:32"). */
export function photoTime(photo: Pick<CapturedPhoto, "takenAt">): string {
  return `${formatDay(photo.takenAt)} ${formatTime(photo.takenAt)}`;
}
