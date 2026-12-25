import { Field } from "@kentos/components/common/field";
import { FormSection } from "@kentos/components/common/form-layout";
import { LegalChip } from "@kentos/components/common/legal-chip";
import {
  WindowDialog,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
  type WindowDialogVariant,
} from "@kentos/components/common/window-dialog";
import { Button } from "@kentos/components/ui/button";
import { Input } from "@kentos/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Textarea } from "@kentos/components/ui/textarea";
import { LandPlotIcon, MapPinPlusIcon, PlusIcon } from "lucide-react";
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
      description="variant başlığı renklendirir: işin türünü bir bakışta söyler, gövde her zaman sade kalır."
      className="flex flex-wrap gap-2"
      code={`<WindowDialog variant="brand" …>   // neutral | brand | info | success | warning | danger`}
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
      <VariantsDemo />
    </Page>
  );
}
