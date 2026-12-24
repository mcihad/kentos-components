import { describe, expect, it, vi } from "vitest";
import {
  createFormIndex,
  defaultFormView,
  type FormIndexField,
  type FormView,
  fieldPlace,
  formWindowRoom,
  formWindowSize,
  isFilled,
  nextError,
  parseFormView,
  sectionNeighbours,
  spanVariables,
  summarizeForm,
  trackSpan,
} from "./form-layout";
import { windowWidths } from "./window-frame";

const field = (id: string, over: Partial<FormIndexField> = {}): FormIndexField => ({
  id,
  label: id,
  section: "a",
  required: false,
  element: null,
  ...over,
});
const section = (id: string) => ({ id, title: id.toUpperCase(), element: null });

describe("trackSpan", () => {
  it("keeps the span where the form has all its columns", () => {
    expect(trackSpan(2, 4, 4)).toBe(2);
    expect(trackSpan(1, 3, 3)).toBe(1);
  });

  it("takes its share of fewer columns, at least one", () => {
    expect(trackSpan(2, 4, 2)).toBe(1);
    expect(trackSpan(3, 4, 2)).toBe(2);
    expect(trackSpan(1, 6, 2)).toBe(1);
    expect(trackSpan(4, 6, 3)).toBe(2);
    expect(trackSpan(6, 6, 2)).toBe(2);
  });

  it("is never wider than the form", () => {
    expect(trackSpan(6, 2, 2)).toBe(2);
    expect(trackSpan(3, 2, 3)).toBe(2);
  });

  it("fills the row for full", () => {
    expect(trackSpan("full", 4, 2)).toBe(2);
    expect(trackSpan("full", 4, 4)).toBe(4);
  });
});

describe("spanVariables", () => {
  it("names only the widths above one", () => {
    expect(spanVariables(1, 4)).toEqual({});
    expect(spanVariables(2, 4)).toEqual({ "--form-span-3": 2, "--form-span-4": 2, "--form-span-6": 2 });
  });
});

const view = (over: Partial<FormView>): FormView => ({ ...defaultFormView, ...over });

describe("formWindowRoom", () => {
  it("is the narrowest window with every column, and with the labels beside their fields", () => {
    expect(formWindowRoom(view({ columns: 2 }))).toBe(31.5);
    expect(formWindowRoom(view({ columns: 2, labels: "start" }))).toBe(49.5);
    expect(formWindowRoom(view({ columns: 3, density: "compact" }))).toBe(39.5);
  });

  it("is never wider than the window that opens for the form, up to the widest one", () => {
    for (const labels of ["top", "start", "end"] as const) {
      for (const columns of [1, 2, 3, 4] as const) {
        const chosen = view({ columns, labels });
        const opened = windowWidths[formWindowSize(chosen)];
        expect(formWindowRoom(chosen) <= opened || opened === windowWidths.xl).toBe(true);
      }
    }
  });
});

describe("formWindowSize", () => {
  it("keeps the size that suits the fields while every column has room in it", () => {
    expect(formWindowSize(view({ columns: 2 }))).toBe("md");
    expect(formWindowSize(view({ columns: 2 }), "xl")).toBe("xl");
    expect(formWindowSize(view({ columns: 1, labels: "start" }))).toBe("md");
    expect(formWindowSize(view({ columns: 3, density: "compact" }))).toBe("md");
  });

  it("takes the next one with room for the labels beside the fields and for every column", () => {
    expect(formWindowSize(view({ columns: 2, labels: "start" }))).toBe("lg");
    expect(formWindowSize(view({ columns: 2, labels: "end" }), "lg")).toBe("lg");
    expect(formWindowSize(view({ columns: 3, labels: "start" }))).toBe("xl");
    expect(formWindowSize(view({ columns: 3 }))).toBe("lg");
    expect(formWindowSize(view({ columns: 4 }))).toBe("xl");
  });

  it("stops at the widest window, whose form shows the rest on a full screen", () => {
    expect(formWindowSize(view({ columns: 4, labels: "start" }))).toBe("xl");
    expect(formWindowSize(view({ columns: 6 }), "sm")).toBe("sm");
  });

  it("gives a window of a few short fields the room for their labels alone", () => {
    expect(formWindowSize(view({ columns: 4 }), "sm")).toBe("sm");
    expect(formWindowSize(view({ columns: 4, labels: "start" }), "sm")).toBe("md");
  });
});

describe("isFilled", () => {
  it("counts zero, true and dates as values", () => {
    for (const v of [0, true, "x", new Date(), ["a"]]) expect(isFilled(v)).toBe(true);
  });

  it("does not count nothing, blanks and unticked boxes", () => {
    for (const v of [null, undefined, "", "  ", false, [], Number.NaN]) expect(isFilled(v)).toBe(false);
  });
});

