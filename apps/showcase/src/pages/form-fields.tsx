import { AddressPicker } from "@kentos/components/common/address-picker";
import { AssigneePicker } from "@kentos/components/common/assignee-picker";
import { CheckboxGroup } from "@kentos/components/common/checkbox-group";
import { CheckboxCard, RadioCard, RadioCardGroup, SwitchCard } from "@kentos/components/common/choice-card";
import { CodeEditor } from "@kentos/components/common/code-editor";
import { ColorPicker } from "@kentos/components/common/color-picker";
import { Combobox, MultiSelect } from "@kentos/components/common/combobox";
import { CurrencyInput } from "@kentos/components/common/currency-input";
import type { DataColumn } from "@kentos/components/common/data-table";
import { DatePicker, DateRangePicker } from "@kentos/components/common/date-picker";
import { DateTimePicker } from "@kentos/components/common/date-time-picker";
import { EntityMultiSelect, EntitySelect } from "@kentos/components/common/entity-select";
import { CheckField, Field } from "@kentos/components/common/field";
import { FileUpload, type FileUploadItem } from "@kentos/components/common/file-upload";
import { ForeignSelect } from "@kentos/components/common/foreign-select";
import { FormGroup, FormLayout } from "@kentos/components/common/form-layout";
import { FormViewOptions } from "@kentos/components/common/form-view-menu";
import { IbanInput } from "@kentos/components/common/iban-input";
import {
  ButtonInput,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  NumberInput,
  PasswordInput,
  SearchInput,
} from "@kentos/components/common/input-group";
import { KeyValueSelect } from "@kentos/components/common/key-value-select";
import { KvkkChip } from "@kentos/components/common/kvkk-chip";
import { LegalChip } from "@kentos/components/common/legal-chip";
import { MarkdownEditor } from "@kentos/components/common/markdown-editor";
import { MonthPicker, YearPicker } from "@kentos/components/common/month-picker";
import { OtpInput } from "@kentos/components/common/otp-input";
import { ParcelInput } from "@kentos/components/common/parcel-input";
import { PhoneInput } from "@kentos/components/common/phone-input";
import { PhotoCapture } from "@kentos/components/common/photo-capture";
import { PlateInput } from "@kentos/components/common/plate-input";
import { RangeInput, SliderInput } from "@kentos/components/common/range-input";
import { Rating } from "@kentos/components/common/rating";
import { Segmented } from "@kentos/components/common/segmented";
import { type SignatureData, SignaturePad } from "@kentos/components/common/signature-pad";
import { TagColorPicker } from "@kentos/components/common/tag-color-picker";
import { TagInput } from "@kentos/components/common/tag-input";
import { TcknInput } from "@kentos/components/common/tckn-input";
import { TimePicker } from "@kentos/components/common/time-picker";
import { TreeSelect } from "@kentos/components/common/tree-select";
import type { TreeNode } from "@kentos/components/common/tree-view";
import { VknInput } from "@kentos/components/common/vkn-input";
import { emptyAddress } from "@kentos/components/lib/address";
import type { DateRange } from "@kentos/components/lib/date";
import { foreignAccessors } from "@kentos/components/lib/foreign-key";
import type { FormSpan, FormView } from "@kentos/components/lib/form-layout";
import { type KeyValueCategory, memoryKeyValueSource } from "@kentos/components/lib/key-value";
import type { AssigneeRef, OrgUnit } from "@kentos/components/lib/org";
import type { CapturedPhoto } from "@kentos/components/lib/photo";
import type { NumberRange } from "@kentos/components/lib/range";
import type { TagColor } from "@kentos/components/lib/tag-color";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@kentos/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Slider } from "@kentos/components/ui/slider";
import { Switch } from "@kentos/components/ui/switch";
import { Textarea } from "@kentos/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@kentos/components/ui/toggle-group";
import { CopyIcon, CrownIcon, GlobeIcon, LocateFixedIcon, MapPinIcon, SendIcon, XIcon } from "lucide-react";
import { Fragment, type ReactElement, useState } from "react";
import { ilcelerOf, iller, mahallelerOf } from "../address-sample";
import { Demo, Page } from "../demo";

// ── A few records for the pickers ────────────────────────────────────────

