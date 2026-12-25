import { cloneElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { memoryKeyValueSource } from "../lib/key-value";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { TooltipProvider } from "../ui/tooltip";
import { AssigneePicker } from "./assignee-picker";
import { CodeEditor } from "./code-editor";
import { CodeField } from "./code-field";
import { ColorPicker } from "./color-picker";
import { Combobox, MultiSelect, MultiSelectButton } from "./combobox";
import { CurrencyInput } from "./currency-input";
import { DatePicker, DateRangePicker } from "./date-picker";
import { EntityMultiSelect, EntitySelect } from "./entity-select";
import { Field } from "./field";
import { FileUpload } from "./file-upload";
import { ForeignSelect } from "./foreign-select";
import { IbanInput } from "./iban-input";
import { ButtonInput, NumberInput, PasswordInput, SearchInput } from "./input-group";
import { KeyValueSelect } from "./key-value-select";
import { MarkdownEditor } from "./markdown-editor";
import { MonthPicker, YearPicker } from "./month-picker";
import { OtpInput } from "./otp-input";
import { ParcelInput } from "./parcel-input";
import { PhoneInput } from "./phone-input";
import { PlateInput } from "./plate-input";
import { SignaturePad } from "./signature-pad";
import { TagColorPicker } from "./tag-color-picker";
import { TagInput } from "./tag-input";
import { TcknInput } from "./tckn-input";
import { TimePicker } from "./time-picker";
import { TreeSelect } from "./tree-select";
import { VknInput } from "./vkn-input";

const none = () => {};
type Unit = { id: string; name: string };
const units: Unit[] = [{ id: "12", name: "Fen İşleri" }];
const records = {
  rows: units,
  columns: [{ id: "name", header: "Birim", value: (unit: Unit) => unit.name }],
  getRowId: (unit: Unit) => unit.id,
  getLabel: (unit: Unit) => unit.name,
};
const options = [{ value: "gorukle", label: "Görükle" }];
const lists = memoryKeyValueSource([{ category: "tip", key: "KG", label: "Kilogram" }]);

// Every control of the kit that can be the only child of a Field.
const controls: Record<string, ReactElement> = {
  Input: <Input />,
  Textarea: <Textarea />,
  SearchInput: <SearchInput value="" onValueChange={none} />,
  PasswordInput: <PasswordInput />,
  NumberInput: <NumberInput value={null} onValueChange={none} />,
  ButtonInput: <ButtonInput actions={[]} />,
  TagInput: <TagInput value={[]} onValueChange={none} />,
  OtpInput: <OtpInput value="" onValueChange={none} />,
  CodeEditor: <CodeEditor value="" onValueChange={none} />,
  CodeField: <CodeField value="" onValueChange={none} />,
  MarkdownEditor: <MarkdownEditor value="" onValueChange={none} />,
  CurrencyInput: <CurrencyInput value={null} onValueChange={none} />,
  Combobox: <Combobox options={options} value={null} onValueChange={none} />,
  MultiSelect: <MultiSelect options={options} value={["gorukle"]} onValueChange={none} />,
  TreeSelect: <TreeSelect nodes={[]} value={null} onValueChange={none} />,
  KeyValueSelect: <KeyValueSelect source={lists} category="tip" value={null} onValueChange={none} />,
  EntitySelect: <EntitySelect {...records} value={null} onValueChange={none} />,
  EntityMultiSelect: <EntityMultiSelect {...records} value={[]} onValueChange={none} />,
  ForeignSelect: <ForeignSelect {...records} getKey={(unit) => unit.id} value={null} onValueChange={none} />,
  AssigneePicker: <AssigneePicker units={[]} value={[]} onValueChange={none} />,
  "AssigneePicker of one": <AssigneePicker units={[]} value={[]} onValueChange={none} multiple={false} />,
  ColorPicker: <ColorPicker value={null} onValueChange={none} />,
  DatePicker: <DatePicker value={null} onValueChange={none} />,
  "DatePicker that is typed": <DatePicker editable value={null} onValueChange={none} />,
  DateRangePicker: <DateRangePicker value={{ from: null, to: null }} onValueChange={none} />,
  MonthPicker: <MonthPicker value={null} onValueChange={none} />,
  YearPicker: <YearPicker value={null} onValueChange={none} />,
  TimePicker: <TimePicker value={null} onValueChange={none} />,
  "TimePicker that is typed": <TimePicker editable value={null} onValueChange={none} />,
  TcknInput: <TcknInput value="" onValueChange={none} />,
  VknInput: <VknInput value="" onValueChange={none} />,
  PhoneInput: <PhoneInput value="" onValueChange={none} />,
  PlateInput: <PlateInput value="" onValueChange={none} />,
  IbanInput: <IbanInput value="" onValueChange={none} />,
  FileUpload: <FileUpload />,
};
// Those of several parts, or with a name of their own: the message is that of the whole.
const wholes: Record<string, ReactElement> = {
  ParcelInput: <ParcelInput value={{ ada: "", parsel: "" }} onValueChange={none} />,
  SignaturePad: <SignaturePad aria-label="İmza" />,
  TagColorPicker: <TagColorPicker value={null} onValueChange={none} />,
};
const draw = (control: ReactElement) => {
  const html = renderToStaticMarkup(
    <TooltipProvider>
      <Field label="Alan" error="Bu alan zorunlu.">
        {control}
      </Field>
    </TooltipProvider>,
  );
  return { html, message: html.match(/<p id="([^"]+)" role="alert"[^>]*>Bu alan zorunlu/)?.[1] ?? "none" };
};

const attribute = (tag: string, name: string) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
/** The element that the label of the field names. */
const labelled = (html: string) => {
  const id = html.match(/<label[^>]* for="([^"]+)"/)?.[1];
  return html.match(new RegExp(`<[a-z]+[^>]* id="${id}"[^>]*>`))?.[0] ?? "";
};
/** What `lib/form-state` reads to open a form where something is still missing. */
const isEmpty = (tag: string) =>
  /^<(input|textarea) /.test(tag)
    ? !attribute(tag, "value") && !tag.includes(" data-filled")
    : tag.includes(" data-placeholder");

