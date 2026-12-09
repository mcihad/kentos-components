import { formatDay } from "./date";
import { formatTime } from "./format";

/*
 * Field photos (zabıta tutanağı, saha denetimi): where and when a picture
 * was taken, written onto the picture itself so the evidence travels with
 * the file. Location comes from the browser (it asks the user); the stamp
 * is drawn on a canvas, and the picture is scaled down for the upload.
 */

/** A place on Earth, from the browser's location service. */
export type GeoPoint = { lat: number; lng: number /** metres */; accuracy?: number };

/** Why no location could be had. */
export type LocationProblem = "unsupported" | "denied" | "unavailable" | "timeout";

/** A picture taken in the field, with what the stamp says. */
export type CapturedPhoto = {
  id: string;
  /** The (stamped, scaled) picture to upload. */
  file: File;
  /** An object URL of `file` for showing it; revoke it when the photo goes. */
  url: string;
  takenAt: Date;
  location?: GeoPoint;
  /** Set when the location was asked for and could not be had. */
  locationProblem?: LocationProblem;
};

/** "40.18284, 29.06102": latitude, longitude to `decimals` places (about a metre at 5). */
export function formatCoordinates(point: GeoPoint, decimals = 5): string {
  return `${point.lat.toFixed(decimals)}, ${point.lng.toFixed(decimals)}`;
}

/** The lines written on a picture: time, place (with its accuracy), then the note. */
export function stampLines({
  takenAt,
  location,
  note,
}: {
  takenAt: Date;
  location?: GeoPoint;
  note?: string;
}): string[] {
  const lines = [`${formatDay(takenAt)} ${formatTime(takenAt)}`];
  if (location) {
    const accuracy = location.accuracy ? ` (±${Math.round(location.accuracy)} m)` : "";
    lines.push(`${formatCoordinates(location)}${accuracy}`);
  }
  if (note?.trim()) lines.push(note.trim());
  return lines;
}

/** The size a picture takes to fit within `max` on its longer side (never larger than it is). */
export function fitInside(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** The browser's position error code as a `LocationProblem`. */
export function locationProblem(code: number): LocationProblem {
  return code === 1 ? "denied" : code === 3 ? "timeout" : "unavailable";
}

/** Asks the browser where the device is. Rejects with a `LocationProblem`. */
export function getLocation({ timeout = 10_000 }: { timeout?: number } = {}): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject("unsupported" satisfies LocationProblem);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => reject(locationProblem(e.code)),
      { enableHighAccuracy: true, timeout, maximumAge: 60_000 },
    );
  });
}

/**
 * The picture scaled to `maxSize` on its longer side, with `lines` written
 * in a dark band across the bottom, as a JPEG. The camera's orientation is
 * applied first. Browser only.
 */
export async function stampPhoto(
  file: File,
  lines: readonly string[],
  { maxSize = 2048, quality = 0.85 }: { maxSize?: number; quality?: number } = {},
): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = fitInside(bitmap.width, bitmap.height, maxSize);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  if (lines.length) {
    const size = Math.max(14, Math.round(Math.min(width, height) * 0.032));
    const pad = Math.round(size * 0.6);
    const band = lines.length * size * 1.3 + pad * 2;
    // Drawing on a picture, not the page: plain black and white read on any photo.
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(0, height - band, width, band);
    ctx.fillStyle = "white";
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.textBaseline = "top";
    lines.forEach((line, i) => {
      ctx.fillText(line, pad, height - band + pad + i * size * 1.3, width - pad * 2);
    });
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("encode");
  const name = file.name.replace(/\.[^.]*$/, "") || "foto";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}
