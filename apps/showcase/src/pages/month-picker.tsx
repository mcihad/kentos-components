import { Field } from "@kentos/components/common/field";
import { MonthPicker, YearPicker } from "@kentos/components/common/month-picker";
import { addMonths, formatMonthYear, startOfMonth, today } from "@kentos/components/lib/date";
import { useState } from "react";
import { Demo, Page } from "../demo";

// Accruals are closed up to three months ago.
const open = addMonths(startOfMonth(today()), -3);

export function MonthPickerPage() {
  const [period, setPeriod] = useState<Date | null>(() => new Date(2026, 10, 1));
  const [closed, setClosed] = useState<Date | null>(null);
  const [year, setYear] = useState<number | null>(2026);
  const [plan, setPlan] = useState<number | null>(null);
  return (
    <Page
      title="Ay ve yıl seçici"
      description="Gün gerekmeyen dönemler için: tahakkuk ayı, bütçe yılı, rapor dönemi. Telefonda alttan açılır."
    >
      <Demo
        title="Ay seçici"
        description="Değer ayın ilk günüdür. Yılın üstüne basınca yıllar açılır; min, max ve isDisabled seçilemeyen ayları kapatır."
        className="grid items-start gap-4 sm:grid-cols-2"
        code={`const [period, setPeriod] = useState<Date | null>(new Date(2026, 10, 1));

<Field label="Tahakkuk dönemi" hint={period ? \`\${formatMonthYear(period)} tahakkukları listelenir.\` : undefined}>
  <MonthPicker value={period} onValueChange={setPeriod} clearable />
</Field>

<Field label="Düzeltme dönemi" hint="Son üç aydan öncesi kapandı.">
  <MonthPicker value={month} onValueChange={setMonth} min={addMonths(today(), -3)} max={today()} />
</Field>`}
      >
        <Field
          label="Tahakkuk dönemi"
          hint={period ? `${formatMonthYear(period)} tahakkukları listelenir.` : "Bütün dönemler listelenir."}
        >
          <MonthPicker value={period} onValueChange={setPeriod} clearable />
        </Field>
        <Field label="Düzeltme dönemi" hint="Son üç aydan öncesi kapandı.">
          <MonthPicker value={closed} onValueChange={setClosed} min={open} max={today()} />
        </Field>
      </Demo>

      <Demo
        title="Yıl seçici"
        description="Değer sayı olarak yıldır. Yıllar on ikişer sayfalanır."
        className="grid items-start gap-4 sm:grid-cols-2"
        code={`const [year, setYear] = useState<number | null>(2026);

<Field label="Bütçe yılı">
  <YearPicker value={year} onValueChange={setYear} min={2010} max={2028} />
</Field>

<Field label="Stratejik plan yılı">
  <YearPicker value={plan} onValueChange={setPlan} clearable />
</Field>`}
      >
        <Field label="Bütçe yılı" hint="2010 ile 2028 arası.">
          <YearPicker value={year} onValueChange={setYear} min={2010} max={2028} />
        </Field>
        <Field label="Stratejik plan yılı">
          <YearPicker value={plan} onValueChange={setPlan} clearable />
        </Field>
      </Demo>
    </Page>
  );
}
