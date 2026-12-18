/*
 * Helpers for `common/barcode-scanner`: which codes to read, which camera to
 * open, what to say when the camera or the reader is missing. Decoding is the
 * browser's own `BarcodeDetector` (Shape Detection API: Chrome on Android and
 * macOS, ChromeOS); the kit adds no decoding library. The choices are plain
 * functions, tested without a browser.
 */

/** The formats `BarcodeDetector` names, in the spelling the API uses. */
export const barcodeFormats = [
  "qr_code",
  "code_128",
  "code_39",
  "code_93",
  "ean_13",
  "ean_8",
  "upc_a",
  "upc_e",
  "itf",
  "codabar",
  "data_matrix",
  "pdf417",
  "aztec",
] as const;

export type BarcodeFormat = (typeof barcodeFormats)[number];

/** What `onDetect` reports as the format: a detector's format, or "manual" for a typed code. */
export type BarcodeScanFormat = BarcodeFormat | "manual";

const formatLabels: Record<BarcodeScanFormat, string> = {
  qr_code: "QR kod",
  code_128: "Code 128",
  code_39: "Code 39",
  code_93: "Code 93",
  ean_13: "EAN-13",
  ean_8: "EAN-8",
  upc_a: "UPC-A",
  upc_e: "UPC-E",
  itf: "ITF",
  codabar: "Codabar",
  data_matrix: "Data Matrix",
  pdf417: "PDF417",
  aztec: "Aztec",
  manual: "Elle yazıldı",
};

/** The name of a format for people: "QR kod", "Code 128", "Elle yazıldı". */
export function barcodeFormatLabel(format: BarcodeScanFormat): string {
  return formatLabels[format];
}

/**
 * The formats to give the detector: the wanted ones (all when none are
 * named) that this device can read, in the wanted order. `supported` is what
 * `BarcodeDetector.getSupportedFormats()` returned.
 */
export function usableFormats(
  wanted: readonly BarcodeFormat[] | undefined,
  supported: readonly string[],
): BarcodeFormat[] {
  const can = new Set(supported);
  return (wanted ?? barcodeFormats).filter((format) => can.has(format));
}

/** A camera as `enumerateDevices()` lists it. */
export type CameraInfo = { deviceId: string; label: string };

const backWords = /\b(back|rear|environment|world)\b|arka|geri/i;
const frontWords = /\b(front|user|face|selfie)\b|ön\b|on kamera/i;
const wideWords = /ultra|wide|geniş|telephoto|tele\b|desk view/i;

/**
 * The id of the camera to scan with, chosen from the labels: a rear camera
 * ("Back Camera", "camera2 0, facing back", "Arka kamera"), preferring a main
 * lens over an ultra-wide or tele one. `undefined` when no label says (labels
 * are empty before the camera permission): ask for `facingMode: environment`.
 */
export function pickBackCamera(cameras: readonly CameraInfo[]): string | undefined {
  const back = cameras.filter((c) => backWords.test(c.label) && !frontWords.test(c.label));
  const main = back.find((c) => !wideWords.test(c.label));
  return (main ?? back[0])?.deviceId;
}

/** The camera after `currentId` in the list (the first after the last); `undefined` with fewer than two. */
export function nextCamera(cameras: readonly CameraInfo[], currentId?: string): string | undefined {
  if (cameras.length < 2) return undefined;
  const at = cameras.findIndex((c) => c.deviceId === currentId);
  return cameras[(at + 1) % cameras.length]?.deviceId;
}

/** Why the camera or the reader could not be used. */
export type ScanProblem =
  | "denied"
  | "no-camera"
  | "busy"
  | "insecure"
  | "unsupported"
  | "no-reader"
  | "unknown";

/** Sorts what `getUserMedia` threw (a `DOMException`, by its name) into a `ScanProblem`. */
export function scanProblem(error: unknown): ScanProblem {
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "no-camera";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "busy";
    case "SecurityError":
      return "insecure";
    case "TypeError":
      return "unsupported";
    default:
      return "unknown";
  }
}

/** What stops live scanning before the camera is even asked: no secure page or no camera API; `null` when it can be tried. */
export function cameraBlocked(env: { secure: boolean; mediaDevices: boolean }): ScanProblem | null {
  if (!env.mediaDevices) return env.secure ? "unsupported" : "insecure";
  return env.secure ? null : "insecure";
}

