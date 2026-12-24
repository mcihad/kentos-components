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

const fields = [
  field("gun", "date", "2026-03-01"),
  field("saat", "time", "09:30"),
  field("mesai", "timeRange", { from: "08:00", to: "17:00" }),
  field("kesim", "dateTime", "2026-03-01T09:30"),
  field("donem", "dateRange", { from: "2026-03-01", to: "2026-03-31" }),
];

/** What the pickers show, from top to bottom: the texts in the boxes, and those on the buttons. */
function shown(pending?: FormValues) {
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
    boxes: [...html.matchAll(/<input[^>]*>/g)].map(([input]) => input.match(/ value="([^"]*)"/)?.[1] ?? ""),
    buttons: [...html.matchAll(/<button[^>]*aria-haspopup[^>]*>(.*?)<\/button>/g)]
      .map(([, inside]) => inside?.replace(/<[^>]*>/g, ""))
      .filter(Boolean),
  };
}

describe("ReportParameterForm", () => {
  it("shows what somebody typed or chose before the service has answered it, as a run takes it", () => {
    expect(shown()).toEqual({
      boxes: ["01.03.2026", "09:30", "08:00", "17:00"],
      buttons: ["1 Mar 2026", "09:30", "1 – 31 Mar 2026"],
    });
    const edits = {
      gun: "2026-03-05",
      mesai: { from: "07:00", to: "17:00" },
      kesim: "2026-03-05T07:00",
      donem: { from: "2026-03-05", to: "2026-03-07" },
    };
    expect(shown(edits)).toEqual({
      boxes: ["05.03.2026", "09:30", "07:00", "17:00"],
      buttons: ["5 Mar 2026", "07:00", "5 – 7 Mar 2026"],
    });
  });

  it("shows an emptied field empty", () => {
    expect(shown({ gun: null, saat: null, mesai: null }).boxes).toEqual(["", "", "", ""]);
  });
});
