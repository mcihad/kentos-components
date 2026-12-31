import { CheckboxGroup } from "@kentos/components/common/checkbox-group";
import { type DataColumn, DataTable } from "@kentos/components/common/data-table";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { Field } from "@kentos/components/common/field";
import { FormGroup, FormSection } from "@kentos/components/common/form-layout";
import { LegalChip } from "@kentos/components/common/legal-chip";
import { LineStop, LineStops } from "@kentos/components/common/line-stops";
import {
  useWindowIsNarrow,
  WindowDialog,
  WindowDialogAction,
  WindowDialogActions,
  WindowDialogAside,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
  WindowDialogMain,
  type WindowDialogVariant,
} from "@kentos/components/common/window-dialog";
import { Button } from "@kentos/components/ui/button";
import { Card, CardContent } from "@kentos/components/ui/card";
import { Input } from "@kentos/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Textarea } from "@kentos/components/ui/textarea";
import {
  ArrowUpDownIcon,
  BusIcon,
  LandPlotIcon,
  MapPinPlusIcon,
  MessageSquarePlusIcon,
  PlusIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

const variants: { value: WindowDialogVariant; label: string }[] = [
  { value: "brand", label: "Kurumsal" },
  { value: "neutral", label: "Sade" },
  { value: "info", label: "Bilgi" },
  { value: "success", label: "Olumlu" },
  { value: "warning", label: "Uyarı" },
  { value: "danger", label: "Tehlike" },
];

const parcelFields = [
  ["Mahalle", "Görükle"],
  ["Ada", "1284"],
  ["Parsel", "7"],
  ["Pafta", "H22-A-07"],
  ["Yüzölçümü (m²)", "1.250,40"],
  ["Cilt", "14"],
  ["Sayfa", "1382"],
  ["Malik sayısı", "3"],
] as const;

function FormWindowDemo() {
  const [open, setOpen] = useState(false);
  const [nested, setNested] = useState(false);
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const save = () => {
    setMissing(true);
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      setOpen(false);
      toast.success("Parsel kaydedildi");
    }, 700);
  };
  return (
    <Demo
      title="Form penceresi"
      description="Yoğun veri girişi için: başlık tek ve alçak bir satırdır, gövde kayar, düğmeler altta kalır. Masaüstünde başlıktan taşınır, kenar ve köşelerinden boyutlanır, düğmeyle ya da başlığa çift tıklamayla ekranı kaplar; ekranın kenarlarında ince bir boşluk hep kalır ve pencere ekranın dışına çıkmaz. sizeStorageKey verilen boyutu ve tam ekranı hatırlar: pencere bir dahaki sefere ortada, bıraktığınız boyutta açılır; bir kenarına çift tıklamak kendi boyutuna döndürür. Yanına tıklamak kapatmaz. Telefonda altta, içeriği kadar yer tutar."
      code={`<WindowDialog open={open} onOpenChange={setOpen} size="lg" variant="brand" busy={saving} sizeStorageKey="parsel-formu">
  <WindowDialogForm onSubmit={save}>
    <WindowDialogHeader icon={MapPinPlusIcon} title="Parsel ekle" description="Tapudaki bilgiler" />
    <WindowDialogBody className="grid content-start gap-(--section-gap)">
      <div className="grid gap-(--form-gap) @md/window:grid-cols-2 @3xl/window:grid-cols-4">…</div>
    </WindowDialogBody>
    <WindowDialogFooter>
      <Button type="button" variant="outline" onClick={() => setOpen(false)}>Vazgeç</Button>
      <Button type="submit" loading={saving} loadingText="Kaydediliyor…">Kaydet</Button>
    </WindowDialogFooter>
  </WindowDialogForm>
</WindowDialog>`}
    >
      <Button onClick={() => setOpen(true)}>
        <PlusIcon />
        Parsel ekle
      </Button>
      <WindowDialog
        open={open}
        onOpenChange={setOpen}
        size="lg"
        variant="brand"
        busy={saving}
        sizeStorageKey="kentos-showcase-window"
      >
        <WindowDialogForm onSubmit={save}>
          <WindowDialogHeader icon={MapPinPlusIcon} title="Parsel ekle" description="Tapudaki bilgiler" />
          <WindowDialogBody className="grid content-start gap-(--section-gap)">
            <FormSection title="Tapu">
              {parcelFields.map(([label, value]) => (
                <Field
                  key={label}
                  label={label}
                  htmlFor={`wd-${label}`}
                  action={
                    label === "Mahalle" ? (
                      <LegalChip
                        inline
                        law="3402 sayılı Kadastro Kanunu"
                        label="Kadastro K."
                        kind="Kanun"
                        articles={[{ article: "4", note: "Tapuda yazan mahalleyi yazın." }]}
                      />
                    ) : undefined
                  }
                >
                  <Input id={`wd-${label}`} defaultValue={value} />
                </Field>
              ))}
              <Field label="Nitelik" htmlFor="wd-kind">
                <Select defaultValue="arsa">
                  <SelectTrigger id="wd-kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="arsa">Arsa</SelectItem>
                    <SelectItem value="tarla">Tarla</SelectItem>
                    <SelectItem value="bahce">Bahçe</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field
                label="Açıklama"
                htmlFor="wd-note"
                span="full"
                error={missing ? "Açıklama yazılmalıdır." : undefined}
              >
                <Textarea id="wd-note" rows={3} />
              </Field>
            </FormSection>
          </WindowDialogBody>
          <WindowDialogFooter
            status={
              <Button type="button" variant="ghost" size="sm" onClick={() => setNested(true)}>
                Malik ekle
              </Button>
            }
          >
            <Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" loading={saving} loadingText="Kaydediliyor…">
              Kaydet
            </Button>
          </WindowDialogFooter>
        </WindowDialogForm>
        <WindowDialog open={nested} onOpenChange={setNested} size="sm" variant="info">
          <WindowDialogForm onSubmit={() => setNested(false)}>
            <WindowDialogHeader icon={PlusIcon} title="Malik ekle" />
            <WindowDialogBody>
              <Field label="Ad soyad" htmlFor="wd-owner">
                <Input id="wd-owner" />
              </Field>
            </WindowDialogBody>
            <WindowDialogFooter>
              <Button type="button" variant="outline" onClick={() => setNested(false)}>
                Vazgeç
              </Button>
              <Button type="submit">Ekle</Button>
            </WindowDialogFooter>
          </WindowDialogForm>
        </WindowDialog>
      </WindowDialog>
    </Demo>
  );
}

