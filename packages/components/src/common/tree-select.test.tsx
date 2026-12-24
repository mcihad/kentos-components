import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TreeSelect, type TreeSelectProps, treeChoices } from "./tree-select";
import type { TreeNode } from "./tree-view";

const accounts: TreeNode[] = [
  {
    id: "102",
    label: "Banka hesabı",
    code: "102",
    children: [
      { id: "102.01", label: "Vadesiz mevduat", code: "102.01" },
      { id: "102.02", label: "Vadeli mevduat", code: "102.02", disabled: true },
    ],
  },
  { id: "100", label: "Kasa hesabı", code: "100" },
  { id: "140", label: "Kişilerden alacaklar", code: "140", hasChildren: true },
];

const field = (props: Partial<TreeSelectProps> = {}) =>
  renderToStaticMarkup(
    <TreeSelect
      nodes={accounts}
      value={null}
      onValueChange={() => {}}
      mobile={false}
      id="hesap"
      {...props}
    />,
  );

describe("TreeSelect", () => {
  it("shows the name and the code of its choice, and where it stands", () => {
    const html = field({ value: "102.01" });
    expect(html).toMatch(/id="hesap"[^>]*aria-haspopup="dialog"/);
    expect(html).toContain(">Vadesiz mevduat</span>");
    expect(html).toContain(">102.01</span>");
    expect(html).toContain('title="Banka hesabı › Vadesiz mevduat"');
  });

  it("shows the placeholder without a choice, and what it is told where the tree does not have the choice", () => {
    expect(field({ placeholder: "Hesap seçin" })).toContain(">Hesap seçin</span>");
    expect(field({ value: "140.03", valueText: "Gelirlerden alacaklar" })).toContain(
      ">Gelirlerden alacaklar<",
    );
    // Never the placeholder: a value is there.
    expect(field({ value: "140.03" })).toContain(">140.03</span>");
  });

  it("offers to empty the field only when asked and when there is something to empty", () => {
    expect(field({ value: "100" })).not.toContain("Seçimi temizle");
    expect(field({ value: "100", clearable: true })).toContain('aria-label="Seçimi temizle"');
    expect(field({ clearable: true })).not.toContain("Seçimi temizle");
    expect(field({ value: "100", clearable: true, disabled: true })).not.toContain("Seçimi temizle");
  });
});

describe("treeChoices", () => {
  const choices = (query: string, leavesOnly?: boolean) =>
    treeChoices(accounts, query, leavesOnly).map((node) => node.id);

  it("is what Enter in the search can mean", () => {
    expect(choices("vadesiz")).toEqual(["102.01"]);
    expect(choices("102")).toEqual(["102"]);
    expect(choices("hesabı")).toEqual(["102", "100"]);
    expect(choices("")).toEqual([]);
  });

  it("goes down to what can be chosen", () => {
    expect(choices("banka", true)).toEqual(["102.01"]);
    expect(choices("vadeli")).toEqual([]);
    // What is below has not loaded, so there is nothing to choose yet.
    expect(choices("kişilerden", true)).toEqual([]);
  });
});
