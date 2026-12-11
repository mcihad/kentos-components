import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { barsBetween, RangeChart } from "./range-chart";

const bars = ["Oca", "Şub", "Mar", "Nis"].map((label, i) => ({ key: `2026-0${i + 1}`, label, value: i + 1 }));
const draw = (value: { from: string; to: string } | null) =>
  renderToStaticMarkup(
    <RangeChart label="Dönem" unit="başvuru" bars={bars} value={value} onValueChange={() => {}} />,
  );

describe("barsBetween", () => {
  it("takes both ends in; everything without a value or with one it does not know", () => {
    expect(barsBetween(bars, { from: "2026-02", to: "2026-03" }).map((b) => b.label)).toEqual(["Şub", "Mar"]);
    expect(barsBetween(bars, null)).toHaveLength(4);
    expect(barsBetween(bars, { from: "2025-12", to: "2026-03" })).toHaveLength(4);
  });
});

describe("RangeChart", () => {
  it("adds up what is chosen and names the bars at its ends", () => {
    const html = draw({ from: "2026-02", to: "2026-03" });
    expect(html).toContain("Şub – Mar: 5 başvuru");
    expect(html).toMatch(/Dönem: Başlangıç"[^>]*aria-valuetext="Şub"/);
    expect(html).toMatch(/Dönem: Bitiş"[^>]*aria-valuetext="Mar"/);
  });

  it("is the whole without a value", () => {
    const html = draw(null);
    expect(html).toContain("Oca – Nis: 10 başvuru");
    expect(html).not.toContain("Seçimi kaldır");
  });
});
