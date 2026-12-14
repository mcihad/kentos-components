import { describe, expect, it } from "vitest";
import { qrModules, qrPath } from "./qr";

describe("qrPath", () => {
  it("draws a run of dark modules as one rectangle", () => {
    expect(qrPath([[true, true, false, true]])).toBe("M0 0h2v1h-2zM3 0h1v1h-1z");
  });

  it("puts each row at its own height and skips light rows", () => {
    expect(qrPath([[false], [true], [false]])).toBe("M0 1h1v1h-1z");
  });

  it("draws nothing for an empty grid", () => {
    expect(qrPath([])).toBe("");
  });
});

describe("qrModules", () => {
  it("is square, with the quiet zone on every side", () => {
    const modules = qrModules("KENTOS", "M", 4);
    // Version 1 is 21 modules wide; four on each side make 29.
    expect(modules).toHaveLength(29);
    for (const row of modules) expect(row).toHaveLength(29);
    expect(modules[0]?.every((dark) => !dark)).toBe(true);
    expect(modules.every((row) => !row[0] && !row[28])).toBe(true);
  });

  it("starts with a finder pattern in the top-left corner", () => {
    const modules = qrModules("KENTOS", "M", 4);
    // The finder's outer ring: seven dark modules along its top edge.
    expect(modules[4]?.slice(4, 11).every(Boolean)).toBe(true);
    expect(modules[5]?.[5]).toBe(false);
  });

  it("grows with what it carries", () => {
    const address =
      "otpauth://totp/Sivas%20Bld:ayse.yilmaz%40sivas.bel.tr?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Sivas%20Bld&digits=6";
    expect(qrModules(address, "M", 0).length).toBeGreaterThan(qrModules("KENTOS", "M", 0).length);
  });

  it("throws for a value no QR code can carry", () => {
    expect(() => qrModules("x".repeat(4000), "H")).toThrow();
  });
});