const categories: KeyValueCategory[] = [
  { key: "birim-tipi", label: "Birim tipi" },
  { key: "evrak-tipi", label: "Evrak tipi" },
];
const lists = memoryKeyValueSource(
  [
    { category: "birim-tipi", key: "ADET", label: "Adet", order: 1 },
    { category: "birim-tipi", key: "KG", label: "Kilogram", order: 2 },
    { category: "evrak-tipi", key: "DILEKCE", label: "Dilekçe" },
    { category: "evrak-tipi", key: "TUTANAK", label: "Tutanak" },
  ],
  { delay: 0 },
);

type Unit = { id: number; code: string; name: string };
const units: Unit[] = [
  { id: 11, code: "FEN", name: "Fen İşleri Müdürlüğü" },
  { id: 12, code: "IMAR", name: "İmar ve Şehircilik Müdürlüğü" },
  { id: 13, code: "ZAB", name: "Zabıta Müdürlüğü" },
];
const unitColumns: DataColumn<Unit>[] = [
  { id: "code", header: "Kod", value: (u) => u.code, mobile: "trailing", width: "7rem" },
  { id: "name", header: "Birim", value: (u) => u.name, mobile: "title" },
];
const unitKey = foreignAccessors<Unit>({ table: "birimler", keyField: "id", display: "{code} – {name}" });

const org: OrgUnit[] = [
  {
    id: "fen",
    name: "Fen İşleri Müdürlüğü",
    people: [
      { id: "p1", name: "Hakan Yıldız", title: "Müdür" },
      { id: "p2", name: "Selin Koç", title: "Müdür Yardımcısı" },
    ],
  },
];

const accounts: TreeNode[] = [
  {
    id: "10",
    code: "10",
    label: "Hazır değerler",
    children: [
      { id: "100", code: "100", label: "Kasa hesabı" },
      { id: "102", code: "102", label: "Banka hesabı" },
    ],
  },
  {
    id: "15",
    code: "15",
    label: "Stoklar",
    children: [{ id: "150", code: "150", label: "İlk madde ve malzeme" }],
  },
];
const neighbourhoods = ["Atatürk", "Görükle", "Özlüce", "Fethiye"].map((label) => ({ value: label, label }));
const papers = [
  { value: "kimlik", label: "Kimlik fotokopisi" },
  { value: "tapu", label: "Tapu senedi" },
  { value: "proje", label: "Mimari proje" },
];
const days = ["Pzt", "Sal", "Çar", "Per", "Cum"].map((label) => ({ value: label, label }));

// ── The fields ───────────────────────────────────────────────────────────

type Look = "empty" | "filled" | "wrong" | "disabled";

/** What `Field` gives its control, and the state that the demo shows. */
type Wired = {
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  disabled: boolean;
};

