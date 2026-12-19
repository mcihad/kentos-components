import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { countTreeRows, type DataColumn, DataTable, treeRows } from "./data-table";

type Row = { id: string; name: string; city: string; phone: string };
const rows: Row[] = [
  { id: "1", name: "Ayşe", city: "Ankara", phone: "1" },
  { id: "2", name: "Ali", city: "İzmir", phone: "2" },
];
const columns: DataColumn<Row>[] = [
  { id: "name", header: "Ad", value: (row) => row.name },
  { id: "city", header: "Şehir", value: (row) => row.city },
  { id: "phone", header: "Telefon", value: (row) => row.phone },
];
const html = (props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) =>
  renderToStaticMarkup(
    <DataTable
      columns={columns}
      rows={rows}
      getRowId={(row) => row.id}
      itemLabel="kişi"
      mobile={false}
      {...props}
    />,
  );

describe("DataTable", () => {
  it("leads with an indicator column whose header holds the column chooser, and no toolbar of its own", () => {
    const table = html({ onRowClick: () => {} });
    expect(table).toContain('data-slot="data-table-indicator"');
    expect(table).toContain('aria-label="Sütunlar"');
    // No row of controls above the table: the page carries the search and the filters.
    expect(table).not.toContain("border-b px-(--cell-edge) py-2.5");
    // Rows that open something mark the row under the pointer in that column.
    expect(table.match(/scale-y-50/g)).toHaveLength(rows.length);
  });

  it("counts the rows under them only when asked, and leaves it to the pager", () => {
    expect(html({ count: true })).toContain('data-slot="data-table-count"');
    expect(html({ count: true })).toMatch(/2 kişi<\/p>/);
    expect(html()).not.toContain('data-slot="data-table-count"');
    expect(html({ count: true, loading: true })).not.toContain('data-slot="data-table-count"');
    expect(html({ count: true, mobile: true })).not.toContain('data-slot="data-table-count"');
    const paged = html({
      count: true,
      manual: true,
      pagination: { page: 1, pageSize: 25, total: 2, onPageChange: () => {} },
    });
    expect(paged).not.toContain('data-slot="data-table-count"');
  });

  it("leaves the indicator column out when it would hold nothing, and with flush", () => {
    expect(html({ columns: columns.slice(0, 1) })).not.toContain('data-slot="data-table-indicator"');
    expect(html({ columns: columns.slice(0, 1), onRowClick: () => {} })).toContain(
      'data-slot="data-table-indicator"',
    );
    expect(html({ flush: true })).not.toContain('data-slot="data-table-indicator"');
  });

  it("names the hidden columns, ignoring a stored id of a column that is gone", () => {
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(["phone", "gone"]), setItem: () => {} });
    const table = html({ columnsStorageKey: "people" });
    vi.unstubAllGlobals();
    expect(table).toContain('aria-label="Sütunlar, 1 gizli"');
  });

  it("marks the current row", () => {
    const table = html({ selectedRowId: "2", onRowClick: () => {} });
    expect(table.match(/aria-current="true"/g)).toHaveLength(1);
  });

  it("draws the rows of a tree under their expanded rows, with a toggle and a guide per level", () => {
    type Node = { id: string; name: string; city: string; phone: string; children?: Node[] };
    const tree: Node[] = [
      { id: "a", name: "A", city: "", phone: "", children: [{ id: "a1", name: "A1", city: "", phone: "" }] },
      { id: "b", name: "B", city: "", phone: "", children: [{ id: "b1", name: "B1", city: "", phone: "" }] },
    ];
    const table = renderToStaticMarkup(
      <DataTable
        columns={columns}
        rows={tree}
        getRowId={(row) => row.id}
        getSubRows={(row) => row.children}
        defaultExpanded={["a"]}
        subRowsLabel="Alt birimler"
        count
        itemLabel="birim"
        mobile={false}
      />,
    );
    expect(table).toContain(">A1<");
    expect(table).not.toContain(">B1<");
    expect(table.match(/aria-label="Alt birimler, düzey 1"/g)).toHaveLength(2);
    expect(table).toContain('aria-expanded="true"');
    expect(table).toContain('aria-expanded="false"');
    // All four rows count, not only the two at the top.
    expect(table).toMatch(/4 birim<\/p>/);
  });
  it("puts the labelled chooser back in the toolbar without the indicator column", () => {
    const table = html({ indicator: false });
    expect(table).not.toContain('data-slot="data-table-indicator"');
    expect(table).toContain("Sütunlar</button>");
  });
});

describe("treeRows", () => {
  type Node = { id: string; children?: Node[] };
  const tree: Node[] = [
    { id: "b", children: [{ id: "b2" }, { id: "b1", children: [{ id: "b1x" }] }] },
    { id: "a" },
  ];
  const sub = (node: Node) => node.children;
  const id = (node: Node) => node.id;

  it("lists each expanded row's rows after it, with their depth", () => {
    const rows = treeRows(tree, sub, id, new Set(["b", "b1"]));
    expect(rows.map((row) => `${row.id}:${row.info.depth}`)).toEqual(["b:0", "b2:1", "b1:1", "b1x:2", "a:0"]);
    expect(rows[0]?.info).toEqual({ depth: 0, branch: true, open: true });
    expect(rows[4]?.info).toEqual({ depth: 0, branch: false, open: false });
  });

  it("keeps a closed row's rows out and orders every level", () => {
    const order = (level: readonly Node[]) => [...level].sort((x, y) => x.id.localeCompare(y.id));
    expect(treeRows(tree, sub, id, new Set(["b"]), order).map((row) => row.id)).toEqual([
      "a",
      "b",
      "b1",
      "b2",
    ]);
  });

  it("counts the rows on every level", () => {
    expect(countTreeRows(tree, sub)).toBe(5);
  });
});
