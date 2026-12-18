import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DebtItem } from "../lib/debt";
import { DebtList } from "./debt-list";

const now = new Date(2026, 11, 7);
const items: DebtItem[] = [
  {
    id: "e1",
    title: "Emlak 1. taksit",
    category: "Emlak Vergisi",
    amount: 1000,
    penalty: 45,
    due: new Date(2026, 10, 30),
  },
  { id: "e2", title: "Emlak 2. taksit", category: "Emlak Vergisi", amount: 1000, due: new Date(2026, 11, 7) },
  { id: "s1", title: "Su Kasım", category: "Su", amount: 250.5, due: new Date(2026, 11, 20) },
  { id: "s0", title: "Su Ekim", category: "Su", amount: 200, due: new Date(2026, 10, 20), paid: true },
];
const nothing = () => {};
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/ /g, " ");

describe("DebtList", () => {
  it("groups items and says how late they are", () => {
    const t = text(
      renderToStaticMarkup(<DebtList items={items} value={[]} onValueChange={nothing} now={now} />),
    );
    expect(t).toContain("Emlak Vergisi");
    expect(t).toContain("7 gün gecikti");
    expect(t).toContain("Son gün bugün");
    expect(t).toContain("Gecikme zammı ₺45,00");
    expect(t).toContain("Ödendi");
    expect(t).toContain("Gecikenleri seç (1)");
    expect(t).toContain("Kalem seçilmedi");
  });

  it("sums the picked items and gives them to the actions", () => {
    const html = renderToStaticMarkup(
      <DebtList
        items={items}
        value={["e1", "s1"]}
        onValueChange={nothing}
        now={now}
        actions={(totals) => <button type="button">Öde {totals.count}</button>}
      />,
    );
    const t = text(html);
    expect(t).toContain("2 kalem seçildi");
    expect(t).toContain("Toplam ₺1.295,50");
    expect(t).toContain("Ana para ₺1.250,50 · Gecikme zammı ₺45,00");
    expect(t).toContain("Öde 2");
    expect(html).toContain('data-state="picked"');
  });

  it("has no check box for a paid item", () => {
    const html = renderToStaticMarkup(
      <DebtList items={items.slice(3, 4)} value={[]} onValueChange={nothing} now={now} />,
    );
    expect(html.match(/role="checkbox"/g)).toHaveLength(1); // only "Tümünü seç", disabled
    expect(html).toContain("disabled");
  });
});