/** The camera permission as the Permissions API reports it: `"denied"` is a problem, `"granted"` and `"prompt"` are not. */
export function permissionProblem(state: PermissionState): ScanProblem | null {
  return state === "denied" ? "denied" : null;
}

/** A sentence for each problem: what happened, then what to do (Turkish). */
export function scanProblemText(problem: ScanProblem): { title: string; hint: string } {
  switch (problem) {
    case "denied":
      return {
        title: "Kamera izni verilmedi",
        hint: "Adres çubuğundaki kamera simgesinden izin verin ya da kodu elle yazın.",
      };
    case "no-camera":
      return {
        title: "Kamera bulunamadı",
        hint: "Bu cihazda kullanılabilir bir kamera yok. Kodu elle yazın.",
      };
    case "busy":
      return {
        title: "Kamera açılamadı",
        hint: "Başka bir uygulama kamerayı kullanıyor olabilir. Onu kapatıp yeniden deneyin ya da kodu elle yazın.",
      };
    case "insecure":
      return {
        title: "Kamera yalnızca güvenli bağlantıda açılır",
        hint: "Sayfayı https ile açın ya da kodu elle yazın.",
      };
    case "unsupported":
      return { title: "Bu tarayıcıda kamera kullanılamıyor", hint: "Kodu elle yazın." };
    case "no-reader":
      return { title: "Bu tarayıcı kodları okuyamıyor", hint: "Kodu elle yazın." };
    default:
      return { title: "Kamera açılamadı", hint: "Yeniden deneyin ya da kodu elle yazın." };
  }
}

/** The one-line message for a Permissions API state, or `null` when there is nothing to say. */
export function permissionMessage(state: PermissionState): string | null {
  const problem = permissionProblem(state);
  if (!problem) return null;
  const text = scanProblemText(problem);
  return `${text.title}. ${text.hint}`;
}

/** How a scanner can read: live video, a photo, or only a typed code. */
export type ScanMode = "live" | "photo" | "manual";

/** `live` needs a reader and a camera; a reader alone reads photos; neither leaves typing. */
export function scanMode(can: { reader: boolean; camera: boolean }): ScanMode {
  if (!can.reader) return "manual";
  return can.camera ? "live" : "photo";
}

/** Whether a video track can switch its torch on (`getCapabilities().torch`). */
export function torchSupported(capabilities: unknown): boolean {
  return typeof capabilities === "object" && capabilities !== null && "torch" in capabilities
    ? Boolean((capabilities as { torch?: unknown }).torch)
    : false;
}

/** Whether a detected code is news: not the same one again within `cooldown` ms (continuous scanning sees a code on every frame). */
export function shouldReport(
  last: { value: string; time: number } | null,
  value: string,
  now: number,
  cooldown = 2000,
): boolean {
  return !last || last.value !== value || now - last.time >= cooldown;
}

/** A typed code, trimmed; `null` when nothing is left. */
export function cleanCode(text: string): string | null {
  const code = text.trim();
  return code === "" ? null : code;
}

/** One detected code. */
export type DetectedCode = { rawValue: string; format: BarcodeFormat };

/** The part of the browser's `BarcodeDetector` the kit uses. */
export type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<DetectedCode[]>;
};

type BarcodeDetectorConstructor = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

/**
 * The browser's detector for `wanted` formats, or `null` when the browser has
 * no `BarcodeDetector` or reads none of them.
 */
export async function createDetector(wanted?: readonly BarcodeFormat[]): Promise<BarcodeDetectorLike | null> {
  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const supported = (await Detector.getSupportedFormats?.()) ?? [...barcodeFormats];
    const formats = usableFormats(wanted, supported);
    return formats.length > 0 ? new Detector({ formats }) : null;
  } catch {
    return null;
  }
}

/** Reads the first code in a photo; `null` when it holds none. */
export async function readCodeFromImage(
  image: Blob,
  detector: BarcodeDetectorLike,
): Promise<DetectedCode | null> {
  const bitmap = await createImageBitmap(image);
  try {
    return (await detector.detect(bitmap))[0] ?? null;
  } finally {
    bitmap.close();
  }
}
