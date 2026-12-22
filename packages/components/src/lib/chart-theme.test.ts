import { describe, expect, it } from "vitest";
import { type ChartTheme, chartHues, echartsTheme, escapeHtml, verticalFade, withAlpha } from "./chart-theme";

const theme: ChartTheme = {
  dark: false,
  palette: ["rgb(1, 1, 1)", "rgb(2, 2, 2)"],
  sequence: [],
  text: "rgb(10, 10, 10)",
  strong: "rgb(0, 0, 0)",
  muted: "rgb(90, 90, 90)",
  surface: "rgb(255, 255, 255)",
  popover: "rgb(254, 254, 254)",
  border: "rgb(200, 200, 200)",
  grid: "rgba(0, 0, 0, 0.1)",
  empty: "rgb(240, 240, 240)",
  success: "rgb(0, 120, 0)",
  warning: "rgb(160, 110, 0)",
  danger: "rgb(180, 0, 0)",
  fontFamily: "Plus Jakarta Sans",
  fontSize: 14,
  radius: 8,
  narrow: false,
  reducedMotion: false,
};

describe("chart colours", () => {
  it("assigns each categorical token once", () => {
    expect([...chartHues].sort()).toEqual(Array.from({ length: 8 }, (_, i) => `--cat-${i + 1}`));
  });

  it("changes the opacity of a resolved colour", () => {
    expect(withAlpha("rgb(10, 20, 30)", 0.5)).toBe("rgba(10, 20, 30, 0.5)");
    expect(withAlpha("rgba(10, 20, 30, 0.2)", 1)).toBe("rgba(10, 20, 30, 1)");
    expect(withAlpha("transparent", 0.5)).toBe("transparent");
    expect(verticalFade("rgb(1, 2, 3)").colorStops.map((s) => s.color)).toEqual([
      "rgba(1, 2, 3, 0.42)",
      "rgba(1, 2, 3, 0.02)",
    ]);
  });
});

describe("echartsTheme", () => {
  it("takes colours, type and corners from the appearance", () => {
    const built = echartsTheme(theme);
    expect(built.color).toBe(theme.palette);
    expect(built.textStyle.fontFamily).toBe("Plus Jakarta Sans");
    expect(built.tooltip.backgroundColor).toBe(theme.popover);
    expect(built.tooltip.extraCssText).toContain("var(--shadow-lg)");
    expect(built.tooltip.confine).toBe(true);
  });

  it("leaves a phone's swipe to the page", () => {
    expect(echartsTheme(theme).treemap.roam).toBe(false);
  });

  it("does not draw an average line anew with every option", () => {
    expect(echartsTheme(theme).markLine.animationDuration).toBe(0);
  });

  it("stills the series that ignore the chart's animation switch", () => {
    expect(echartsTheme(theme)).not.toHaveProperty("effectScatter");
    const still = echartsTheme({ ...theme, reducedMotion: true });
    expect(still.treemap).toMatchObject({ animation: false });
    expect(still).toMatchObject({
      graph: { force: { layoutAnimation: false } },
      effectScatter: { rippleEffect: { number: 0 } },
    });
  });
});

describe("escapeHtml", () => {
  it("leaves no markup for a tooltip to run", () => {
    expect(escapeHtml(`<img src=x onerror="a('1')">&`)).toBe(
      "&#60;img src=x onerror=&#34;a(&#39;1&#39;)&#34;&#62;&#38;",
    );
    expect(escapeHtml("Görükle 12 m²")).toBe("Görükle 12 m²");
  });
});
