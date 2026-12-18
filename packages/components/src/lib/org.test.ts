import { describe, expect, it } from "vitest";
import { assigneeKey, findOrgEntry, flattenOrg, type OrgUnit, orgPeople, parseAssigneeKey } from "./org";

const org: OrgUnit[] = [
  {
    id: "fen",
    name: "Fen İşleri",
    people: [{ id: "1", name: "Ali Kaya", title: "Müdür" }],
    units: [
      {
        id: "yol",
        name: "Yol Bakım",
        people: [
          { id: "2", name: "Ece Su" },
          { id: "3", name: "Can Er" },
        ],
      },
    ],
  },
  { id: "imar", name: "İmar", people: [{ id: "4", name: "Deniz Ak" }] },
];

describe("flattenOrg", () => {
  it("lists people in tree order with their unit path", () => {
    expect(flattenOrg(org).map((e) => `${e.key} ${e.path.join("/")}`)).toEqual([
      "person:1 Fen İşleri",
      "person:2 Fen İşleri/Yol Bakım",
      "person:3 Fen İşleri/Yol Bakım",
      "person:4 İmar",
    ]);
  });

  it("puts each unit before its people when units can be picked", () => {
    expect(flattenOrg(org, { select: "both" }).map((e) => e.key)).toEqual([
      "unit:fen",
      "person:1",
      "unit:yol",
      "person:2",
      "person:3",
      "unit:imar",
      "person:4",
    ]);
    expect(flattenOrg(org, { select: "units" }).map((e) => e.key)).toEqual([
      "unit:fen",
      "unit:yol",
      "unit:imar",
    ]);
  });
});

describe("references", () => {
  it("round-trips keys", () => {
    expect(assigneeKey({ kind: "unit", id: "a:b" })).toBe("unit:a:b");
    expect(parseAssigneeKey("unit:a:b")).toEqual({ kind: "unit", id: "a:b" });
    expect(parseAssigneeKey("team:1")).toBeNull();
    expect(parseAssigneeKey("person")).toBeNull();
  });

  it("finds an entry and everyone under a unit", () => {
    const entry = findOrgEntry(org, { kind: "person", id: "3" });
    expect(entry?.kind === "person" && entry.unit.id).toBe("yol");
    expect(orgPeople(org[0] as OrgUnit).map((p) => p.id)).toEqual(["1", "2", "3"]);
  });
});
