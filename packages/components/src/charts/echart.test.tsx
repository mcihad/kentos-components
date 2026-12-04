import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EChart } from "./echart";

const option = { xAxis: {}, yAxis: {}, series: [] };

describe("EChart before ECharts arrives", () => {
  it("names the drawing and keeps its height", () => {
    const html = renderToStaticMarkup(<EChart label="Aylık su tüketimi" option={option} height="20rem" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Aylık su tüketimi"');
    expect(html).toContain("height:20rem");
    expect(html).toContain('data-slot="skeleton"');
    expect(html).not.toContain("<button");
  });

  it("offers the table when the data is given", () => {
    const html = renderToStaticMarkup(
      <EChart label="Su" option={option} table={{ head: ["Ay"], rows: [["Oca"]] }} />,
    );
    expect(html).toContain("Veriyi tablo olarak göster");
  });
});