/** Holds the value of one control: the sample, or its empty value. */
function Held<T>({
  empty,
  sample,
  look = "empty",
  children,
  ...wired
}: {
  empty: T;
  sample: T;
  look?: Look;
  children: (value: T, onValueChange: (value: T) => void, wired: Wired) => ReactElement;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [value, setValue] = useState(look === "empty" ? empty : sample);
  return children(value, setValue, { ...wired, disabled: look === "disabled" });
}

type Item = {
  label: string;
  span?: FormSpan;
  /** Several controls under one label. */
  group?: boolean;
  /** A box or switch with its label beside it. */
  check?: boolean;
  /** Without a label: a card or a control with labels of its own. */
  bare?: boolean;
  /** What stands after the label. */
  action?: ReactElement;
  draw: (look: Look) => ReactElement;
};

/** A field to type a line into. */
function Line({ look, sample, ...wiring }: { look: Look; sample: string }) {
  return (
    <Held look={look} empty="" sample={sample} {...wiring}>
      {(value, set, wired) => <Input value={value} onChange={(e) => set(e.target.value)} {...wired} />}
    </Held>
  );
}

const tax = (
  <LegalChip
    inline
    law="1319 sayılı Emlak Vergisi Kanunu"
    label="Emlak V. K."
    kind="Kanun"
    articles={[{ article: "29" }, { article: "33" }]}
    maxArticles={1}
  />
);
const privacy = (
  <KvkkChip
    inline
    notice="T.C. kimlik numarası yalnızca işin gerektirdiği yerde kullanılır."
    basis={["5/2-ç", "12"]}
    maxArticles={1}
  />
);

const groups: { title: string; items: Item[] }[] = [
  {
    title: "Etiketin yanında çip",
    items: [
      { label: "Vergi sınıfı", action: tax, draw: (look) => <Line look={look} sample="Birinci sınıf" /> },
      {
        label: "T.C. kimlik numarası",
        action: privacy,
        draw: (look) => <Line look={look} sample="10000000146" />,
      },
      {
        label: "Yapı kullanma izin belgesinin tarihi ve sayısı",
        action: tax,
        draw: (look) => <Line look={look} sample="21.12.2026 / 118" />,
      },
      {
        label: "Yapı kullanma izni var",
        check: true,
        action: tax,
        draw: (look) => <Checkbox defaultChecked={look === "filled"} disabled={look === "disabled"} />,
      },
    ],
  },
  {
    title: "Metin",
    items: [
      {
        label: "Ad",
        draw: (look) => (
          <Held look={look} empty="" sample="Ayşe Nur">
            {(value, set, wired) => (
              <Input
                placeholder="Varsa ikinci adıyla"
                value={value}
                onChange={(e) => set(e.target.value)}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Parola",
        draw: (look) => (
          <Held look={look} empty="" sample="mavi kapı 48">
            {(value, set, wired) => (
              <PasswordInput
                placeholder="Örneğin uzun bir cümle"
                autoComplete="new-password"
                value={value}
                onChange={(e) => set(e.target.value)}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Arama",
        draw: (look) => (
          <Held look={look} empty="" sample="Cumhuriyet">
            {(value, set, wired) => (
              <SearchInput placeholder="Cadde ya da sokak" value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Alan adı",
        draw: (look) => (
          <Held look={look} empty="" sample="imar">
            {(value, set, { id, ...wired }) => (
              <InputGroup>
                <InputGroupAddon>
                  <GlobeIcon />
                </InputGroupAddon>
                <InputGroupInput
                  id={id}
                  placeholder="alt-alan"
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  {...wired}
                />
                <InputGroupAddon align="end">
                  .ornek.bel.tr
                  <InputGroupButton aria-label="Kopyala" disabled={wired.disabled}>
                    <CopyIcon />
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            )}
          </Held>
        ),
      },
      {
        label: "Adres (düğmeli)",
        span: "full",
        draw: (look) => (
          <Held look={look} empty="" sample="Gül Sokak No: 14">
            {(value, set, wired) => (
              <ButtonInput
                prefix={<MapPinIcon />}
                placeholder="Cadde, sokak, no"
                value={value}
                onValueChange={set}
                actions={[
                  {
                    label: "Konumumu kullan",
                    icon: LocateFixedIcon,
                    align: "start",
                    iconOnly: true,
                    onSelect: () => set("Konumum"),
                  },
                  {
                    label: "Temizle",
                    icon: XIcon,
                    iconOnly: true,
                    disabled: !value,
                    onSelect: () => set(""),
                  },
                  { label: "Gönder", icon: SendIcon, variant: "default", onSelect: () => {} },
                ]}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Etiketler",
        draw: (look) => (
          <Held look={look} empty={[] as string[]} sample={["yol", "su"]}>
            {(value, set, wired) => (
              <TagInput placeholder="Etiket ekleyin" value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Doğrulama kodu",
        draw: (look) => (
          <Held look={look} empty="" sample="4821">
            {(value, set, wired) => <OtpInput groupSize={3} value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Açıklama",
        span: "full",
        draw: (look) => (
          <Held look={look} empty="" sample="Kaldırım taşları yağmurdan sonra çöktü.">
            {(value, set, wired) => (
              <Textarea
                minRows={2}
                placeholder="Kısaca anlatın"
                value={value}
                onChange={(e) => set(e.target.value)}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Betik",
        span: "full",
        draw: (look) => (
          <Held look={look} empty="" sample={'#!/usr/bin/env bash\necho "Merhaba"'}>
            {(value, set, wired) => (
              <CodeEditor language="bash" minRows={3} value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Sayı ve para",
    items: [
      {
        label: "Tutar",
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={12_450.5}>
            {(value, set, wired) => <CurrencyInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Tutar (hesap makineli)",
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={980}>
            {(value, set, wired) => <CurrencyInput calculator value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Kat sayısı",
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={4}>
            {(value, set, wired) => (
              <NumberInput placeholder="Bodrumla birlikte" value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "İndirim",
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={25}>
            {(value, set, wired) => (
              <NumberInput suffix="%" min={0} max={100} value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Yaş aralığı",
        group: true,
        draw: (look) => (
          <Held look={look} empty={{ from: null, to: null } as NumberRange} sample={{ from: 18, to: 65 }}>
            {(value, set, wired) => (
              <RangeInput value={value} onValueChange={set} min={0} max={100} suffix="yaş" {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Vade",
        group: true,
        draw: (look) => (
          <Held look={look} empty={3} sample={12}>
            {(value, set, wired) => (
              <SliderInput
                label="Vade"
                value={value}
                onValueChange={set}
                min={1}
                max={36}
                suffix="ay"
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Ses düzeyi",
        group: true,
        draw: (look) => (
          <Held look={look} empty={0} sample={60}>
            {(value, set, { disabled }) => (
              <Slider
                value={[value]}
                onValueChange={([next = 0]) => set(next)}
                thumbLabels={["Ses düzeyi"]}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Listeden seçim",
    items: [
      {
        label: "Kullanım",
        draw: (look) => (
          <Held look={look} empty="" sample="konut">
            {(value, set, { disabled, ...wired }) => (
              <Select value={value} onValueChange={set} disabled={disabled}>
                <SelectTrigger className="w-full" {...wired}>
                  <SelectValue placeholder="Kullanımı seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="konut">Konut</SelectItem>
                  <SelectItem value="isyeri">İşyeri</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Held>
        ),
      },
      {
        label: "Mahalle",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="Görükle">
            {(value, set, wired) => (
              <Combobox
                options={neighbourhoods}
                placeholder="Mahalle seçin"
                value={value}
                onValueChange={set}
                clearable
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Hesap (ağaç)",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="102">
            {(value, set, wired) => (
              <TreeSelect
                nodes={accounts}
                placeholder="Hesap seçin"
                value={value}
                onValueChange={set}
                leavesOnly
                clearable
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Mahalleler",
        draw: (look) => (
          <Held look={look} empty={[] as string[]} sample={["Atatürk", "Özlüce"]}>
            {(value, set, wired) => (
              <MultiSelect
                options={neighbourhoods}
                placeholder="Mahalleleri seçin"
                value={value}
                onValueChange={set}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Birim tipi",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="KG">
            {(value, set, wired) => (
              <KeyValueSelect
                source={lists}
                category="birim-tipi"
                categories={categories}
                placeholder="Birim seçin"
                value={value}
                onValueChange={(key) => set(key)}
                clearable
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Birim (kayıt)",
        draw: (look) => (
          <Held look={look} empty={null as Unit | null} sample={units[0] ?? null}>
            {(value, set, wired) => (
              <EntitySelect
                rows={units}
                columns={unitColumns}
                getRowId={(u) => String(u.id)}
                getLabel={(u) => u.name}
                getDetail={(u) => u.code}
                title="Birim seçin"
                itemLabel="birim"
                value={value}
                onValueChange={set}
                clearable
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Birimler (kayıt)",
        draw: (look) => (
          <Held look={look} empty={[] as Unit[]} sample={units.slice(0, 2)}>
            {(value, set, wired) => (
              <EntityMultiSelect
                rows={units}
                columns={unitColumns}
                getRowId={(u) => String(u.id)}
                getLabel={(u) => u.name}
                title="Birimleri seçin"
                itemLabel="birim"
                value={value}
                onValueChange={set}
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Müdürlük (anahtar)",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="12">
            {(value, set, wired) => (
              <ForeignSelect
                {...unitKey}
                rows={units}
                columns={unitColumns}
                onCreate={async () => null}
                placeholder="Müdürlük seçin"
                itemLabel="birim"
                value={value}
                onValueChange={(id) => set(id)}
                clearable
                {...wired}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Havale",
        draw: (look) => (
          <Held
            look={look}
            empty={[] as AssigneeRef[]}
            sample={[{ kind: "person", id: "p1" }] as AssigneeRef[]}
          >
            {(value, set, wired) => (
              <AssigneePicker units={org} value={value} onValueChange={set} select="both" {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Renk",
        draw: (look) => (
          // kit-lint-ignore hex-colour: the value of a colour field
          <Held look={look} empty={null as string | null} sample="#1d4ed8">
            {(value, set, wired) => <ColorPicker value={value} onValueChange={set} clearable {...wired} />}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Tarih ve saat",
    items: [
      {
        label: "Doğum tarihi",
        draw: (look) => (
          <Held look={look} empty={null as Date | null} sample={new Date(1986, 4, 14)}>
            {(value, set, wired) => <DatePicker value={value} onValueChange={set} clearable {...wired} />}
          </Held>
        ),
      },
      {
        label: "Tarih (yazılır)",
        draw: (look) => (
          <Held look={look} empty={null as Date | null} sample={new Date(2026, 4, 14)}>
            {(value, set, wired) => (
              <DatePicker editable value={value} onValueChange={set} clearable {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Dönem",
        draw: (look) => (
          <Held
            look={look}
            empty={{ from: null, to: null } as DateRange}
            sample={{ from: new Date(2026, 4, 1), to: new Date(2026, 4, 31) }}
          >
            {(value, set, wired) => (
              <DateRangePicker value={value} onValueChange={set} clearable {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Randevu",
        group: true,
        draw: (look) => (
          <Held look={look} empty={null as Date | null} sample={new Date(2026, 4, 14, 9, 30)}>
            {(value, set, { "aria-describedby": _, ...wired }) => (
              <DateTimePicker value={value} onValueChange={set} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Tahakkuk ayı",
        draw: (look) => (
          <Held look={look} empty={null as Date | null} sample={new Date(2026, 4, 1)}>
            {(value, set, wired) => <MonthPicker value={value} onValueChange={set} clearable {...wired} />}
          </Held>
        ),
      },
      {
        label: "Bütçe yılı",
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={2026}>
            {(value, set, wired) => (
              <YearPicker value={value} onValueChange={set} min={2010} max={2028} clearable {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Başlangıç saati",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="09:30">
            {(value, set, wired) => <TimePicker value={value} onValueChange={set} clearable {...wired} />}
          </Held>
        ),
      },
      {
        label: "Saat (yazılır)",
        draw: (look) => (
          <Held look={look} empty={null as string | null} sample="17:00">
            {(value, set, wired) => (
              <TimePicker editable value={value} onValueChange={set} clearable {...wired} />
            )}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Kimlik ve iletişim",
    items: [
      {
        label: "T.C. kimlik no",
        draw: (look) => (
          <Held look={look} empty="" sample="10000000146">
            {(value, set, wired) => <TcknInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Vergi kimlik no",
        draw: (look) => (
          <Held look={look} empty="" sample="1234567890">
            {(value, set, wired) => <VknInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Cep telefonu",
        draw: (look) => (
          <Held look={look} empty="" sample="5321234567">
            {(value, set, wired) => <PhoneInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Plaka",
        draw: (look) => (
          <Held look={look} empty="" sample="16ABC123">
            {(value, set, wired) => <PlateInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "IBAN",
        draw: (look) => (
          <Held look={look} empty="" sample="TR330006100519786457841326">
            {(value, set, wired) => <IbanInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Ada / parsel",
        draw: (look) => (
          <Held look={look} empty={{ ada: "", parsel: "" }} sample={{ ada: "1234", parsel: "5" }}>
            {(value, set, wired) => <ParcelInput value={value} onValueChange={set} {...wired} />}
          </Held>
        ),
      },
      {
        label: "Adres",
        span: "full",
        group: true,
        draw: (look) => (
          <Held look={look} empty={emptyAddress} sample={{ ...emptyAddress, il: "16", ilce: "nilufer" }}>
            {(value, set, { disabled }) => (
              <AddressPicker
                value={value}
                onValueChange={(next) => set(next)}
                ilOptions={iller}
                ilceOptions={ilcelerOf(value.il)}
                mahalleOptions={mahallelerOf(value.ilce)}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Göz önündeki seçimler",
    items: [
      {
        label: "Görev türü",
        group: true,
        draw: (look) => (
          <Held look={look} empty="asil" sample="vekil">
            {(value, set, { disabled }) => (
              <Segmented
                label="Görev türü"
                value={value}
                onValueChange={set}
                disabled={disabled}
                options={[
                  { value: "asil", label: "Asil" },
                  { value: "vekil", label: "Vekil" },
                ]}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Tebligat",
        group: true,
        draw: (look) => (
          <Held look={look} empty="" sample="kep">
            {(value, set, { disabled }) => (
              <RadioGroup
                value={value}
                onValueChange={set}
                disabled={disabled}
                className="flex flex-wrap gap-4"
              >
                {["kep", "posta"].map((option) => (
                  <Label key={option} className="flex items-center gap-2 font-normal">
                    <RadioGroupItem value={option} />
                    {option === "kep" ? "KEP" : "Posta"}
                  </Label>
                ))}
              </RadioGroup>
            )}
          </Held>
        ),
      },
      {
        label: "Günler",
        group: true,
        draw: (look) => (
          <Held look={look} empty={[] as string[]} sample={["Pzt", "Çar"]}>
            {(value, set, { disabled }) => (
              <CheckboxGroup
                aria-label="Günler"
                variant="chips"
                options={days}
                value={value}
                onValueChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Etiket rengi",
        group: true,
        draw: (look) => (
          <Held look={look} empty={null as TagColor | null} sample={"teal" as TagColor}>
            {(value, set, { disabled }) => (
              <TagColorPicker value={value} onValueChange={set} disabled={disabled} />
            )}
          </Held>
        ),
      },
      {
        label: "Belgeler",
        group: true,
        draw: (look) => (
          <Held look={look} empty={[] as string[]} sample={["kimlik"]}>
            {(value, set, { disabled }) => (
              <CheckboxGroup
                aria-label="Belgeler"
                options={papers}
                value={value}
                onValueChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Roller",
        group: true,
        span: "full",
        draw: (look) => (
          <Held look={look} empty={[] as string[]} sample={["tapu"]}>
            {(value, set, { disabled }) => (
              <CheckboxGroup
                aria-label="Roller"
                variant="list"
                options={papers}
                value={value}
                onValueChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Hizalama",
        group: true,
        draw: (look) => (
          <Held look={look} empty="" sample="sol">
            {(value, set, { disabled }) => (
              <ToggleGroup
                type="single"
                variant="outline"
                value={value}
                onValueChange={set}
                disabled={disabled}
              >
                <ToggleGroupItem value="sol">Sol</ToggleGroupItem>
                <ToggleGroupItem value="orta">Orta</ToggleGroupItem>
                <ToggleGroupItem value="sag">Sağ</ToggleGroupItem>
              </ToggleGroup>
            )}
          </Held>
        ),
      },
      {
        label: "Memnuniyet",
        group: true,
        draw: (look) => (
          <Held look={look} empty={null as number | null} sample={4}>
            {(value, set, { disabled }) => (
              <Rating
                label="Memnuniyet"
                value={value}
                onValueChange={set}
                disabled={disabled}
                showLabel
                clearable
              />
            )}
          </Held>
        ),
      },
      {
        label: "Tarife",
        group: true,
        span: "full",
        draw: (look) => (
          <Held look={look} empty="" sample="konut">
            {(value, set, { disabled }) => (
              <RadioCardGroup
                aria-label="Tarife"
                columns={2}
                value={value}
                onValueChange={set}
                disabled={disabled}
              >
                <RadioCard value="konut" title="Konut" description="Ev aboneliği" />
                <RadioCard value="ticari" title="Ticari" description="İşyeri aboneliği" />
              </RadioCardGroup>
            )}
          </Held>
        ),
      },
      {
        label: "Birim amiri",
        bare: true,
        draw: (look) => (
          <Held look={look} empty={false} sample={true}>
            {(value, set, { disabled }) => (
              <CheckboxCard
                icon={CrownIcon}
                title="Birim amiri"
                description="Görev birimi yönetir."
                checked={value}
                onCheckedChange={(next) => set(next === true)}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "SMS bildirimi",
        bare: true,
        draw: (look) => (
          <Held look={look} empty={false} sample={true}>
            {(value, set, { disabled }) => (
              <SwitchCard
                title="SMS bildirimi"
                description="Başvurunun her adımında."
                checked={value}
                onCheckedChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Asansör var",
        check: true,
        draw: (look) => (
          <Held look={look} empty={false} sample={true}>
            {(value, set, wired) => (
              <Checkbox checked={value} onCheckedChange={(next) => set(next === true)} {...wired} />
            )}
          </Held>
        ),
      },
      {
        label: "Abonelik açık",
        check: true,
        draw: (look) => (
          <Held look={look} empty={false} sample={true}>
            {(value, set, wired) => <Switch checked={value} onCheckedChange={set} {...wired} />}
          </Held>
        ),
      },
    ],
  },
  {
    title: "Dosya, imza ve uzun metin",
    items: [
      {
        label: "Ekler",
        group: true,
        draw: (look) => (
          <Held look={look} empty={[] as FileUploadItem[]} sample={[] as FileUploadItem[]}>
            {(value, set, { disabled }) => (
              // The group names the field; the button keeps its own words.
              <FileUpload accept="application/pdf" value={value} onValueChange={set} disabled={disabled} />
            )}
          </Held>
        ),
      },
      {
        label: "Fotoğraflar",
        group: true,
        draw: (look) => (
          <Held look={look} empty={[] as CapturedPhoto[]} sample={[] as CapturedPhoto[]}>
            {(value, set, { disabled }) => (
              <PhotoCapture value={value} onValueChange={set} disabled={disabled} />
            )}
          </Held>
        ),
      },
      {
        label: "İmza",
        group: true,
        span: "full",
        draw: (look) => (
          <Held look={look} empty={null as SignatureData | null} sample={null as SignatureData | null}>
            {(value, set, { disabled }) => (
              <SignaturePad
                aria-label="İmza"
                height={7}
                value={value}
                onValueChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
      {
        label: "Karar metni",
        group: true,
        span: "full",
        draw: (look) => (
          <Held look={look} empty="" sample={"**Karar:** Başvuru uygun bulundu."}>
            {(value, set, { disabled }) => (
              <MarkdownEditor
                aria-label="Karar metni"
                value={value}
                onValueChange={set}
                disabled={disabled}
              />
            )}
          </Held>
        ),
      },
    ],
  },
];

/** Every control of the kit as a field of one form, in the chosen look and state. */
export function FormFieldsPage() {
  const [view, setView] = useState<FormView>({
    columns: 2,
    labels: "start",
    density: "compact",
    variant: "ruled",
  });
  const [look, setLook] = useState<Look>("empty");
  return (
    <Page
      title="Formda alanlar"
      description="Kitteki bütün alanlar bir formda: görünüm bir kez seçilir, metinden dosyaya her alan ona uyar. Çizgili formda kutu hücrenin kendisidir; alan ayrıca çerçeve çizmez, düğmeleri ve simgeleri hücrenin içinde durur."
    >
      <Demo
        title="Bütün alanlar bir formda"
        description="Görünümü ve alanların durumunu değiştirin. Kite yeni bir alan eklenince burada da bir satırı olur."
        className="grid gap-(--section-gap)"
        code={`<FormViewProvider value={{ columns: 2, labels: "start", density: "compact", variant: "ruled" }}>
  <FormGroup title="Metin">
    <Field label="Ad"><Input placeholder="Varsa ikinci adıyla" … /></Field>
    <Field label="Tutar"><CurrencyInput … /></Field>
    <Field label="Birim"><EntitySelect … /></Field>
  </FormGroup>
</FormViewProvider>`}
      >
        <div className="grid gap-4">
          <FormViewOptions value={view} onValueChange={setView} />
          <Segmented
            label="Alanların durumu"
            className="w-fit"
            value={look}
            onValueChange={setLook}
            options={[
              { value: "empty", label: "Boş" },
              { value: "filled", label: "Dolu" },
              { value: "wrong", label: "Hatalı" },
              { value: "disabled", label: "Kapalı" },
            ]}
          />
        </div>
        <FormLayout {...view} focusErrors={false} onSubmit={(event) => event.preventDefault()}>
          <Fragment key={look}>
            {groups.map((group) => (
              <FormGroup key={group.title} title={group.title}>
                {group.items.map(({ label, span, group: several, check, bare, action, draw }) => {
                  const error = look === "wrong" ? "Bu alanı düzeltin." : undefined;
                  if (bare) return <Fragment key={label}>{draw(look)}</Fragment>;
                  if (check) {
                    return (
                      <CheckField key={label} label={label} span={span} error={error} action={action}>
                        {draw(look)}
                      </CheckField>
                    );
                  }
                  return (
                    <Field
                      key={label}
                      label={label}
                      span={span}
                      group={several}
                      error={error}
                      action={action}
                    >
                      {draw(look)}
                    </Field>
                  );
                })}
              </FormGroup>
            ))}
          </Fragment>
        </FormLayout>
      </Demo>
    </Page>
  );
}
