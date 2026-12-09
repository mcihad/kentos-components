import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CapturedPhoto } from "../lib/photo";
import { PhotoCapture, photoTime } from "./photo-capture";

const photo = (id: string, located: boolean): CapturedPhoto => ({
  id,
  file: new File([], `${id}.jpg`, { type: "image/jpeg" }),
  url: `blob:${id}`,
  takenAt: new Date(2026, 11, 10, 14, 32),
  ...(located ? { location: { lat: 40.18284, lng: 29.06102, accuracy: 8 } } : {}),
});
const nothing = () => {};

describe("PhotoCapture", () => {
  it("opens the rear camera and offers the gallery", () => {
    const html = renderToStaticMarkup(<PhotoCapture value={[]} onValueChange={nothing} />);
    expect(html).toContain('capture="environment"');
    expect(html).toContain("Fotoğraf çek");
    expect(html).toContain("Galeriden seç");
  });

  it("shows the photos as tiles with their time and remove buttons", () => {
    const html = renderToStaticMarkup(
      <PhotoCapture value={[photo("a", true), photo("b", false)]} onValueChange={nothing} />,
    );
    expect(html).toContain('src="blob:a"');
    expect(html).toContain('aria-label="2. fotoğrafı kaldır"');
    expect(html).toContain('aria-label="1. fotoğrafı büyüt"');
    expect(html).toContain(">14:32<");
  });

  it("stops at the limit", () => {
    const html = renderToStaticMarkup(
      <PhotoCapture value={[photo("a", false)]} onValueChange={nothing} max={1} gallery={false} />,
    );
    expect(html).toContain("En çok 1 fotoğraf eklenebilir.");
    expect(html).not.toContain("Galeriden seç");
    expect(html.match(/disabled=""/g)?.length).toBeGreaterThanOrEqual(1);
  });

  it("writes a photo's time", () => {
    expect(photoTime(photo("a", false))).toBe("10 Ara 2026 14:32");
  });
});
