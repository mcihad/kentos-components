import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { filterTree, findInTree, type TreeNode, TreeView, treePath } from "./tree-view";

const permissions: TreeNode[] = [
  {
    id: "ruhsat",
    label: "Ruhsat",
    children: [
      {
        id: "ruhsat.basvuru",
        label: "Başvurular",
        children: [
          { id: "ruhsat.basvuru.listele", label: "Başvuruları listele", code: "ruhsat.basvuru.listele" },
          { id: "ruhsat.basvuru.onayla", label: "Başvuruyu onayla", code: "ruhsat.basvuru.onayla" },
          { id: "ruhsat.basvuru.sil", label: "Başvuruyu sil", code: "ruhsat.basvuru.sil", disabled: true },
        ],
      },
    ],
  },
  {
    id: "zabita",
    label: "Zabıta",
    children: [
      {
        id: "zabita.tutanak",
        label: "Tutanaklar",
        keywords: ["ceza"],
        children: [
          { id: "zabita.tutanak.listele", label: "Tutanakları listele", code: "zabita.tutanak.listele" },
        ],
      },
    ],
  },
];

/** Ids of a tree, depth first. */
const ids = (nodes: TreeNode[]): string[] => nodes.flatMap((n) => [n.id, ...ids(n.children ?? [])]);

/** The aria-checked of every treeitem, by the order of the markup. */
const checks = (html: string) => [...html.matchAll(/aria-checked="(\w+)"/g)].map((m) => m[1]);

describe("findInTree", () => {
  const found = (query: string) => findInTree(permissions, query).map((node) => node.id);

  it("finds the items themselves, without the way to them and what is below", () => {
    expect(found("onayla")).toEqual(["ruhsat.basvuru.onayla"]);
    expect(found("başvuru")).toEqual(["ruhsat.basvuru"]);
    // Words may stand on the item and above it.
    expect(found("zabıta listele")).toEqual(["zabita.tutanak.listele"]);
    expect(found("yok böyle bir şey")).toEqual([]);
    expect(found("  ")).toEqual([]);
  });
});

describe("treePath", () => {
  it("lists the items from the top down to one of them", () => {
    expect(treePath(permissions, "zabita.tutanak.listele").map((node) => node.id)).toEqual([
      "zabita",
      "zabita.tutanak",
      "zabita.tutanak.listele",
    ]);
    expect(treePath(permissions, "ruhsat").map((node) => node.id)).toEqual(["ruhsat"]);
    expect(treePath(permissions, "yok")).toEqual([]);
  });
});

describe("filterTree", () => {
  it("returns the nodes for an empty query", () => {
    expect(filterTree(permissions, "  ")).toBe(permissions);
  });

  it("keeps the matches and their ancestors, ignoring Turkish letters and case", () => {
    expect(ids(filterTree(permissions, "ONAYLA"))).toEqual([
      "ruhsat",
      "ruhsat.basvuru",
      "ruhsat.basvuru.onayla",
    ]);
    expect(ids(filterTree(permissions, "zabita.tutanak.lis"))).toEqual([
      "zabita",
      "zabita.tutanak",
      "zabita.tutanak.listele",
    ]);
  });

  it("wants every word, on the item or an ancestor", () => {
    expect(ids(filterTree(permissions, "ruhsat listele"))).toEqual([
      "ruhsat",
      "ruhsat.basvuru",
      "ruhsat.basvuru.listele",
    ]);
    expect(ids(filterTree(permissions, "zabıta onayla"))).toEqual([]);
  });

  it("keeps the whole subtree of a matching branch and matches keywords", () => {
    expect(ids(filterTree(permissions, "basvurular"))).toEqual(ids([permissions[0] as TreeNode]));
    expect(ids(filterTree(permissions, "ceza"))).toEqual([
      "zabita",
      "zabita.tutanak",
      "zabita.tutanak.listele",
    ]);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterTree(permissions, "yok")).toEqual([]);
  });
});

