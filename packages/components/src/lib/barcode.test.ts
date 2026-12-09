import { afterEach, describe, expect, it, vi } from "vitest";
import {
  barcodeFormatLabel,
  barcodeFormats,
  cameraBlocked,
  cleanCode,
  createDetector,
  nextCamera,
  permissionMessage,
  permissionProblem,
  pickBackCamera,
  readCodeFromImage,
  scanMode,
  scanProblem,
  scanProblemText,
  shouldReport,
  torchSupported,
  usableFormats,
} from "./barcode";

const cam = (deviceId: string, label: string) => ({ deviceId, label });

describe("usableFormats", () => {
  it("keeps the wanted formats the device reads, in the wanted order", () => {
    expect(usableFormats(["ean_13", "qr_code", "code_128"], ["qr_code", "ean_13"])).toEqual([
      "ean_13",
      "qr_code",
    ]);
  });

  it("offers every known format the device reads when none are named", () => {
    expect(usableFormats(undefined, ["qr_code", "pdf417", "made_up"])).toEqual(["qr_code", "pdf417"]);
    expect(usableFormats(undefined, [])).toEqual([]);
  });

  it("is empty when the device reads none of the wanted ones", () => {
    expect(usableFormats(["aztec"], ["qr_code"])).toEqual([]);
  });
});

describe("barcodeFormatLabel", () => {
  it("names every format, and a typed code", () => {
    for (const format of barcodeFormats) expect(barcodeFormatLabel(format).length).toBeGreaterThan(2);
    expect(barcodeFormatLabel("qr_code")).toBe("QR kod");
    expect(barcodeFormatLabel("manual")).toBe("Elle yazıldı");
  });
});

describe("pickBackCamera", () => {
  it("finds the rear camera by its label (Android, iOS, Turkish)", () => {
    expect(pickBackCamera([cam("a", "camera2 1, facing front"), cam("b", "camera2 0, facing back")])).toBe(
      "b",
    );
    expect(pickBackCamera([cam("a", "Front Camera"), cam("b", "Back Camera")])).toBe("b");
    expect(pickBackCamera([cam("a", "Ön kamera"), cam("b", "Arka kamera")])).toBe("b");
  });

  it("prefers the main lens over an ultra-wide or tele one", () => {
    expect(
      pickBackCamera([
        cam("a", "Back Ultra Wide Camera"),
        cam("b", "Back Camera"),
        cam("c", "Back Telephoto Camera"),
      ]),
    ).toBe("b");
    expect(pickBackCamera([cam("a", "Back Ultra Wide Camera"), cam("c", "Front Camera")])).toBe("a");
  });

  it("is undefined when no label says (empty before the permission, or a laptop)", () => {
    expect(pickBackCamera([])).toBeUndefined();
    expect(pickBackCamera([cam("a", ""), cam("b", "")])).toBeUndefined();
    expect(pickBackCamera([cam("a", "FaceTime HD Camera")])).toBeUndefined();
    expect(pickBackCamera([cam("a", "Front Camera")])).toBeUndefined();
  });
});

describe("nextCamera", () => {
  const list = [cam("a", ""), cam("b", ""), cam("c", "")];

  it("cycles through the cameras", () => {
    expect(nextCamera(list, "a")).toBe("b");
    expect(nextCamera(list, "c")).toBe("a");
    // An unknown current camera (facingMode picked it) starts at the first.
    expect(nextCamera(list, undefined)).toBe("a");
  });

  it("has nothing to switch to with fewer than two", () => {
    expect(nextCamera([cam("a", "")], "a")).toBeUndefined();
    expect(nextCamera([], undefined)).toBeUndefined();
  });
});

describe("scanProblem", () => {
  const named = (name: string) => Object.assign(new Error("x"), { name });

  it("sorts getUserMedia errors", () => {
    expect(scanProblem(named("NotAllowedError"))).toBe("denied");
    expect(scanProblem(named("NotFoundError"))).toBe("no-camera");
    expect(scanProblem(named("OverconstrainedError"))).toBe("no-camera");
    expect(scanProblem(named("NotReadableError"))).toBe("busy");
    expect(scanProblem(named("SecurityError"))).toBe("insecure");
    expect(scanProblem(new TypeError("no mediaDevices"))).toBe("unsupported");
    expect(scanProblem(new Error("boom"))).toBe("unknown");
    expect(scanProblem(undefined)).toBe("unknown");
  });

  it("says what happened and what to do, for every problem", () => {
    for (const problem of [
      "denied",
      "no-camera",
      "busy",
      "insecure",
      "unsupported",
      "no-reader",
      "unknown",
    ] as const) {
      const text = scanProblemText(problem);
      expect(text.title.length).toBeGreaterThan(5);
      expect(text.hint).toContain("elle yazın");
    }
    expect(scanProblemText("denied").title).toBe("Kamera izni verilmedi");
  });
});

