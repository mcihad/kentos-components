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
    expect(html).toContain("translate3d(0%, 0, 0)");
    expect(html).toContain('aria-valuenow="100"');
    expect(html).toContain('aria-valuetext="%112, Aşıldı"');
  });

  it("shows as much of the bar as is used", () => {
    expect(renderToStaticMarkup(<Meter label="Depo" value={25} />)).toContain("translate3d(-75%, 0, 0)");
    expect(renderToStaticMarkup(<Meter label="Depo" value={-5} />)).toContain("translate3d(-100%, 0, 0)");
  });

  it("is the bar and the value in one line, and says the rest to a screen reader and under the pointer", () => {
    const html = renderToStaticMarkup(
      <Meter
        layout="inline"
        label="Bellek"
        value={86}
        levels={levels}
        target={75}
        targetLabel="Hedef %75"
        hint="32 GB"
      />,
    );
    // What a person sees, without the label that only a screen reader reads.
    expect(html).toMatch(/class="sr-only">Bellek</);
    expect(html.replace(/<span[^>]*sr-only[^>]*>.*?<\/span>/, "").replace(/<[^>]*>/g, "")).toBe("%86");
    expect(html).not.toContain("meter-target");
    expect(html).toContain('title="%86, Azaldı, Hedef %75"');
    expect(html).toContain('aria-valuetext="%86, Azaldı, Hedef %75"');
    expect(html).toContain("text-(--status-warning-fg)");
    expect(html).toContain("<svg");
  });

  it("has nothing more to say under the pointer below its limits", () => {
    const html = renderToStaticMarkup(<Meter layout="inline" label="Bellek" value={41} levels={levels} />);
    expect(html).not.toContain("title=");
    expect(html).not.toContain("<svg");
  });
});
