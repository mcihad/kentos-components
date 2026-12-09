import { describe, expect, it } from "vitest";
import { type DebtItem, debtGroups, debtTotals, lateFee, overdueDebts, toggleDebt } from "./debt";

const items: DebtItem[] = [
  {
    id: "e1",
    title: "1. taksit",
    category: "Emlak",
    amount: 1200.1,
    penalty: 54.2,
    due: new Date(2026, 4, 31),
  },
  { id: "e2", title: "2. taksit", category: "Emlak", amount: 1200.1, due: new Date(2026, 10, 30) },
  { id: "c1", title: "ÇTV", category: "ÇTV", amount: 0.2, penalty: 0.1, due: new Date(2026, 4, 31) },
  { id: "e0", title: "Eski", category: "Emlak", amount: 500, due: new Date(2025, 10, 30), paid: true },
];

describe("debtTotals", () => {
  it("adds up in kuruş and skips paid items", () => {
    expect(debtTotals(items, ["e1", "c1", "e0"])).toEqual({
      count: 2,
      amount: 1200.3,
      penalty: 54.3,
      total: 1254.6,
    });
    expect(debtTotals(items, [])).toEqual({ count: 0, amount: 0, penalty: 0, total: 0 });
  });
});

describe("debtGroups", () => {
  it("groups by category in order of first appearance", () => {
    expect(debtGroups(items).map(([c, list]) => [c, list.map((i) => i.id)])).toEqual([
      ["Emlak", ["e1", "e2", "e0"]],
      ["ÇTV", ["c1"]],
    ]);
  });
});

describe("toggleDebt", () => {
  it("picks one item freely", () => {
    expect(toggleDebt(items, [], "e2")).toEqual(["e2"]);
    expect(toggleDebt(items, ["e2"], "e2")).toEqual([]);
    expect(toggleDebt(items, [], "e0")).toEqual([]);
  });

  it("keeps a category oldest first when sequential", () => {
    expect(toggleDebt(items, [], "e2", { sequential: true })).toEqual(["e1", "e2"]);
    expect(toggleDebt(items, ["e1", "e2", "c1"], "e1", { sequential: true })).toEqual(["c1"]);
    expect(toggleDebt(items, ["c1"], "e1", { sequential: true })).toEqual(["e1", "c1"]);
  });
});

describe("overdueDebts", () => {
  it("lists unpaid items past their due date", () => {
    expect(overdueDebts(items, new Date(2026, 11, 1)).map((i) => i.id)).toEqual(["e1", "e2", "c1"]);
    expect(overdueDebts(items, new Date(2026, 10, 30)).map((i) => i.id)).toEqual(["e1", "c1"]);
  });
});

describe("lateFee", () => {
  it("charges whole months and a thirtieth per extra day", () => {
    expect(lateFee(1000, new Date(2026, 4, 31), 0.045, new Date(2026, 4, 31))).toBe(0);
    expect(lateFee(1000, new Date(2026, 0, 15), 0.045, new Date(2026, 0, 25))).toBe(15); // 10 days
    expect(lateFee(1000, new Date(2026, 0, 15), 0.045, new Date(2026, 2, 15))).toBe(90); // 2 months
    expect(lateFee(1000, new Date(2026, 0, 15), 0.045, new Date(2026, 2, 20))).toBe(97.5); // 2 months 5 days
  });
});