describe("cameraBlocked and permissions", () => {
  it("stops before asking when the page is insecure or has no camera API", () => {
    expect(cameraBlocked({ secure: true, mediaDevices: true })).toBeNull();
    expect(cameraBlocked({ secure: false, mediaDevices: true })).toBe("insecure");
    // Browsers hide mediaDevices on insecure pages: that is the real cause.
    expect(cameraBlocked({ secure: false, mediaDevices: false })).toBe("insecure");
    expect(cameraBlocked({ secure: true, mediaDevices: false })).toBe("unsupported");
  });

  it("turns a permission state into a message only when it is denied", () => {
    expect(permissionProblem("denied")).toBe("denied");
    expect(permissionProblem("granted")).toBeNull();
    expect(permissionProblem("prompt")).toBeNull();
    expect(permissionMessage("denied")).toBe(
      "Kamera izni verilmedi. Adres çubuğundaki kamera simgesinden izin verin ya da kodu elle yazın.",
    );
    expect(permissionMessage("prompt")).toBeNull();
  });
});

describe("scanMode", () => {
  it("is live with a reader and a camera, photo with a reader alone, manual otherwise", () => {
    expect(scanMode({ reader: true, camera: true })).toBe("live");
    expect(scanMode({ reader: true, camera: false })).toBe("photo");
    expect(scanMode({ reader: false, camera: true })).toBe("manual");
    expect(scanMode({ reader: false, camera: false })).toBe("manual");
  });
});

describe("torchSupported", () => {
  it("reads the track's capabilities", () => {
    expect(torchSupported({ torch: true })).toBe(true);
    expect(torchSupported({ torch: false })).toBe(false);
    expect(torchSupported({ width: { max: 1920 } })).toBe(false);
    expect(torchSupported(undefined)).toBe(false);
  });
});

describe("shouldReport", () => {
  it("reports a code at once, and the same one again only after the cooldown", () => {
    expect(shouldReport(null, "A1", 1000)).toBe(true);
    expect(shouldReport({ value: "A1", time: 1000 }, "A1", 1500)).toBe(false);
    expect(shouldReport({ value: "A1", time: 1000 }, "A1", 3000)).toBe(true);
    expect(shouldReport({ value: "A1", time: 1000 }, "B2", 1100)).toBe(true);
  });
});

describe("cleanCode", () => {
  it("trims and refuses an empty code", () => {
    expect(cleanCode("  DEMIRBAS-0042 ")).toBe("DEMIRBAS-0042");
    expect(cleanCode("   ")).toBeNull();
    expect(cleanCode("")).toBeNull();
  });
});

describe("the browser's detector", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is null without BarcodeDetector", async () => {
    vi.stubGlobal("BarcodeDetector", undefined);
    expect(await createDetector()).toBeNull();
  });

  it("is created for the formats the device reads", async () => {
    const created: unknown[] = [];
    class Fake {
      static getSupportedFormats = async () => ["qr_code", "ean_13"];
      constructor(options: unknown) {
        created.push(options);
      }
      detect = async () => [];
    }
    vi.stubGlobal("BarcodeDetector", Fake);
    expect(await createDetector(["code_128", "qr_code"])).toBeInstanceOf(Fake);
    expect(created).toEqual([{ formats: ["qr_code"] }]);
    // Nothing wanted is readable: no detector.
    expect(await createDetector(["aztec"])).toBeNull();
  });

  it("reads the first code of a photo and frees the bitmap", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", async () => ({ close }));
    const detector = { detect: async () => [{ rawValue: "ABC-1", format: "qr_code" as const }] };
    expect(await readCodeFromImage(new Blob(["x"]), detector)).toEqual({
      rawValue: "ABC-1",
      format: "qr_code",
    });
    expect(close).toHaveBeenCalled();
    expect(await readCodeFromImage(new Blob(["x"]), { detect: async () => [] })).toBeNull();
  });
});