function VariantsDemo() {
  const [variant, setVariant] = useState<WindowDialogVariant>("brand");
  const [open, setOpen] = useState(false);
  return (
    <Demo
      title="Başlık renkleri"
      description="variant başlığı renklendirir: işin türünü bir bakışta söyler, gövde her zaman sade kalır. Uygulamanın her pencerede istediği düğme, WindowDialogActions ile tek yerden gelir."
      className="flex flex-wrap gap-2"
      code={`<WindowDialogActions value={<WindowDialogAction icon={MessageSquarePlusIcon} label="Geri bildirim" onClick={open} />}>
  <WindowDialog variant="brand" …>   // neutral | brand | info | success | warning | danger
</WindowDialogActions>`}
    >
      {variants.map((item) => (
        <Button
          key={item.value}
          variant="outline"
          onClick={() => {
            setVariant(item.value);
            setOpen(true);
          }}
        >
          {item.label}
        </Button>
      ))}
      <WindowDialogActions
        value={
          <WindowDialogAction
            icon={MessageSquarePlusIcon}
            label="Geri bildirim"
            onClick={() => toast("Geri bildirim penceresi")}
          />
        }
      >
        <WindowDialog open={open} onOpenChange={setOpen} size="sm" variant={variant}>
          <WindowDialogHeader
            icon={LandPlotIcon}
            title={`${variants.find((item) => item.value === variant)?.label} başlık`}
            description="1284 ada 7 parsel"
          />
          <WindowDialogBody>
            <Field label="Kısa not" htmlFor="wd-short">
              <Input id="wd-short" />
            </Field>
          </WindowDialogBody>
          <WindowDialogFooter>
            <Button onClick={() => setOpen(false)}>Tamam</Button>
          </WindowDialogFooter>
        </WindowDialog>
      </WindowDialogActions>
    </Demo>
  );
}

function DetailsDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Demo
      title="Yalnız gösteren pencere"
      description="Alanı olmayan pencerede odağı pencerenin kendisi alır; Tab ilk düğmeye geçer."
      code={`<WindowDialog open={open} onOpenChange={setOpen} size="sm">
  <WindowDialogHeader icon={LandPlotIcon} title="Parsel" description="1284 ada 7 parsel" />
  <WindowDialogBody>
    <DescriptionList layout="grid">…</DescriptionList>
  </WindowDialogBody>
  <WindowDialogFooter>…</WindowDialogFooter>
</WindowDialog>`}
    >
      <Button variant="outline" onClick={() => setOpen(true)}>
        Parselin bilgileri
      </Button>
      <WindowDialog open={open} onOpenChange={setOpen} size="sm">
        <WindowDialogHeader icon={LandPlotIcon} title="Parsel" description="1284 ada 7 parsel" />
        <WindowDialogBody>
          <DescriptionList layout="grid">
            {parcelFields.slice(3, 7).map(([label, value]) => (
              <DescriptionItem key={label} label={label}>
                {value}
              </DescriptionItem>
            ))}
          </DescriptionList>
        </WindowDialogBody>
        <WindowDialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Kapat
          </Button>
        </WindowDialogFooter>
      </WindowDialog>
    </Demo>
  );
}

type BusStop = { id: string; name: string; district: string; meters: number };

const busStops: readonly BusStop[] = [
  { id: "gar", name: "Gar", district: "Merkez", meters: 0 },
  { id: "carsi", name: "Çarşı", district: "Merkez", meters: 640 },
  { id: "hastane", name: "Hastane", district: "Merkez", meters: 1_310 },
  { id: "stadyum", name: "Stadyum", district: "Yeni Mahalle", meters: 2_150 },
  { id: "park", name: "Kent Parkı", district: "Yeni Mahalle", meters: 2_780 },
  { id: "okul", name: "Okul", district: "Yeni Mahalle", meters: 3_240 },
  { id: "sanayi", name: "Sanayi", district: "Organize", meters: 5_020 },
  { id: "garaj", name: "Garaj", district: "Organize", meters: 5_890 },
];

const busStopColumns: DataColumn<BusStop>[] = [
  { id: "name", header: "Durak", mobile: "title", value: (stop) => stop.name },
  { id: "district", header: "Mahalle", value: (stop) => stop.district },
  { id: "meters", header: "Gardan uzaklık (m)", align: "end", value: (stop) => stop.meters },
];

const districts = [...new Set(busStops.map(({ district }) => district))];