describe("a control in a Field", () => {
  for (const [name, control] of Object.entries(controls)) {
    it(`${name} is called by the label, and says what is wrong with it`, () => {
      const { html, message } = draw(control);
      const tag = labelled(html);
      expect(tag, "an element has the id that the label names").not.toBe("");
      expect(attribute(tag, "aria-describedby")?.split(" ") ?? [], "aria-describedby").toContain(message);
      expect(attribute(tag, "aria-invalid"), "aria-invalid").toBe("true");
      // A name of its own would stand in the way of the label.
      expect(attribute(tag, "aria-label"), "aria-label").toBeUndefined();
    });
  }
  it("says in the page whether something is in it", () => {
    const filled = Object.entries(controls)
      .filter(([, control]) => !isEmpty(labelled(draw(control).html)))
      .map(([name]) => name);
    // Every other one in the list is empty.
    expect(filled).toEqual(["MultiSelect"]);
    expect(isEmpty(labelled(draw(<TagInput value={["çatı"]} onValueChange={none} />).html))).toBe(false);
    expect(isEmpty(labelled(draw(<DatePicker value={new Date()} onValueChange={none} />).html))).toBe(false);
  });
  for (const [name, control] of Object.entries(wholes)) {
    it(`${name} says what is wrong with it`, () => {
      const { html, message } = draw(control);
      expect(html).toMatch(new RegExp(` aria-describedby="[^"]*${message}`));
      expect(html).toContain(' aria-invalid="true"');
    });
  }

  it("marks both parts of a ParcelInput, whose frame turns red by them", () => {
    const { html } = draw(<ParcelInput value={{ ada: "", parsel: "" }} onValueChange={none} />);
    expect(html.match(/<input[^>]* aria-invalid="true"/g)).toHaveLength(2);
  });
});

// It says how wide a control is in a row of fields or filters, which knows nothing of a box inside it.
describe("the class that a control is given", () => {
  // It has a name of its own, for a row of filters: it is no control of a Field.
  const filters = {
    MultiSelectButton: <MultiSelectButton label="Birim" options={options} value={[]} onValueChange={none} />,
  };
  for (const [name, control] of Object.entries({ ...controls, ...wholes, ...filters })) {
    it(`${name} has it on its outermost element`, () => {
      const html = renderToStaticMarkup(
        <TooltipProvider>
          {cloneElement(control as ReactElement<{ className?: string }>, { className: "md:w-60" })}
        </TooltipProvider>,
      );
      expect(html.match(/^<[^>]*>/)?.[0]).toMatch(/ class="[^"]*md:w-60/);
    });
  }
});
