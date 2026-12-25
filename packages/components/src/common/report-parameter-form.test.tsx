import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { EditorKind, FormFieldDto, FormValues, ReportViewerApi, WireValue } from "../lib/report";
import { TooltipProvider } from "../ui/tooltip";
import { ReportParameterForm, type ReportParameterFormState } from "./report-parameter-form";

const noop = () => {};

const field = (name: string, editor: EditorKind, value: WireValue): FormFieldDto => ({
  name,
  caption: name,
  editor,
  value,
  valueType: "text",
  typeChip: "",
  isMultiValue: false,
  isRange: editor === "timeRange" || editor === "dateRange",
  isRequired: false,
  columnSpan: 1,
  order: 0,
  dependsOn: [],
  dependents: [],
  visible: true,
  enabled: true,
  dirty: false,
  state: "normal",
  hasOptions: false,
  supportsSearch: false,
  supportsPaging: false,
  pageSize: 0,
  errors: [],
});

const days = [
  field("gun", "date", "2026-03-01"),
  field("saat", "time", "09:30"),
  field("mesai", "timeRange", { from: "08:00", to: "17:00" }),
  field("kesim", "dateTime", "2026-03-01T09:30"),
  field("donem", "dateRange", { from: "2026-03-01", to: "2026-03-31" }),
];

const channels = ["Vezne", "Banka", "e-Belediye"].map((display) => ({
  value: display.toLowerCase(),
  display,
  isDisabled: false,
}));
const named = (caption: string) => ({ from: "", to: "", caption });
const others = [
  { ...field("kanal", "checkList", ["vezne"]), options: channels },
  { ...field("sube", "multiSelect", ["vezne"]), options: channels },
  { ...field("yer", "select", "vezne"), options: channels },
  { ...field("gelir", "multiTreePicker", ["vezne"]), options: channels },
  { ...field("mukellef", "multiEntityPicker", ["vezne"]), options: channels },
  { ...field("ay", "month", { from: "2026-03-01" }), rangeText: named("Mart 2026") },
  { ...field("ceyrek", "quarter", { from: "2026-01-01" }), rangeText: named("2026 1. çeyrek") },
  { ...field("yil", "year", { from: "2026-01-01" }), rangeText: named("2026 yılı") },
  { ...field("tutar", "numberRange", { from: 1000, to: 2000 }), rangeText: { from: "1.000", to: "2.000" } },
  { ...field("not", "text", "abc"), text: "ABC" },
  field("ucret", "currency", 5),
  field("acik", "boolean", false),
];

/** What the pickers show, from top to bottom: the texts in the boxes, those on the buttons, and which boxes are ticked. */
function shown(pending?: FormValues, fields = days) {
  const state: ReportParameterFormState = {
    api: {} as ReportViewerApi,
    code: "GELIR-01",
    form: {
      code: "GELIR-01",
      name: "Gelir",
      isEmpty: false,
      sections: [],
      fields,
      valid: true,
      errors: [],
      formats: [],
      values: {},
    },
    values: {},
    getValues: () => ({}),
    loading: false,
    applying: pending !== undefined,
    error: null,
    showErrors: false,
    pending,
    commit: noop,
    applyPreset: noop,
    apply: noop,
    reset: noop,
    reveal: noop,
    reload: noop,
    settle: async () => null,
  };
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <ReportParameterForm state={state} mobile={false} />
    </TooltipProvider>,
  );
  return {
    boxes: [...html.matchAll(/<input (?![^>]*type="checkbox")[^>]*>/g)].map(
      ([input]) => input.match(/ value="([^"]*)"/)?.[1] ?? "",
    ),
    buttons: [...html.matchAll(/<button[^>]*aria-haspopup[^>]*>(.*?)<\/button>/g)]
      .map(([, inside]) => inside?.replace(/<[^>]*>/g, ""))
      .filter(Boolean),
    ticks: [...html.matchAll(/role="(?:checkbox|switch)" aria-checked="(\w+)"/g)].map(
      ([, on]) => on === "true",
    ),
  };
}

describe("ReportParameterForm", () => {
  it("shows what somebody typed or chose before the service has answered it, as a run takes it", () => {
    expect(shown()).toMatchObject({
      boxes: ["01.03.2026", "09:30", "08:00", "17:00"],
      buttons: ["1 Mar 2026", "09:30", "1 – 31 Mar 2026"],
    });
    const edits = {
      gun: "2026-03-05",
      mesai: { from: "07:00", to: "17:00" },
      kesim: "2026-03-05T07:00",
      donem: { from: "2026-03-05", to: "2026-03-07" },
    };
    expect(shown(edits)).toMatchObject({
      boxes: ["05.03.2026", "09:30", "07:00", "17:00"],
      buttons: ["5 Mar 2026", "07:00", "5 – 7 Mar 2026"],
    });
  });

  it("shows an emptied field empty", () => {
    expect(shown({ gun: null, saat: null, mesai: null }).boxes).toEqual(["", "", "", ""]);
  });

  it("does so for every other field, and leaves out the texts that the service gave the value before", () => {
    const before = shown(undefined, others);
    expect(before.boxes).toEqual(["1.000", "2.000", "ABC", "5,00"]);
    expect(before.ticks).toEqual([true, false, false, false]);
    expect(before.buttons).toEqual([
      "Vezne",
      "Vezne",
      "Vezne",
      "Vezne",
      "Mart 2026",
      "2026 1. çeyrek",
      "2026 yılı",
    ]);
    const edits = {
      kanal: ["vezne", "banka"],
      sube: ["vezne", "banka"],
      yer: "banka",
      gelir: ["banka"],
      mukellef: ["banka"],
      ay: "2026-04",
      ceyrek: "2026-Q2",
      yil: "2027",
      tutar: { from: "1500", to: null },
      not: "abcd",
      ucret: 7.5,
      acik: true,
    };
    const after = shown(edits, others);
    expect(after.boxes).toEqual(["1500", "", "abcd", "7,50"]);
    expect(after.ticks).toEqual([true, true, false, true]);
    expect(after.buttons).toEqual([
      "Vezne, Banka",
      "Banka",
      "Banka",
      "Banka",
      "Nisan 2026",
      "Ç2 2026",
      "2027",
    ]);
  });
});
