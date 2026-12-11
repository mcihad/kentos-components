import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Meter, type MeterLevel, meterLevel } from "./meter";

const levels: MeterLevel[] = [
  { from: 1, tone: "danger", label: "Aşıldı" },
  { from: 0.8, tone: "warning", label: "Azaldı" },
];

describe("meterLevel", () => {
  it("is the highest limit that is reached, in any order", () => {
    expect(meterLevel(0.79, levels)).toBeUndefined();
    expect(meterLevel(0.8, levels)?.tone).toBe("warning");
    expect(meterLevel(1.2, levels)?.tone).toBe("danger");
  });
});

describe("Meter", () => {
  it("fills no more than the bar, but writes what it is", () => {
    const html = renderToStaticMarkup(<Meter label="Ödenek" value={112} levels={levels} />);
    expect(html).toContain("width:100%");
    expect(html).toContain('aria-valuenow="100"');
    expect(html).toContain('aria-valuetext="%112, Aşıldı"');
  });
});