describe("TreeView", () => {
  it("keeps single selection without check boxes", () => {
    const html = renderToStaticMarkup(
      <TreeView label="Dosyalar" nodes={permissions} defaultExpanded={["ruhsat"]} defaultSelected="ruhsat" />,
    );
    expect(html).not.toContain("aria-multiselectable");
    expect(html).not.toContain("aria-checked");
    expect(html).toContain('aria-selected="true"');
    expect(html).not.toContain("tree-view-check");
  });

  it("shows branches as checked, mixed or not from their enabled leaves", () => {
    const tree = (checked: string[]) =>
      renderToStaticMarkup(
        <TreeView
          label="İzinler"
          nodes={permissions}
          checkable
          checked={checked}
          defaultExpanded={["ruhsat", "ruhsat.basvuru", "zabita"]}
        />,
      );
    // ruhsat, basvuru, listele, onayla, sil (disabled), zabita, tutanak
    expect(checks(tree([]))).toEqual(["false", "false", "false", "false", "false", "false", "false"]);
    expect(checks(tree(["ruhsat.basvuru.listele"]))).toEqual([
      "mixed",
      "mixed",
      "true",
      "false",
      "false",
      "false",
      "false",
    ]);
    // A disabled leaf left out does not keep the branch from being checked.
    expect(checks(tree(["ruhsat.basvuru.listele", "ruhsat.basvuru.onayla"]))).toEqual([
      "true",
      "true",
      "true",
      "true",
      "false",
      "false",
      "false",
    ]);
    // A disabled leaf that is checked makes its branch mixed.
    expect(checks(tree(["ruhsat.basvuru.sil"])).slice(0, 2)).toEqual(["mixed", "mixed"]);
    const html = tree([]);
    expect(html).toContain('aria-multiselectable="true"');
    expect(html).not.toContain("aria-selected");
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
  });

  it("does not call a branch disabled when only its leaves are", () => {
    const nodes: TreeNode[] = [
      { id: "a", label: "A", children: [{ id: "a1", label: "A1", disabled: true }] },
      { id: "b", label: "B", hasChildren: true },
    ];
    const html = renderToStaticMarkup(
      <TreeView label="İzinler" nodes={nodes} checkable defaultExpanded={["a"]} />,
    );
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
  });

  it("locks every box under a disabled branch", () => {
    const nodes: TreeNode[] = [{ ...(permissions[1] as TreeNode), disabled: true }];
    const html = renderToStaticMarkup(
      <TreeView label="İzinler" nodes={nodes} checkable defaultExpanded={["zabita", "zabita.tutanak"]} />,
    );
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(3);
  });

  it("filters by the query, opens the way to the matches and marks the words", () => {
    const html = renderToStaticMarkup(<TreeView label="İzinler" nodes={permissions} query="onayla" />);
    expect(html).toContain("Başvuruyu ");
    expect(html).toMatch(/<mark[^>]*>onayla<\/mark>/);
    expect(html).not.toContain("Başvuruları listele");
    expect(html).not.toContain("Zabıta");
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(2);
  });

  it("says during a search how much of the whole branch is checked", () => {
    const tree = (checked: string[]) =>
      checks(
        renderToStaticMarkup(
          <TreeView label="İzinler" nodes={permissions} checkable checked={checked} query="onayla" />,
        ),
      );
    // ruhsat, basvuru, onayla: the search hides "listele", which belongs to both branches.
    expect(tree(["ruhsat.basvuru.onayla"])).toEqual(["mixed", "mixed", "true"]);
    expect(tree(["ruhsat.basvuru.listele"])).toEqual(["mixed", "mixed", "false"]);
    expect(tree(["ruhsat.basvuru.listele", "ruhsat.basvuru.onayla"])).toEqual(["true", "true", "true"]);
  });

  it("shows the empty slot when nothing matches", () => {
    const html = renderToStaticMarkup(
      <TreeView label="İzinler" nodes={permissions} query="yok" empty={<p>Eşleşen izin yok</p>} />,
    );
    expect(html).toBe("<p>Eşleşen izin yok</p>");
  });

  it("sets its top items apart as headings, and only those", () => {
    const tree = (sections: boolean) =>
      renderToStaticMarkup(
        <TreeView label="İzinler" nodes={permissions} defaultExpanded={["ruhsat"]} sections={sections} />,
      );
    expect(tree(false)).not.toContain("text-strong");
    expect(tree(true).match(/text-strong/g)).toHaveLength(permissions.length);
  });

  it("shows the badge of an item before its label", () => {
    const html = renderToStaticMarkup(
      <TreeView label="İşlemler" nodes={[{ id: "a", label: "Başvuruları listele", badge: <b>Oku</b> }]} />,
    );
    expect(html.indexOf("Oku")).toBeGreaterThan(0);
    expect(html.indexOf("Oku")).toBeLessThan(html.indexOf("Başvuruları"));
  });

  it("shows the code beside the label", () => {
    const html = renderToStaticMarkup(
      <TreeView label="İzinler" nodes={permissions} defaultExpanded={["ruhsat", "ruhsat.basvuru"]} />,
    );
    expect(html).toContain("font-mono");
    expect(html).toContain("ruhsat.basvuru.onayla</span>");
  });
});
