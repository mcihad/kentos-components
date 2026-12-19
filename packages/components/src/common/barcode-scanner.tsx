import {
  CameraIcon,
  FlashlightIcon,
  FlashlightOffIcon,
  ImageUpIcon,
  KeyboardIcon,
  SwitchCameraIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type ComponentProps, type FormEvent, useEffect, useId, useRef, useState } from "react";
import {
  type BarcodeDetectorLike,
  type BarcodeFormat,
  type BarcodeScanFormat,
  type CameraInfo,
  cameraBlocked,
  cleanCode,
  createDetector,
  nextCamera,
  pickBackCamera,
  readCodeFromImage,
  type ScanProblem,
  scanProblem,
  scanProblemText,
  shouldReport,
  torchSupported,
} from "../lib/barcode";
import { useIsMobile } from "../lib/use-mobile";
import { cn } from "../lib/utils";
import { Alert, AlertDescription, AlertTitle } from "../ui/alert";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../ui/sheet";
import { Field } from "./field";
import { Spinner } from "./spinner";

/*
 * Reads QR codes and barcodes with the camera, for field work (asset tags,
 * documents). The decoding is the browser's own `BarcodeDetector` (Chrome on
 * Android and macOS): there is no decoding library, so the kit costs nothing
 * where the API is missing, and there the scanner says so and falls back.
 *
 * Live mode: a video preview with a viewfinder frame, a torch toggle when the
 * camera has one and a camera switch when there are several. The stream stops
 * as soon as the scanner closes or unmounts. Without live video, or when the
 * camera permission is refused, a fallback takes over: a field to type the
 * code, and "Fotoğraftan oku" (the phone's camera app, then the detector on
 * the photo) when the browser has the detector. Phones get a full-screen
 * sheet, desktop a dialog.
 *
 *   <BarcodeScanner open={open} onOpenChange={setOpen} onDetect={(value, format) => find(value)} />
 *
 * `BarcodeFallback` is the fallback view on its own, for a page or a preview.
 */

/** The texts of the scanner (Turkish by default); pass only what you change. */
export type BarcodeScannerLabels = {
  title: string;
  description: string;
  /** Over the viewfinder. */
  hint: string;
  starting: string;
  torchOn: string;
  torchOff: string;
  switchCamera: string;
  /** The field and the button that opens it from the camera view. */
  manual: string;
  manualPlaceholder: string;
  submit: string;
  /** Back to the camera from the typing view. */
  camera: string;
  photo: string;
  reading: string;
  noCode: string;
  photoFailed: string;
};

const defaultLabels: BarcodeScannerLabels = {
  title: "Kod tara",
  description: "Barkodu ya da QR kodu kameraya gösterin. Okunmazsa kodu elle yazabilirsiniz.",
  hint: "Kodu çerçeveye getirin",
  starting: "Kamera açılıyor",
  torchOn: "Feneri aç",
  torchOff: "Feneri kapat",
  switchCamera: "Kamerayı değiştir",
  manual: "Kodu elle yazın",
  manualPlaceholder: "Örn. DMR-0042",
  submit: "Kodu kullan",
  camera: "Kamerayı aç",
  photo: "Fotoğraftan oku",
  reading: "Fotoğraf okunuyor",
  noCode: "Fotoğrafta kod bulunamadı. Kodu daha yakından ve net çekin.",
  photoFailed: "Fotoğraf okunamadı. Yeniden deneyin ya da kodu elle yazın.",
};

const overlayButton =
  "grid size-10 shrink-0 place-items-center rounded-full bg-(--media-control) text-(--media-fg) outline-none transition-colors duration-(--duration-fast) hover:bg-(--media-control-hover) focus-visible:ring-2 focus-visible:ring-(--media-ring) [&_svg]:pointer-events-none [&_svg]:size-5";

/** How reading a photo went: idle, being read, no code in it, or unreadable. */
export type PhotoState = "idle" | "reading" | "none" | "failed";

/**
 * The scanner without the camera: why it is not scanning, a field to type the
 * code and, with `onPhoto`, "Fotoğraftan oku". It is what `BarcodeScanner`
 * shows when live video is not possible; use it on its own for a preview.
 */
