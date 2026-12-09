import { describe, expect, it } from "vitest";
import {
  grantState,
  hasPermission,
  type Permission,
  permissionChanges,
  permissionRows,
  setPermissions,
  visibleColumns,
} from "./permissions";

const perms: Permission[] = [
  { id: "ruhsat.read", label: "Ruhsatları görüntüle", group: "Ruhsat" },
  { id: "ruhsat.write", label: "Ruhsat düzenle", group: "Ruhsat" },
  { id: "gelir.tahsil", label: "Tahsilat yap", group: "Gelir", keywords: ["vezne"] },
  { id: "admin", label: "Sistem ayarları" },
];

describe("grants", () => {
  const grants = { editor: ["ruhsat.read"] };
  it("adds and removes without duplicates or touching others", () => {
    const next = setPermissions(grants, "editor", ["ruhsat.read", "ruhsat.write"], true);
    expect(next.editor).toEqual(["ruhsat.read", "ruhsat.write"]);
    expect(setPermissions(next, "editor", ["ruhsat.read"], false).editor).toEqual(["ruhsat.write"]);
    expect(setPermissions(grants, "viewer", ["admin"], true)).toEqual({
      editor: ["ruhsat.read"],
      viewer: ["admin"],
    });
    expect(grants.editor).toEqual(["ruhsat.read"]);
  });

  it("reads one cell and a set of cells", () => {
    expect(hasPermission(grants, "editor", "ruhsat.read")).toBe(true);
    expect(hasPermission(grants, "nobody", "ruhsat.read")).toBe(false);
    expect(grantState(grants, "editor", ["ruhsat.read", "ruhsat.write"])).toBe("some");
    expect(grantState(grants, "editor", ["ruhsat.read"])).toBe("all");
    expect(grantState(grants, "editor", [])).toBe("none");
  });

  it("lists what changed, role by role", () => {
    expect(permissionChanges({ a: ["x", "y"], b: [] }, { a: ["y", "z"], b: ["x"] }, ["a", "b"])).toEqual([
      { role: "a", permission: "z", granted: true },
      { role: "a", permission: "x", granted: false },
      { role: "b", permission: "x", granted: true },
    ]);
  });
});

describe("permissionRows", () => {
  it("puts permissions under group headings, ungrouped ones without a heading", () => {
    const rows = permissionRows(perms);
    expect(rows.map((r) => (r.kind === "group" ? `#${r.group}` : r.permission.id))).toEqual([
      "#Ruhsat",
      "ruhsat.read",
      "ruhsat.write",
      "#Gelir",
      "gelir.tahsil",
      "admin",
    ]);
  });

  it("keeps only the heading of a closed group", () => {
    const rows = permissionRows(perms, { closed: ["Ruhsat"] });
    expect(rows[0]).toEqual({
      kind: "group",
      group: "Ruhsat",
      permissions: ["ruhsat.read", "ruhsat.write"],
      open: false,
    });
    expect(rows[1]).toMatchObject({ kind: "group", group: "Gelir" });
  });

  it("searches label, id, group and keywords with Turkish folding, opening groups", () => {
    const ids = (q: string) =>
      permissionRows(perms, { query: q, closed: ["Ruhsat"] }).flatMap((r) =>
        r.kind === "permission" ? [r.permission.id] : [],
      );
    expect(ids("goruntule")).toEqual(["ruhsat.read"]);
    expect(ids("VEZNE")).toEqual(["gelir.tahsil"]);
    expect(ids("ruhsat")).toEqual(["ruhsat.read", "ruhsat.write"]);
    expect(ids("ruhsat düzenle")).toEqual(["ruhsat.write"]);
    expect(ids("yok")).toEqual([]);
  });
});

describe("visibleColumns", () => {
  it("covers the viewport plus overscan, clamped", () => {
    expect(visibleColumns(0, 480, 96, 300)).toEqual([0, 7]);
    expect(visibleColumns(9600, 480, 96, 300)).toEqual([98, 107]);
    expect(visibleColumns(28000, 960, 96, 300)).toEqual([289, 299]);
    expect(visibleColumns(0, 480, 96, 0)).toEqual([0, -1]);
  });
});
