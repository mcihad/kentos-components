import { describe, expect, it } from "vitest";
import { fitInside, formatCoordinates, locationProblem, stampLines } from "./photo";

describe("formatCoordinates", () => {
  it("writes latitude and longitude to five places", () => {
    expect(formatCoordinates({ lat: 40.182841, lng: 29.0610249 })).toBe("40.18284, 29.06102");
    expect(formatCoordinates({ lat: 41, lng: -3.5 }, 2)).toBe("41.00, -3.50");
  });
});

describe("stampLines", () => {
  const takenAt = new Date(2026, 11, 10, 14, 32);
  it("writes time, place with accuracy, then the note", () => {
    expect(
      stampLines({
        takenAt,
        location: { lat: 40.18284, lng: 29.06102, accuracy: 11.6 },
        note: " Tutanak 2026/118 ",
      }),
    ).toEqual(["10 Ara 2026 14:32", "40.18284, 29.06102 (±12 m)", "Tutanak 2026/118"]);
  });

  it("leaves out what it does not have", () => {
    expect(stampLines({ takenAt, note: "  " })).toEqual(["10 Ara 2026 14:32"]);
    expect(stampLines({ takenAt, location: { lat: 1, lng: 2 } })[1]).toBe("1.00000, 2.00000");
  });
});

describe("fitInside", () => {
  it("scales the longer side down to the limit, never up", () => {
    expect(fitInside(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(fitInside(3024, 4032, 2048)).toEqual({ width: 1536, height: 2048 });
    expect(fitInside(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });
});

describe("locationProblem", () => {
  it("maps the browser's error codes", () => {
    expect(locationProblem(1)).toBe("denied");
    expect(locationProblem(2)).toBe("unavailable");
    expect(locationProblem(3)).toBe("timeout");
  });
});