export function BarcodeFallback({
  problem,
  onSubmit,
  onPhoto,
  photoState = "idle",
  onCamera,
  labels: labelsProp,
  problemText = scanProblemText,
  autoFocus,
  className,
  ...props
}: Omit<ComponentProps<"div">, "onSubmit"> & {
  /** Why the camera is not used (an alert above the field); `null` when the user chose to type. */
  problem?: ScanProblem | null;
  /** A typed code, trimmed and not empty. */
  onSubmit: (code: string) => void;
  /** Shows "Fotoğraftan oku"; called with the photo taken or chosen. */
  onPhoto?: (photo: File) => void;
  photoState?: PhotoState;
  /** Shows "Kamerayı aç" (the user chose typing while the camera works). */
  onCamera?: () => void;
  labels?: Partial<BarcodeScannerLabels>;
  /** The sentences for a problem: a title and what to do. */
  problemText?: (problem: ScanProblem) => { title: string; hint: string };
  /** Focuses the field on desktop (on phones the keyboard would cover the sheet). */
  autoFocus?: boolean;
}) {
  const labels = { ...defaultLabels, ...labelsProp };
  const fieldId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const code = cleanCode(text);
  const message = problem ? problemText(problem) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!code) return;
    onSubmit(code);
    setText("");
  };

  return (
    <div data-slot="barcode-fallback" className={cn("grid content-start gap-4", className)} {...props}>
      {message ? (
        <Alert variant="warning">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>{message.title}</AlertTitle>
          <AlertDescription>
            <p>{message.hint}</p>
          </AlertDescription>
        </Alert>
      ) : null}
      <form onSubmit={submit} className="grid gap-3" noValidate>
        <Field label={labels.manual} htmlFor={fieldId}>
          <Input
            id={fieldId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={labels.manualPlaceholder}
            autoFocus={autoFocus}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
          />
        </Field>
        <Button type="submit" disabled={!code}>
          {labels.submit}
        </Button>
      </form>
      {onPhoto || onCamera ? (
        <div className="grid gap-2">
          {onPhoto ? (
            <>
              {/* The camera app on phones, the file chooser elsewhere; the detector reads what comes back. */}
              <input
                ref={picker}
                type="file"
                accept="image/*"
                capture="environment"
                tabIndex={-1}
                aria-hidden
                className="sr-only"
                onChange={(e) => {
                  const photo = e.target.files?.[0];
                  e.target.value = "";
                  if (photo) onPhoto(photo);
                }}
              />
              <Button
                type="button"
                variant="outline"
                loading={photoState === "reading"}
                loadingText={labels.reading}
                onClick={() => picker.current?.click()}
              >
                <ImageUpIcon />
                {labels.photo}
              </Button>
              {photoState === "none" || photoState === "failed" ? (
                <p role="alert" className="text-destructive text-xs leading-relaxed">
                  {photoState === "none" ? labels.noCode : labels.photoFailed}
                </p>
              ) : null}
            </>
          ) : null}
          {onCamera ? (
            <Button type="button" variant="outline" onClick={onCamera}>
              <CameraIcon />
              {labels.camera}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** The camera view: the stream, the viewfinder, torch and camera switch; it hands every code it reads to `onCode`. */
function LiveCamera({
  open,
  reader,
  sheet,
  labels,
  onCode,
  onProblem,
  onType,
}: {
  open: boolean;
  reader: BarcodeDetectorLike;
  sheet: boolean;
  labels: BarcodeScannerLabels;
  onCode: (value: string, format: BarcodeFormat) => void;
  onProblem: (problem: ScanProblem) => void;
  onType: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const last = useRef<{ value: string; time: number } | null>(null);
  const [status, setStatus] = useState<"starting" | "live">("starting");
  const [cameras, setCameras] = useState<CameraInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>();
  const [torch, setTorch] = useState({ supported: false, on: false });
  const handlers = useRef({ onCode, onProblem });
  handlers.current = { onCode, onProblem };

  // Starts the stream and reads frames; everything it opened is closed again when
  // the scanner closes, a camera is switched or the component goes away.
  useEffect(() => {
    if (!open) return;
    const el = video.current;
    if (!el) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer = 0;
    setStatus("starting");
    setTorch({ supported: false, on: false });

    (async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } }),
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (stopped) {
          for (const t of media.getTracks()) t.stop();
          return;
        }
        stream = media;
        el.srcObject = media;
        await el.play();
        if (stopped) return;
        const [videoTrack] = media.getVideoTracks();
        // getUserMedia resolves only with the video it was asked for; it rejects like this otherwise.
        if (!videoTrack) throw new DOMException("No video track", "NotFoundError");
        track.current = videoTrack;
        const list = (await navigator.mediaDevices.enumerateDevices())
          .filter((device) => device.kind === "videoinput")
          .map((device) => ({ deviceId: device.deviceId, label: device.label }));
        if (stopped) return;
        setCameras(list);
        // Several cameras and none chosen yet: the labels say which is the rear one.
        if (!deviceId) {
          const back = pickBackCamera(list);
          const active = videoTrack.getSettings().deviceId;
          if (back && active && back !== active) {
            setDeviceId(back);
            return;
          }
        }
        setTorch({ supported: torchSupported(videoTrack.getCapabilities?.()), on: false });
        setStatus("live");

        const scan = async () => {
          if (stopped) return;
          try {
            if (el.readyState >= 2) {
              const [found] = await reader.detect(el);
              const now = Date.now();
              if (found && !stopped && shouldReport(last.current, found.rawValue, now)) {
                last.current = { value: found.rawValue, time: now };
                navigator.vibrate?.(60);
                handlers.current.onCode(found.rawValue, found.format);
              }
            }
          } catch {
            // A frame that cannot be read is skipped.
          }
          if (!stopped) timer = window.setTimeout(scan, 150);
        };
        scan();
      } catch (error) {
        if (!stopped) handlers.current.onProblem(scanProblem(error));
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      for (const t of stream?.getTracks() ?? []) t.stop();
      el.srcObject = null;
      track.current = null;
    };
  }, [open, reader, deviceId]);

  const toggleTorch = async () => {
    const t = track.current;
    if (!t) return;
    const on = !torch.on;
    try {
      await t.applyConstraints({ advanced: [{ torch: on } as unknown as MediaTrackConstraintSet] });
      setTorch((state) => ({ ...state, on }));
    } catch {
      setTorch({ supported: false, on: false });
    }
  };

  return (
    <div data-slot="barcode-live" className="flex min-h-0 flex-1 flex-col gap-3">
      <div
        className={cn(
          "relative isolate min-h-72 flex-1 overflow-hidden rounded-lg bg-(--media-backdrop) text-(--media-fg)",
          !sheet && "aspect-video min-h-0 flex-none",
        )}
      >
        <video
          ref={video}
          playsInline
          muted
          aria-label={labels.hint}
          data-slot="barcode-video"
          className="absolute inset-0 size-full object-cover"
        />
        {/* The frame to aim at: the scrim around it dims the rest of the picture. */}
        <div
          aria-hidden
          data-slot="barcode-viewfinder"
          className="pointer-events-none absolute inset-x-[14%] top-1/2 aspect-square max-h-[70%] -translate-y-1/2 rounded-xl border-2 border-(--media-fg) shadow-[0_0_0_100vmax_var(--media-scrim)] md:inset-x-[30%] md:aspect-auto md:h-[64%]"
        />
        <p
          role="status"
          className="absolute inset-x-0 bottom-0 bg-(--media-scrim) px-4 py-2 text-center font-medium text-sm"
        >
          {status === "starting" ? labels.starting : labels.hint}
        </p>
        {status === "starting" ? (
          <Spinner
            label={labels.starting}
            className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-1/2 size-8 text-(--media-fg-muted)"
          />
        ) : null}
        <div className="absolute top-2 right-2 flex gap-2">
          {torch.supported ? (
            <button
              type="button"
              aria-pressed={torch.on}
              aria-label={torch.on ? labels.torchOff : labels.torchOn}
              onClick={toggleTorch}
              data-slot="barcode-torch"
              className={overlayButton}
            >
              {torch.on ? <FlashlightOffIcon /> : <FlashlightIcon />}
            </button>
          ) : null}
          {cameras.length > 1 ? (
            <button
              type="button"
              aria-label={labels.switchCamera}
              onClick={() => setDeviceId(nextCamera(cameras, track.current?.getSettings().deviceId))}
              data-slot="barcode-switch"
              className={overlayButton}
            >
              <SwitchCameraIcon />
            </button>
          ) : null}
        </div>
      </div>
      <Button type="button" variant="outline" onClick={onType}>
        <KeyboardIcon />
        {labels.manual}
      </Button>
    </div>
  );
}

/** What fills the scanner: the camera when it works, otherwise the typing view. */
function ScannerBody({
  open,
  sheet,
  formats,
  continuous,
  labels,
  onDetect,
  onClose,
}: {
  open: boolean;
  sheet: boolean;
  formats?: readonly BarcodeFormat[];
  continuous: boolean;
  labels: BarcodeScannerLabels;
  onDetect: (value: string, format: BarcodeScanFormat) => void;
  onClose: () => void;
}) {
  // undefined: still finding out; null: this browser has no (usable) detector.
  const [reader, setReader] = useState<BarcodeDetectorLike | null | undefined>(undefined);
  const [problem, setProblem] = useState<ScanProblem | null>(null);
  const [typing, setTyping] = useState(false);
  const [photo, setPhoto] = useState<PhotoState>("idle");
  const formatsKey = formats?.join(",");

  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the list.
  useEffect(() => {
    let alive = true;
    createDetector(formats).then((detector) => alive && setReader(detector));
    return () => {
      alive = false;
    };
  }, [formatsKey]);

  const report = (value: string, format: BarcodeScanFormat) => {
    onDetect(value, format);
    if (!continuous) onClose();
  };

  const readPhoto = async (file: File) => {
    if (!reader) return;
    setPhoto("reading");
    try {
      const found = await readCodeFromImage(file, reader);
      if (!found) {
        setPhoto("none");
        return;
      }
      setPhoto("idle");
      report(found.rawValue, found.format);
    } catch {
      setPhoto("failed");
    }
  };

  const blocked = cameraBlocked({
    secure: typeof window !== "undefined" && window.isSecureContext,
    mediaDevices: typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia,
  });

  if (reader === undefined) {
    return (
      <div className="grid min-h-40 flex-1 place-items-center">
        <Spinner label={labels.starting} className="size-6 text-muted-foreground" />
      </div>
    );
  }
  if (reader === null) {
    return (
      <BarcodeFallback
        problem="no-reader"
        labels={labels}
        autoFocus={!sheet}
        onSubmit={(code) => report(code, "manual")}
      />
    );
  }
  const unavailable = blocked ?? problem;
  if (unavailable) {
    return (
      <BarcodeFallback
        problem={unavailable}
        labels={labels}
        autoFocus={!sheet}
        photoState={photo}
        onPhoto={readPhoto}
        onSubmit={(code) => report(code, "manual")}
      />
    );
  }
  if (typing) {
    return (
      <BarcodeFallback
        problem={null}
        labels={labels}
        autoFocus={!sheet}
        photoState={photo}
        onPhoto={readPhoto}
        onCamera={() => setTyping(false)}
        onSubmit={(code) => report(code, "manual")}
      />
    );
  }
  return (
    <LiveCamera
      open={open}
      reader={reader}
      sheet={sheet}
      labels={labels}
      onCode={report}
      onProblem={setProblem}
      onType={() => setTyping(true)}
    />
  );
}

/**
 * A scanner for QR codes and barcodes: live camera with a viewfinder, torch
 * and camera switch; a typed code or a photo when the camera or the browser's
 * `BarcodeDetector` is missing. A full-screen sheet on phones, a dialog on
 * desktop. Closes after the first code unless `continuous`.
 */
export function BarcodeScanner({
  open,
  onOpenChange,
  onDetect,
  formats,
  continuous = false,
  mobile,
  labels: labelsProp,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A code was read (or typed: `"manual"`). */
  onDetect: (value: string, format: BarcodeScanFormat) => void;
  /** The formats to read; every format the device supports by default. */
  formats?: readonly BarcodeFormat[];
  /** Keeps scanning (and the scanner open) after a code, for lists of items; the same code is not reported twice in a row within two seconds. */
  continuous?: boolean;
  /** Forces the phone (true) or desktop (false) presentation. */
  mobile?: boolean;
  labels?: Partial<BarcodeScannerLabels>;
  className?: string;
}) {
  const sheet = useIsMobile(mobile);
  const labels = { ...defaultLabels, ...labelsProp };
  const body = (
    <ScannerBody
      open={open}
      sheet={sheet}
      formats={formats}
      continuous={continuous}
      labels={labels}
      onDetect={onDetect}
      onClose={() => onOpenChange(false)}
    />
  );

  if (sheet) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          data-slot="barcode-scanner"
          className={cn("h-dvh max-h-none gap-0 overflow-hidden rounded-none border-t-0 p-0", className)}
        >
          <SheetHeader className="shrink-0 pr-14">
            <SheetTitle>{labels.title}</SheetTitle>
            <SheetDescription>{labels.description}</SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-(--panel-p) pb-[max(1rem,env(safe-area-inset-bottom))]">
            {body}
          </div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="barcode-scanner" className={cn("sm:max-w-md", className)}>
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