/** The three steps of a bus line in one frame: what the line is about at the left, and what somebody does now beside it. */
function BusLineSteps({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<string[]>(["gar", "carsi", "stadyum", "park", "garaj"]);
  const [back, setBack] = useState(false);
  const isNarrow = useWindowIsNarrow();
  const line = busStops.filter(({ id }) => chosen.includes(id));
  const stops = back ? line.toReversed() : line;
  const chosenOf = (district: string) => line.filter((stop) => stop.district === district).length;
  const allOf = (district: string) => busStops.filter((stop) => stop.district === district);
  return (
    <WindowDialogForm onSubmit={() => (step === 2 ? onDone() : setStep(step + 1))}>
      <WindowDialogHeader
        icon={BusIcon}
        title="Otobüs hattı ekle"
        steps={["Duraklar", "Saatler", "Bilgiler"]}
        step={step}
        onStepChange={setStep}
      />
      <WindowDialogMain>
        {isNarrow ? null : (
          <WindowDialogAside
            aria-label={step === 0 ? "Mahalleler" : "Hat"}
            controls={
              step === 0 ? undefined : (
                <Button type="button" variant="outline" className="w-full" onClick={() => setBack(!back)}>
                  <ArrowUpDownIcon />
                  Yönü çevir
                </Button>
              )
            }
          >
            {step === 0 ? (
              <Field label="Mahalleler" group>
                <CheckboxGroup
                  variant="list"
                  options={districts.map((district) => ({
                    value: district,
                    label: district,
                    aside: allOf(district).length,
                    partial: chosenOf(district) > 0 && chosenOf(district) < allOf(district).length,
                  }))}
                  value={districts.filter((district) => chosenOf(district) === allOf(district).length)}
                  onValueChange={(whole) =>
                    setChosen(
                      busStops
                        .filter(({ id, district }) => {
                          const was = chosenOf(district) === allOf(district).length;
                          return whole.includes(district) === was
                            ? chosen.includes(id)
                            : whole.includes(district);
                        })
                        .map(({ id }) => id),
                    )
                  }
                />
              </Field>
            ) : (
              <Card>
                <CardContent className="py-2">
                  <LineStops aria-label="Hattın durakları" color="blue" direction="known">
                    {stops.map((stop, at) => {
                      const next = stops[at + 1];
                      return (
                        <LineStop
                          key={stop.id}
                          title={stop.name}
                          note={stop.district}
                          full={at === 0 || !next}
                          next={next ? `${Math.abs(next.meters - stop.meters)} m` : undefined}
                        />
                      );
                    })}
                  </LineStops>
                </CardContent>
              </Card>
            )}
          </WindowDialogAside>
        )}
        {step === 0 ? (
          <WindowDialogBody className="flex flex-col p-0 [scrollbar-gutter:auto]">
            <DataTable
              flush
              fill
              caption="Duraklar"
              columns={busStopColumns}
              rows={busStops}
              getRowId={({ id }) => id}
              itemLabel="durak"
              exportable={false}
              checkable
              checkedBar={false}
              checked={chosen}
              onCheckedChange={setChosen}
            />
          </WindowDialogBody>
        ) : (
          <WindowDialogBody>
            <FormGroup>
              {(step === 1
                ? ["İlk sefer", "Son sefer", "Sefer aralığı (dakika)"]
                : ["Hat numarası", "Hat adı", "Açıklama"]
              ).map((label) => (
                <Field key={label} label={label}>
                  <Input />
                </Field>
              ))}
            </FormGroup>
          </WindowDialogBody>
        )}
      </WindowDialogMain>
      <WindowDialogFooter status={`${chosen.length} durak seçildi`}>
        <Button type="button" variant="outline" onClick={() => (step === 0 ? onDone() : setStep(step - 1))}>
          {step === 0 ? "Vazgeç" : "Geri"}
        </Button>
        <Button type="submit">{step === 2 ? "Kaydet" : "İleri"}</Button>
      </WindowDialogFooter>
    </WindowDialogForm>
  );
}

function StepsDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Demo
      title="Adımlı pencere"
      description="Bir yöne giden iş için: başlık adımları sayar, biten adım geri dönen bir düğmedir. Pencerenin çatısı her adımda aynı kalır: solda işin konusu (WindowDialogAside), yanında o adımda yapılan iş, altta durum ve düğmeler. Dar pencerede başlıkta yalnızca “2/3” yazar, sütun gövdenin üstüne geçer; useWindowIsNarrow bunu uygulamaya söyler, burada sütun o zaman çizilmez."
      code={`<WindowDialogForm onSubmit={next}>
  <WindowDialogHeader icon={BusIcon} title="Otobüs hattı ekle" steps={["Duraklar", "Saatler", "Bilgiler"]} step={step} onStepChange={setStep} />
  <WindowDialogMain>
    <WindowDialogAside aria-label="Hat" controls={<Button>Yönü çevir</Button>}>
      <LineStops aria-label="Hattın durakları" color="blue" direction="known">…</LineStops>
    </WindowDialogAside>
    <WindowDialogBody>…</WindowDialogBody>
  </WindowDialogMain>
  <WindowDialogFooter status="5 durak seçildi">…</WindowDialogFooter>
</WindowDialogForm>`}
    >
      <Button onClick={() => setOpen(true)}>
        <BusIcon />
        Otobüs hattı ekle
      </Button>
      <WindowDialog
        open={open}
        onOpenChange={setOpen}
        size="xl"
        variant="brand"
        className="md:h-[min(80svh,40rem)]"
      >
        <BusLineSteps onDone={() => setOpen(false)} />
      </WindowDialog>
    </Demo>
  );
}

export function WindowDialogPage() {
  return (
    <Page
      title="Pencere"
      description="Taşınan, boyutlanan ve ekranı kaplayan diyalog: yoğun formlar ve kayıt seçme için."
    >
      <FormWindowDemo />
      <StepsDemo />
      <VariantsDemo />
      <DetailsDemo />
    </Page>
  );
}
