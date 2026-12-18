import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { OrgUnit } from "../lib/org";
import { AssigneePicker, assigneeOptions } from "./assignee-picker";

const org: OrgUnit[] = [
  {
    id: "fen",
    name: "Fen İşleri",
    people: [{ id: "1", name: "Ali Kaya", title: "Müdür" }],
    units: [{ id: "yol", name: "Yol Bakım", people: [{ id: "2", name: "Ece Su", disabled: true }] }],
  },
];
const nothing = () => {};

describe("assigneeOptions", () => {
  it("groups by unit path and searches unvan and units", () => {
    const options = assigneeOptions(org, { select: "both" });
    expect(options.map((o) => [o.value, o.group])).toEqual([
      ["unit:fen", "Fen İşleri"],
      ["person:1", "Fen İşleri"],
      ["unit:yol", "Fen İşleri › Yol Bakım"],
      ["person:2", "Fen İşleri › Yol Bakım"],
    ]);
    expect(options[0]?.description).toBe("Birimin tamamı · 2 kişi");
    expect(options[1]?.keywords).toEqual(["Müdür", "Fen İşleri"]);
    expect(options[3]?.disabled).toBe(true);
  });
});

describe("AssigneePicker", () => {
  it("shows the picked people as badges", () => {
    const html = renderToStaticMarkup(
      <AssigneePicker
        units={org}
        value={[{ kind: "person", id: "1" }]}
        onValueChange={nothing}
        mobile={false}
      />,
    );
    expect(html).toContain("Ali Kaya");
    expect(html).toContain('aria-label="Kişi seçin: Ali Kaya"');
  });

  it("names its placeholder by what can be picked", () => {
    const html = renderToStaticMarkup(
      <AssigneePicker
        units={org}
        value={[]}
        onValueChange={nothing}
        multiple={false}
        select="units"
        mobile={false}
      />,
    );
    expect(html).toContain("Birim seçin");
  });
});
