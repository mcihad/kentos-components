import {
  FormActions,
  FormErrorSummary,
  FormGroup,
  FormLayout,
  FormSection,
} from "@kentos/components/common/form-layout";
import { FormRows } from "@kentos/components/common/form-rows";
import { FormViewMenu } from "@kentos/components/common/form-view-menu";
import { Segmented } from "@kentos/components/common/segmented";
import { type FormView, isFilled } from "@kentos/components/lib/form-layout";
import { Button } from "@kentos/components/ui/button";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { Fragment, useCallback, useState } from "react";
import { toast } from "sonner";
import { Page } from "../demo";
import { buildingPermit, initialValues, SampleFormField, type SampleValue } from "./form-sample";

type Unit = { id: number; no: string; kat: string; nitelik: string; alan: string; pay: string };

const firstUnits: Unit[] = [
  { id: 1, no: "1", kat: "Zemin", nitelik: "Konut", alan: "118", pay: "10/100" },
  { id: 2, no: "2", kat: "Zemin", nitelik: "Konut", alan: "124", pay: "10/100" },
  { id: 3, no: "3", kat: "1", nitelik: "Konut", alan: "132", pay: "11/100" },
];

const fieldCount = buildingPermit.reduce((n, s) => n + s.groups.reduce((m, g) => m + g.fields.length, 0), 0);

/** A form of hundreds of fields: a building permit application. */
export function BigFormPage() {
  const [view, setView] = useState<FormView>({
    columns: 4,
    labels: "top",
    density: "compact",
    variant: "card",
  });
  const [flow, setFlow] = useState<"scroll" | "paged">("scroll");
  const [enterNext, setEnterNext] = useState(true);
  const [values, setValues] = useState(() => initialValues(buildingPermit));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [units, setUnits] = useState(firstUnits);

  const change = useCallback((id: string, value: SampleValue) => {
    setValues((v) => ({ ...v, [id]: value }));
    setErrors((e) => {
      if (!(id in e)) return e;
      const { [id]: _, ...rest } = e;
      return rest;
    });
  }, []);
  const setUnit = (i: number, part: Partial<Unit>) =>
    setUnits((all) => all.map((u, at) => (at === i ? { ...u, ...part } : u)));

  function save() {
    const missing: Record<string, string> = {};
    for (const s of buildingPermit)
      for (const g of s.groups)
        for (const f of g.fields)
          if (f.required && !isFilled(values[f.id]))
            missing[f.id] = f.type === "check" ? "Devam etmek için onaylayın." : `${f.label} yazın.`;
    setErrors(missing);
    if (Object.keys(missing).length === 0) toast.success("Başvuru kaydedildi");
  }

  return (
    <Page
      title="Büyük form"
      description={`${fieldCount} alanlı bir yapı ruhsatı başvurusu. Alanı adıyla arayın, bölüme tek dokunuşla gidin, kalan zorunlu alanları izleyin; görünümü dilediğiniz gibi değiştirin.`}
    >
      <div className="grid gap-(--section-gap)">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented
            label="Bölümler"
            value={flow}
            onValueChange={setFlow}
            options={[
              { value: "scroll", label: "Tek sayfa" },
              { value: "paged", label: "Bölüm bölüm" },
            ]}
            className="w-64"
          />
          <div className="flex items-center gap-2">
            <Checkbox id="bf-enter" checked={enterNext} onCheckedChange={(on) => setEnterNext(on === true)} />
            <Label htmlFor="bf-enter" className="font-normal">
              Enter sonraki alana geçsin
            </Label>
          </div>
          <FormViewMenu value={view} onValueChange={setView} className="ml-auto max-md:w-full" />
        </div>
        <FormLayout
          {...view}
          nav
          flow={flow}
          enterKey={enterNext ? "next" : "submit"}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <FormErrorSummary />
          {buildingPermit.flatMap((s) => {
            const section = (
              <FormSection
                key={s.id}
                id={s.id}
                title={s.title}
                description={s.description}
                collapsible={flow === "scroll"}
              >
                {s.groups.map((g, i) => {
                  const fields = g.fields.map((f) => (
                    <SampleFormField
                      key={f.id}
                      field={f}
                      value={values[f.id] ?? null}
                      error={errors[f.id]}
                      onChange={change}
                    />
                  ));
                  return g.title ? (
                    <FormGroup key={g.title} title={g.title}>
                      {fields}
                    </FormGroup>
                  ) : (
                    // biome-ignore lint/suspicious/noArrayIndexKey: the groups of a sample do not move.
                    <Fragment key={i}>{fields}</Fragment>
                  );
                })}
              </FormSection>
            );
            if (s.id !== "alan") return [section];
            return [
              section,
              <FormSection key="bolum" id="bolum" title="Bağımsız bölümler" collapsible={flow === "scroll"}>
                <FormRows
                  label="Bağımsız bölümler"
                  rows={units}
                  rowKey={(u) => u.id}
                  rowTitle={(u, i) => (u.no ? `Bağımsız bölüm ${u.no}` : `${i + 1}. bağımsız bölüm`)}
                  addLabel="Bağımsız bölüm ekle"
                  columns={[
                    {
                      id: "no",
                      header: "No",
                      width: "5rem",
                      short: true,
                      cell: (u, i) => (
                        <Input value={u.no} onChange={(e) => setUnit(i, { no: e.target.value })} />
                      ),
                    },
                    {
                      id: "kat",
                      header: "Kat",
                      width: "7rem",
                      short: true,
                      cell: (u, i) => (
                        <Input value={u.kat} onChange={(e) => setUnit(i, { kat: e.target.value })} />
                      ),
                    },
                    {
                      id: "nitelik",
                      header: "Nitelik",
                      width: "2fr",
                      cell: (u, i) => (
                        <Input value={u.nitelik} onChange={(e) => setUnit(i, { nitelik: e.target.value })} />
                      ),
                    },
                    {
                      id: "alan",
                      header: "Alan (m²)",
                      short: true,
                      cell: (u, i) => (
                        <Input
                          inputMode="decimal"
                          value={u.alan}
                          onChange={(e) => setUnit(i, { alan: e.target.value })}
                        />
                      ),
                    },
                    {
                      id: "pay",
                      header: "Arsa payı",
                      short: true,
                      cell: (u, i) => (
                        <Input value={u.pay} onChange={(e) => setUnit(i, { pay: e.target.value })} />
                      ),
                    },
                  ]}
                  onAdd={() =>
                    setUnits((all) => [
                      ...all,
                      { id: Date.now(), no: "", kat: "", nitelik: "Konut", alan: "", pay: "" },
                    ])
                  }
                  onRemove={(i) => setUnits((all) => all.filter((_, at) => at !== i))}
                />
              </FormSection>,
            ];
          })}
          <FormActions>
            <Button type="button" variant="outline" onClick={() => toast.success("Taslak kaydedildi")}>
              Taslak
            </Button>
            <Button type="submit">Kaydet</Button>
          </FormActions>
        </FormLayout>
      </div>
    </Page>
  );
}