describe("parseFormView", () => {
  it("keeps what it knows and falls back for the rest", () => {
    expect(parseFormView({ columns: 4, labels: "start", density: "tiny", extra: 1 })).toEqual({
      ...defaultFormView,
      columns: 4,
      labels: "start",
    });
  });

  it("survives anything", () => {
    for (const v of [null, undefined, "x", 3, []]) expect(parseFormView(v)).toEqual(defaultFormView);
  });
});

describe("summarizeForm", () => {
  const fields = [
    field("1", { required: true, filled: true }),
    field("2", { required: true, filled: false, error: "Yazın." }),
    field("3", { section: "b", required: true, filled: true }),
    field("4", { section: "b", required: true }),
    field("5", { section: null, error: "Yanlış." }),
  ];
  const summary = summarizeForm([section("a"), section("b"), section("c")], fields);

  it("counts each section", () => {
    expect(
      summary.sections.map(({ id, errors, required, filled, complete }) => [
        id,
        errors,
        required,
        filled,
        complete,
      ]),
    ).toEqual([
      ["a", 1, 2, 1, false],
      // A required field that does not say whether it is filled is not counted.
      ["b", 0, 1, 1, true],
      ["c", 0, 0, 0, false],
    ]);
  });

  it("counts the form, with the fields outside any section", () => {
    expect(summary.errors.map((f) => f.id)).toEqual(["2", "5"]);
    expect([summary.required, summary.filled]).toEqual([3, 2]);
  });

  it("walks the errors and starts over", () => {
    expect(nextError(summary, null)?.id).toBe("2");
    expect(nextError(summary, "2")?.id).toBe("5");
    expect(nextError(summary, "3")?.id).toBe("5");
    expect(nextError(summary, "5")?.id).toBe("2");
    expect(nextError(summarizeForm([], []), null)).toBeNull();
  });

  it("says where a field is", () => {
    expect(fieldPlace(summary, field("x", { group: "Statik proje" }))).toBe("A, Statik proje");
    expect(fieldPlace(summary, field("x", { section: null }))).toBe("");
  });
});

describe("sectionNeighbours", () => {
  const sections = [section("a"), section("b"), section("c")];

  it("finds the sections around one", () => {
    expect(sectionNeighbours(sections, "b")).toEqual({ index: 1, previous: "a", next: "c" });
    expect(sectionNeighbours(sections, "a")).toEqual({ index: 0, previous: null, next: "b" });
    expect(sectionNeighbours(sections, "c")).toEqual({ index: 2, previous: "b", next: null });
  });

  it("points to the first when there is none", () => {
    expect(sectionNeighbours(sections, null)).toEqual({ index: -1, previous: null, next: "a" });
  });
});

describe("createFormIndex", () => {
  it("counts a burst of reports once", async () => {
    const index = createFormIndex();
    const listener = vi.fn();
    index.subscribe(listener);
    index.putSection(section("a"));
    for (let i = 0; i < 300; i++) index.putField(field(String(i)));
    expect(index.read().fields).toHaveLength(0);
    await Promise.resolve();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(index.read().fields).toHaveLength(300);
    expect(index.read().sections[0]?.fields).toHaveLength(300);
  });

  it("gives the first message on the page until it is taken back", () => {
    const at = (place: number) =>
      ({
        place,
        compareDocumentPosition: (other: { place: number }) => (other.place > place ? 4 : 2),
      }) as unknown as HTMLElement;
    const index = createFormIndex();
    const listener = vi.fn();
    index.subscribe(listener);
    expect(index.readMessage()).toBeNull();
    const lower = { section: "b", element: at(2) };
    const upper = { section: null, element: at(1) };
    const dropLower = index.putMessage(lower);
    const dropUpper = index.putMessage(upper);
    index.flush();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(index.readMessage()).toBe(upper);
    dropUpper();
    expect(index.readMessage()).toBe(lower);
    dropLower();
    expect(index.readMessage()).toBeNull();
  });

  it("gives the same summary until something changes", () => {
    const index = createFormIndex();
    index.putField(field("1"));
    index.flush();
    const before = index.read();
    expect(index.read()).toBe(before);
    index.dropField("nothing");
    index.flush();
    expect(index.read()).toBe(before);
    index.dropField("1");
    index.flush();
    expect(index.read().fields).toEqual([]);
  });

  it("tells when another section is on screen, and only then", () => {
    const index = createFormIndex();
    const listener = vi.fn();
    const stop = index.subscribe(listener);
    index.setActive("a");
    index.setActive("a");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(index.readActive()).toBe("a");
    stop();
    index.setActive("b");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
