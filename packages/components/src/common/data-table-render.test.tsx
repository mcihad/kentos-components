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

  it("reads out the column of the actions that stands without a header", () => {
    const actions: DataColumn<Row> = { id: "actions", header: "", mobile: "actions", cell: () => "…" };
    expect(html({ columns: [...columns, actions] })).toContain('<span class="sr-only">İşlemler</span>');
    expect(html()).not.toContain("İşlemler");
  });

  it("lets a branch on a phone say whether it stands open, when a tap on it opens it", () => {
    const [folder, file] = rows as [Row, Row];
    const tree = {
      mobile: true,
      rows: [folder],
      getSubRows: (row: Row) => (row === folder ? [file] : undefined),
      expanded: [folder.id],
      onRowClick: () => {},
    };
    const opener = (table: string) =>
      [...table.matchAll(/<button[^>]*data-row-open=""[^>]*>/g)].map(([tag]) => tag);
    const [branch, leaf] = opener(html({ ...tree, togglesBranches: true }));
    expect(branch).toContain('aria-expanded="true"');
    expect(leaf).not.toContain("aria-expanded");
    // Without it a branch opens as any row does, and its toggle alone says so.
    expect(opener(html(tree))[0]).not.toContain("aria-expanded");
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

  it("leaves the indicator column out when it would hold nothing", () => {
    expect(html({ columns: columns.slice(0, 1) })).not.toContain('data-slot="data-table-indicator"');
    expect(html({ columns: columns.slice(0, 1), onRowClick: () => {} })).toContain(
      'data-slot="data-table-indicator"',
    );
  });

  it("keeps the indicator column with flush only for the column chooser, which never stands in a row of its own", () => {
    const fixed = columns.map((column) => ({ ...column, hideable: false }));
    expect(html({ flush: true, columns: fixed, onRowClick: () => {} })).not.toContain(
      'data-slot="data-table-indicator"',
    );
    const table = html({ flush: true });
    expect(table).toContain('data-slot="data-table-indicator"');
    expect(table).not.toContain("border-b px-(--cell-edge) py-2.5");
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

  it("draws a tree as an outline: a line between its top rows only, and dots to what the second column says", () => {
    type Entry = { id: string; name: string; asks: string; below?: Entry[] };
    const chart: Entry[] = [
      {
        id: "1",
        name: "Dönen Varlıklar",
        asks: "",
        below: [
          { id: "100", name: "Kasa", asks: "Vezne" },
          {
            id: "103",
            name: "Verilen Çekler ve Gönderme Emirleri, Vadesi Gelmeyenler",
            asks: "Banka hesabı",
          },
          { id: "106", name: "Döviz", asks: "" },
        ],
      },
      { id: "2", name: "Duran Varlıklar", asks: "" },
    ];
    const draw = (outline: boolean, mobile = false) =>
      renderToStaticMarkup(
        <DataTable
          columns={[
            { id: "name", header: "Hesap", value: (row: Entry) => row.name },
            { id: "asks", header: "Satırda sorulan", value: (row: Entry) => row.asks },
          ]}
          rows={chart}
          getRowId={(row) => row.id}
          getSubRows={(row) => row.below}
          defaultExpanded={["1"]}
          outline={outline}
          mobile={mobile}
        />,
      );
    const rowOf = (table: string, name: string) =>
      table.match(/<tr[\s\S]*?<\/tr>/g)?.find((row) => row.includes(`>${name}<`)) ?? "";
    const outline = draw(true);
    // A row keeps its line where the next one is a top row.
    expect(rowOf(outline, "Dönen Varlıklar")).toContain('data-within="true"');
    expect(rowOf(outline, "Kasa")).toContain('data-within="true"');
    expect(rowOf(outline, "Döviz")).not.toContain('data-within="true"');
    expect(rowOf(outline, "Kasa")).toContain("border-dotted");
    // After a long name too, whose cell fills its column for that.
    const long = rowOf(outline, "Verilen Çekler ve Gönderme Emirleri, Vadesi Gelmeyenler");
    expect(long).toContain("border-dotted");
    expect(long).toContain("grid-cols-[minmax(var(--cell-min,12rem),1fr)]");
    expect(rowOf(outline, "Döviz")).not.toContain("border-dotted");
    expect(draw(false)).not.toMatch(/data-within="true"|border-dotted/);
    expect(draw(true, true)).not.toContain("border-dotted");
  });

  it("counts the rows of a tree on a phone only when it should, because the closed ones are not missing", () => {
    const list = (count: boolean) =>
      renderToStaticMarkup(
        <DataTable
          columns={[{ id: "name", header: "Ad", value: (row: { id: string }) => row.id, sortable: false }]}
          rows={[{ id: "a", below: [{ id: "a1" }] }] as { id: string; below?: { id: string }[] }[]}
          getRowId={(row) => row.id}
          getSubRows={(row) => row.below}
          count={count}
          mobile
        />,
      );
    expect(list(true)).toContain("2 kayıt");
    expect(list(false)).not.toContain("2 kayıt");
  });

  it("keeps room for the text of the deepest rows on a phone", () => {
    type Node = { id: string; name: string; city: string; phone: string; children?: Node[] };
    const nest = (level: number): Node => ({
      id: String(level),
      name: `Düzey ${level}`,
      city: "",
      phone: "",
      children: level < 8 ? [nest(level + 1)] : undefined,
    });
    const list = renderToStaticMarkup(
      <DataTable
        columns={columns}
        rows={[nest(1)]}
        getRowId={(row) => row.id}
        getSubRows={(row) => row.children}
        defaultExpanded={["1", "2", "3", "4", "5", "6", "7"]}
        mobile
      />,
    );
    const deepest = list.slice(list.lastIndexOf('data-slot="data-table-tree"'));
    expect(deepest).toContain("Düzey 8");
    expect(deepest.match(/self-stretch w-4"/g)).toHaveLength(4);
    expect(deepest.match(/self-stretch w-1\.5"/g)).toHaveLength(3);
  });

  it("draws a heading above the rows of each group, and sorts the rows within it", () => {
    const people: Row[] = [
      ...rows,
      { id: "3", name: "Zeki", city: "Ankara", phone: "3" },
      { id: "4", name: "Can", city: "İzmir", phone: "4" },
    ];
    const props = {
      rows: people,
      groupOf: (row: Row) => row.city,
      columns: columns.filter((c) => c.id !== "city"),
      defaultSort: { id: "name", desc: true },
    };
    const table = html({ ...props, onRowClick: () => {} });
    // A body for each group, so its heading counts for its rows alone. It spans the columns beside the indicator.
    expect(table.match(/<tbody/g)).toHaveLength(2);
    expect(table.match(/<th scope="rowgroup" colSpan="2"/g)).toHaveLength(2);
    const order = (page: string) => page.match(/Ankara|İzmir|Ayşe|Ali|Zeki|Can(?=<)/g);
    expect(order(table)).toEqual(["Ankara", "Zeki", "Ayşe", "İzmir", "Can", "Ali"]);

    const phone = html({ ...props, mobile: true });
    expect(order(phone)).toEqual(["Ankara", "Zeki", "Ayşe", "İzmir", "Can", "Ali"]);
    expect(phone.match(/role="group" aria-labelledby/g)).toHaveLength(2);

    // A page that begins within a group names it again, and a table without rows has no heading.
    expect(order(html({ ...props, pageSize: 1 }))).toEqual(["Ankara", "Zeki"]);
    expect(html({ ...props, rows: [] })).not.toContain("data-table-group");
    // Tree rows stand below their parents instead.
    expect(html({ ...props, getSubRows: () => undefined })).not.toContain("data-table-group");
  });

  it("keeps a cell on one line, lets a long text give way first, and wraps only on request", () => {
    const long = "Yağmur suyu ızgarasının tıkanması nedeniyle caddede su birikmesi";
    const cells = (props: Partial<DataColumn<Row>>) =>
      html({
        columns: [columns[0] as DataColumn<Row>, { id: "city", header: "Konu", value: () => long, ...props }],
        rows: rows.slice(0, 1),
      }).match(/<td[^>]*>.*?<\/td>/g) ?? [];
    const [, name, subject] = cells({});
    expect(name).toMatch(/class="[^"]*\btruncate\b/);
    const givesWay = "minmax(var(--cell-min,12rem),max-content)";
    expect(name).not.toContain(givesWay);
    expect(subject).toContain(givesWay);
    expect(subject).toContain(`<div class="truncate">${long}</div>`);
    expect(subject).not.toContain("--cell-min:");
    const [, , wider] = cells({ minWidth: "18rem" });
    expect(wider).toContain("--cell-min:18rem");
    // What is long depends on the room of the column: a name of 23 letters does not fit into 8rem, and one of 30 into 18rem.
    const name23 = "Büro mefruşatı alımları";
    const [, , narrow] = cells({ value: () => name23, minWidth: "8rem" });
    expect(narrow).toContain(givesWay);
    const [, , usual] = cells({ value: () => name23 });
    expect(usual).not.toContain(givesWay);
    const [, , fitting] = cells({ value: () => "Zirai malzeme ve ilaç alımları", minWidth: "18rem" });
    expect(fitting).not.toContain(givesWay);
    // A word that cannot be cut between two others, such as an address, keeps its room.
    const [, , address] = cells({ value: () => "ayse.yilmazoglu@example.com", minWidth: "8rem" });
    expect(address).not.toContain(givesWay);
    const [, , wrapped] = cells({ wrap: true });
    expect(wrapped).not.toContain("truncate");
    // Buttons are never cut.
    const [, , buttons] = cells({
      value: undefined,
      mobile: "actions",
      cell: () => <button type="button">Bildir</button>,
    });
    expect(buttons).toContain("whitespace-nowrap");
    expect(buttons).not.toContain("truncate");
  });

  it("saves its records from the footer, except where there is nothing to save", () => {
    const button = 'data-slot="table-export"';
    expect(html()).toContain(button);
    expect(html()).toContain("Dışa aktar</button>");
    expect(html({ mobile: true })).toContain("Dışa aktar</button>");
    expect(html({ exportable: false })).not.toContain(button);
    expect(html({ rows: [] })).not.toContain(button);
    expect(html({ loading: true })).not.toContain(button);
    expect(html({ error: "Yüklenemedi" })).not.toContain(button);
    // Columns without a value leave nothing for a file.
    const bare = columns.map((column) => ({ ...column, exportValue: null }));
    expect(html({ columns: bare })).not.toContain(button);
    // Beside a pager a phone has room for the icon only.
    const pagination = { page: 1, pageSize: 2, total: 9, onPageChange: () => {} };
    expect(html({ mobile: true, manual: true, pagination })).toContain('aria-label="Dışa aktar"');
    expect(html({ manual: true, pagination })).toContain("Dışa aktar</button>");
  });

  it("cuts a text of a phone's row after two lines only where the row opens its record", () => {
    const cut = (props: Parameters<typeof html>[0]) =>
      html({ mobile: true, ...props }).match(/line-clamp-2/g)?.length ?? 0;
    expect(cut({})).toBe(0);
    // The city and the phone of both rows, never the name.
    expect(cut({ onRowClick: () => {} })).toBe(4);
    expect(cut({ onRowClick: () => {}, columns: columns.map((c) => ({ ...c, wrap: true })) })).toBe(0);
  });

  it("keeps the footer of a phone to one line: the arrows with the page, whatever the numbers", () => {
    const pagination = { page: 50, pageSize: 25, total: 12_500, onPageChange: () => {} };
    const phone = html({ mobile: true, manual: true, pagination });
    expect(phone).toContain('<span class="sr-only">Sayfa </span>50 / 500');
    // The bar above the rows counts them.
    expect(phone).not.toContain("1.226–1.250");
    expect(phone).toContain("12.500 kişi");
    expect(html({ manual: true, pagination })).toContain("1.226–1.250");
    // One page has no arrows, so the count stands there.
    expect(html({ mobile: true, manual: true, pagination: { ...pagination, page: 1, total: 2 } })).toContain(
      "1–2",
    );
  });

  it("says nothing about the number of records while they load, or when there are none", () => {
    const pagination = { page: 1, pageSize: 25, total: 0, onPageChange: () => {} };
    expect(html({ manual: true, pagination, rows: [], loading: true })).not.toContain("Kayıt yok");
    const empty = html({ manual: true, pagination, rows: [] });
    expect(empty.match(/Kayıt yok/g)).toHaveLength(1);
  });

  it("puts the labelled chooser back in the toolbar without the indicator column", () => {
    const table = html({ indicator: false });
    expect(table).not.toContain('data-slot="data-table-indicator"');
    expect(table).toContain("Sütunlar</button>");
  });
});

describe("the checked rows of a DataTable", () => {
  const boxes = (table: string) =>
    [...table.matchAll(/<button[^>]*role="checkbox"[^>]*>/g)].map(([tag]) => ({
      state: tag.match(/aria-checked="([^"]*)"/)?.[1],
      label: tag.match(/aria-label="([^"]*)"/)?.[1],
      named: tag.match(/aria-labelledby="([^"]*)"/)?.[1],
      disabled: / disabled=""/.test(tag),
    }));

  it("puts a box before every row, called by the row, and one for all of them", () => {
    expect(boxes(html())).toHaveLength(0);
    const table = html({ checkable: true, defaultChecked: ["2"] });
    const [all, first, second] = boxes(table);
    expect(all).toMatchObject({ label: "Tümünü seç", state: "mixed" });
    expect([first?.state, second?.state]).toEqual(["false", "true"]);
    for (const [box, name] of [
      [first, "Ayşe"],
      [second, "Ali"],
    ] as const)
      expect(table).toMatch(new RegExp(`id="${box?.named}"[^>]*>(<[^>]*>)*${name}`));
    expect(boxes(html({ checkable: true, checked: ["1", "2"] }))[0]?.state).toBe("true");
    expect(boxes(html({ checkable: true }))[0]?.state).toBe("false");
  });

  it("locks the box of a row that cannot be checked, and leaves it out of all", () => {
    const [all, first, second] = boxes(html({ checkable: (row) => row.id === "1", checked: ["1"] }));
    expect(all).toMatchObject({ state: "true", disabled: false });
    expect([first?.disabled, second?.disabled]).toEqual([false, true]);
    expect(boxes(html({ checkable: () => false }))[0]).toMatchObject({ state: "false", disabled: true });
  });

  it("shows what can be done only while rows are checked, and says how many are out of sight", () => {
    const bulk = { checkable: true, bulkActions: <button type="button">Onayla</button> };
    expect(html(bulk)).not.toContain("Onayla");
    const some = html({ ...bulk, checked: ["1"] });
    expect(some).toContain("1 kişi seçildi");
    expect(some).toContain("Onayla");
    expect(some).not.toContain("görünmüyor");
    expect(html({ ...bulk, checked: ["1", "7", "8"] })).toContain("2 tanesi görünmüyor");
  });

  it("offers the rest of a list in pages, and calls the box above the rows by its page", () => {
    const paged = html({ checkable: true, checked: ["1"], pageSize: 1 });
    expect(boxes(paged)[0]).toMatchObject({ label: "Bu sayfadakileri seç", state: "true" });
    expect(paged).toContain("Tümünü seç (2)");
    expect(html({ checkable: true, checked: ["1"] })).not.toContain("Tümünü seç (2)");
    expect(html({ checkable: true, checked: ["1", "2"], pageSize: 1 })).not.toContain("Tümünü seç (2)");
  });

  it("offers the rows of a tree that are not on the screen, on other pages and in closed branches", () => {
    const getSubRows = (row: Row) => (row.id === "2" ? [{ ...row, id: "2a" }] : undefined);
    const tree = { checkable: true, checked: ["1"], getSubRows };
    expect(html({ ...tree, pageSize: 1 })).toContain("Tümünü seç (3)");
    expect(html(tree)).toContain("Tümünü seç (3)");
    expect(html({ ...tree, defaultExpanded: ["2"] })).not.toContain("Tümünü seç (3)");
    // What a server has below them is not known.
    expect(html({ ...tree, manual: true })).not.toContain("Tümünü seç (");
  });

  it("calls the box of a branch by its row, without the toggle that stands before it", () => {
    const getSubRows = (row: Row) => (row.id === "1" ? [{ ...row, id: "1a" }] : undefined);
    const table = html({ checkable: true, getSubRows });
    const [, branch] = boxes(table);
    const named = table.split(`id="${branch?.named}"`);
    expect(named).toHaveLength(2);
    expect(named[1]).toMatch(/^[^>]*>(<[^>]*>)*Ayşe/);
  });

  it("never calls the rows on the screen all of them, where the list goes on", () => {
    const all = (props: Parameters<typeof html>[0]) => boxes(html({ checkable: true, ...props }))[0]?.label;
    const page = { page: 1, pageSize: 2, onPageChange: () => {} };
    expect(all({ manual: true })).toBe("Tümünü seç");
    expect(all({ manual: true, onLoadMore: () => {} })).toBe("Görünenleri seç");
    expect(all({ manual: true, pagination: { ...page, total: 9 } })).toBe("Bu sayfadakileri seç");
    expect(all({ manual: true, pagination: { ...page, total: 2 } })).toBe("Tümünü seç");
    // A phone has no pages of its own: a button adds rows.
    expect(all({ pageSize: 1, mobile: true })).toBe("Görünenleri seç");
    // The rows below a closed one are not there.
    const getSubRows = (row: Row) => (row.id === "1" ? [{ ...row, id: "1a" }] : undefined);
    expect(all({ getSubRows })).toBe("Görünenleri seç");
    expect(all({ getSubRows, defaultExpanded: ["1"] })).toBe("Tümünü seç");
    expect(all({ getSubRows, defaultExpanded: ["1"], manual: true })).toBe("Görünenleri seç");
  });

  it("has the place where the count is read out before anything is checked", () => {
    const status = (props: Parameters<typeof html>[0]) =>
      html(props).match(/<p role="status"[^>]*>([^<]*)</)?.[1];
    expect(status({})).toBeUndefined();
    expect(status({ checkable: true })).toBe("");
    expect(status({ checkable: true, checked: ["1", "2"] })).toBe("2 kişi seçildi");
  });

  it("does the same in the list of a phone", () => {
    const phone = html({ checkable: true, checked: ["2"], mobile: true });
    expect(boxes(phone).map((box) => box.state)).toEqual(["mixed", "false", "true"]);
    expect(phone).toContain("1 kişi seçildi");
    expect(phone).toContain('aria-label="Seçimi temizle"');
    // The box above the rows stands beside their count, or says what it does.
    const words = / seç<\/label>/;
    expect(words.test(phone)).toBe(true);
    expect(words.test(html({ checkable: true, pageSize: 1, mobile: true }))).toBe(false);
  });
});

describe("the totals of a DataTable", () => {
  const count = { ...(columns[2] as DataColumn<Row>), total: (all: readonly Row[]) => `${all.length} hat` };
  const summed = [...columns.slice(0, 2), count];

  it("sums every row of the list, not only those of the page", () => {
    expect(html()).not.toContain("<tfoot");
    const table = html({ columns: summed, pageSize: 1 });
    expect(table).toMatch(/<tfoot.*Toplam.*2 hat.*<\/tfoot>/);
    expect(html({ columns: summed, totalLabel: "Yekûn" })).toContain("Yekûn");
    expect(html({ columns: summed, loading: true })).not.toContain("<tfoot");
    expect(html({ columns: summed, rows: [] })).not.toContain("<tfoot");
  });

  it("says when it knows only a page of a server's list, and shows the server's own sum as it is", () => {
    const paged = { manual: true, pagination: { page: 1, pageSize: 2, total: 9, onPageChange: () => {} } };
    expect(html({ ...paged, columns: summed })).toContain("Sayfa toplamı");
    const counted = html({ ...paged, columns: [...columns.slice(0, 2), { ...count, total: "9 hat" }] });
    expect(counted).toMatch(/Toplam.*9 hat/);
    expect(counted).not.toContain("Sayfa toplamı");
    // Beside the server's own sum only the other one is that of the page.
    const both = html({
      ...paged,
      columns: [columns[0] as DataColumn<Row>, { ...(columns[1] as DataColumn<Row>), total: "7 il" }, count],
    });
    expect(both).not.toContain("Sayfa toplamı");
    expect(both).toMatch(/Toplam.*7 il.*2 hat<span[^>]*>bu sayfa/);
    expect(both.match(/bu sayfa</g)).toHaveLength(1);
  });

  it("says above the sums what they begin from, and only together with them", () => {
    const opening = { label: "Önceki günlerden devreden", of: { [count.id]: "5 hat" } };
    const table = html({ columns: summed, opening });
    // The words take the room of the columns before the value, however narrow the first one is.
    expect(table).toMatch(
      /<tfoot.*data-table-opening.*colSpan="2"[^>]*><div[^>]*>Önceki günlerden devreden<.*5 hat.*data-table-total.*Toplam.*2 hat.*<\/tfoot>/i,
    );
    expect(html({ columns: summed, opening, rows: [] })).not.toContain("devreden");
    expect(html({ opening })).not.toContain("devreden");

    const phone = html({ columns: summed, opening, mobile: true });
    expect(phone).toMatch(/<dt[^>]*>Önceki günlerden devreden<\/dt><dd[^>]*>5 hat<\/dd>.*Toplam/);
  });

  it("stands under the list of a phone with the name of each column", () => {
    const phone = html({ columns: summed, mobile: true });
    expect(phone).toMatch(/data-slot="data-table-total".*Toplam.*Telefon.*2 hat/);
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

  it("lists every row where all are expanded", () => {
    const rows = treeRows(tree, sub, id, "all");
    expect(rows.map((row) => row.id)).toEqual(["b", "b2", "b1", "b1x", "a"]);
  });

  it("counts the rows on every level", () => {
    expect(countTreeRows(tree, sub)).toBe(5);
  });
});
