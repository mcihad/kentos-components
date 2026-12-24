import { CheckField, Field, FormError } from "@kentos/components/common/field";
import {
  FormActions,
  FormErrorSummary,
  FormGroup,
  FormLayout,
  FormSection,
  FormViewProvider,
} from "@kentos/components/common/form-layout";
import { FormRows } from "@kentos/components/common/form-rows";
import { FormViewMenu, FormViewOptions } from "@kentos/components/common/form-view-menu";
import { FormViewPreview } from "@kentos/components/common/form-view-preview";
import { Segmented } from "@kentos/components/common/segmented";
import {
  WindowDialog,
  WindowDialogBody,
  WindowDialogFooter,
  WindowDialogForm,
  WindowDialogHeader,
} from "@kentos/components/common/window-dialog";
import {
  type FormDensity,
  type FormLabels,
  type FormView,
  formWindowSize,
  isFilled,
  useFormView,
} from "@kentos/components/lib/form-layout";
import { formatMoney } from "@kentos/components/lib/money";
import { Button } from "@kentos/components/ui/button";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@kentos/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Switch } from "@kentos/components/ui/switch";
import { Textarea } from "@kentos/components/ui/textarea";
import { MapPinIcon, PlusIcon, StoreIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";
import {
  initialValues,
  parseSection,
  SampleFormField,
  type SampleSection,
  type SampleValue,
} from "./form-sample";

const businessPermit: SampleSection[] = [
  parseSection(
    "fl-basvuran",
    "Başvuran",
    `TC kimlik no* @k =10000000146
     Ad* =Ayşe
     Soyad* =Yıldız
     Cep telefonu* @p =5321234567
     E-posta =ayse@ornek.com
     Doğum yılı ~ @n =1986`,
  ),
  parseSection(
    "fl-isyeri",
    "İşyeri",
    `İşyeri unvanı* ^2 =Yıldız Fırın
     Faaliyet konusu* @s(Fırın/Lokanta/Market/Kuaför) =Fırın
     Vergi no* ~ =1234567890
     Açılış tarihi @d =2026-12-01
     Alan (m²)* ~ @n =86
     Kat ~ =Zemin
     Çalışan sayısı ~ @n =4
     Açık alan kullanıyor @c =1
     İçkili yer izni istiyor @c
     Adres* ^f @t =Özlüce Mah. Gül Sok. No: 14, Nilüfer/Bursa`,
  ),
];

function SampleSections({ sections, prefix = "" }: { sections: SampleSection[]; prefix?: string }) {
  const [values, setValues] = useState(() => initialValues(sections));
  const change = (id: string, value: SampleValue) => setValues((v) => ({ ...v, [id]: value }));
  return sections.map((s) => (
    <FormSection key={s.id} id={prefix + s.id} title={s.title} description={s.description}>
      {s.groups.flatMap((g) =>
        g.fields.map((f) => (
          <SampleFormField
            key={f.id}
            field={f}
            value={values[f.id] ?? null}
            error={f.required && !isFilled(values[f.id]) ? "Bu alanı doldurun." : undefined}
            onChange={change}
          />
        )),
      )}
    </FormSection>
  ));
}

/** A few fields, for showing one choice at a time. */
function ParcelFields() {
  return (
    <>
      <Field label="Mahalle">
        <Input defaultValue="Özlüce" />
      </Field>
      <Field label="Pafta" short>
        <Input defaultValue="H21C" />
      </Field>
      <Field label="Ada" short required>
        <Input defaultValue="1204" inputMode="numeric" />
      </Field>
      <Field label="Parsel" short required>
        <Input defaultValue="7" inputMode="numeric" />
      </Field>
      <Field label="Tapu alanı (m²)" short>
        <Input defaultValue="842,50" inputMode="decimal" />
      </Field>
      <Field label="Cinsi">
        <Input defaultValue="Arsa" />
      </Field>
    </>
  );
}

type Owner = { id: number; ad: string; tckn: string; hisse: string; bedel: string; vekil: boolean };

const firstOwners: Owner[] = [
  { id: 1, ad: "Mehmet Korkmaz", tckn: "10000000146", hisse: "1/2", bedel: "240000", vekil: false },
  { id: 2, ad: "Zeynep Korkmaz", tckn: "10000000222", hisse: "1/4", bedel: "120000", vekil: true },
  { id: 3, ad: "Ali Korkmaz", tckn: "", hisse: "1/4", bedel: "120000", vekil: false },
];

function Owners() {
  const [owners, setOwners] = useState(firstOwners);
  const set = (i: number, part: Partial<Owner>) =>
    setOwners((all) => all.map((o, at) => (at === i ? { ...o, ...part } : o)));
  const total = owners.reduce((sum, o) => sum + (Number(o.bedel.replace(/\D/g, "")) || 0), 0);
  return (
    <FormRows
      label="Hissedarlar"
      className="w-full"
      rows={owners}
      rowKey={(o) => o.id}
      rowTitle={(o, i) => o.ad || `${i + 1}. hissedar`}
      addLabel="Hissedar ekle"
      removeLabel="Hissedarı sil"
      columns={[
        {
          id: "ad",
          header: "Ad soyad",
          width: "2fr",
          required: true,
          cell: (o, i) => <Input value={o.ad} onChange={(e) => set(i, { ad: e.target.value })} />,
        },
        {
          id: "tckn",
          header: "TC kimlik no",
          width: "1.4fr",
          error: (o) => (o.tckn.length === 11 ? undefined : "11 hane yazın."),
          cell: (o, i) => (
            <Input
              value={o.tckn}
              inputMode="numeric"
              maxLength={11}
              onChange={(e) => set(i, { tckn: e.target.value.replace(/\D/g, "") })}
            />
          ),
        },
        {
          id: "hisse",
          header: "Hisse",
          width: "6rem",
          short: true,
          cell: (o, i) => <Input value={o.hisse} onChange={(e) => set(i, { hisse: e.target.value })} />,
        },
        {
          id: "bedel",
          header: "Bedel (₺)",
          width: "9rem",
          short: true,
          footer: formatMoney(total),
          cell: (o, i) => (
            <Input
              value={o.bedel}
              inputMode="numeric"
              onChange={(e) => set(i, { bedel: e.target.value.replace(/\D/g, "") })}
            />
          ),
        },
        {
          id: "vekil",
          header: "Vekil var",
          width: "6rem",
          check: true,
          cell: (o, i) => (
            <Checkbox checked={o.vekil} onCheckedChange={(on) => set(i, { vekil: on === true })} />
          ),
        },
      ]}
      onAdd={() =>
        setOwners((all) => [...all, { id: Date.now(), ad: "", tckn: "", hisse: "", bedel: "", vekil: false }])
      }
      onRemove={(i) => setOwners((all) => all.filter((_, at) => at !== i))}
    />
  );
}

function CheckedForm() {
  const [values, setValues] = useState({ ad: "", telefon: "", konu: "", adres: "" });
  const [errors, setErrors] = useState<Partial<typeof values>>({});
  const bind = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => {
      setValues((v) => ({ ...v, [key]: e.target.value }));
      setErrors((x) => ({ ...x, [key]: undefined }));
    },
  });
  const field = (key: keyof typeof values) => ({
    required: true,
    filled: isFilled(values[key]),
    error: errors[key],
  });
  return (
    <FormLayout
      variant="card"
      enterKey="next"
      className="[--shell-bottom:0px]"
      onSubmit={(e) => {
        e.preventDefault();
        const missing = {
          ad: values.ad ? undefined : "Adınızı yazın.",
          telefon: values.telefon ? undefined : "Size ulaşabileceğimiz bir numara yazın.",
          konu: values.konu ? undefined : "Başvurunun konusunu yazın.",
          adres: values.adres ? undefined : "Açık adresi yazın.",
        };
        setErrors(missing);
        if (!Object.values(missing).some(Boolean)) toast.success("Başvuru gönderildi");
      }}
    >
      <FormErrorSummary />
      <FormSection id="fl-talep" title="Talep">
        <Field label="Ad soyad" {...field("ad")}>
          <Input {...bind("ad")} />
        </Field>
        <Field label="Telefon" {...field("telefon")}>
          <Input inputMode="tel" {...bind("telefon")} />
        </Field>
        <Field label="Konu" span="full" {...field("konu")}>
          <Input {...bind("konu")} />
        </Field>
        <Field label="Adres" span="full" {...field("adres")}>
          <Textarea minRows={2} placeholder="Mahalle, sokak ve kapı numarası" {...bind("adres")} />
        </Field>
      </FormSection>
      <FormActions sticky={false}>
        <Button type="button" variant="outline">
          Vazgeç
        </Button>
        <Button type="submit">Gönder</Button>
      </FormActions>
    </FormLayout>
  );
}

/** A form longer than its window. Its "server" answers a moment later and refuses it as a whole. */
function PermitDialog() {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [refusal, setRefusal] = useState<string>();
  const send = () => {
    setSending(true);
    setRefusal(undefined);
    setTimeout(() => {
      setSending(false);
      setRefusal("Bu işyerinin sonuçlanmamış bir başvurusu var. Önce onu tamamlayın ya da geri çekin.");
    }, 600);
  };
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <StoreIcon aria-hidden />
        İşyeri açma başvurusu
      </Button>
      <WindowDialog open={open} onOpenChange={setOpen} size="sm" variant="brand">
        <WindowDialogForm onSubmit={send}>
          <WindowDialogHeader icon={StoreIcon} title="İşyeri açma başvurusu" />
          <WindowDialogBody className="grid content-start gap-(--section-gap)">
            <FormError message={refusal} />
            <SampleSections sections={businessPermit} prefix="ret-" />
          </WindowDialogBody>
          <WindowDialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" loading={sending} loadingText="Gönderiliyor…">
              Gönder
            </Button>
          </WindowDialogFooter>
        </WindowDialogForm>
      </WindowDialog>
    </>
  );
}

/** A form that chooses no layout: its window takes the size that the application's layout needs. */
function ParcelDialog() {
  const [open, setOpen] = useState(false);
  const size = formWindowSize(useFormView());
  return (
    <>
      <Button type="button" variant="outline" className="justify-self-start" onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden />
        Taşınmaz ekle
      </Button>
      <WindowDialog open={open} onOpenChange={setOpen} size={size} variant="brand">
        <WindowDialogForm onSubmit={() => setOpen(false)}>
          <WindowDialogHeader icon={MapPinIcon} title="Taşınmaz ekle" />
          <WindowDialogBody>
            <FormGroup>
              <ParcelFields />
            </FormGroup>
          </WindowDialogBody>
          <WindowDialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit">Kaydet</Button>
          </WindowDialogFooter>
        </WindowDialogForm>
      </WindowDialog>
    </>
  );
}

/** Form layout: columns, labels, spacing, sections, rows. */
export function FormLayoutPage() {
  const [application, setApplication] = useState<FormView>({
    columns: 2,
    labels: "start",
    density: "standard",
    variant: "plain",
  });
  const [view, setView] = useState<FormView>({
    columns: 3,
    labels: "top",
    density: "standard",
    variant: "card",
  });
  const [labels, setLabels] = useState<FormLabels>("start");
  const [density, setDensity] = useState<FormDensity>("compact");
  return (
    <Page
      title="Form yerleşimi"
      description="Beş alanlı bir formdan yüzlerce alanlı bir başvuruya kadar: kolonlar, etiket yeri, aralık ve görünüm bir kez seçilir, bütün alanlar ona uyar. Kolonlar ekrana değil formun kendi genişliğine göre açılır; telefonda her form tek kolondur."
    >
      <Demo
        title="Yerleşimi seçmek"
        description="Aynı form, istenen görünümde. FormViewMenu seçimi formu dolduran kişiye bırakır: her gün aynı formu giren memur sıkı ve çok kolonlu, yılda bir dolduran vatandaş rahat ve tek kolonlu ister."
        className="grid gap-(--section-gap)"
        code={`const [view, setView] = useState<FormView>({ columns: 3, labels: "top", density: "standard", variant: "card" });

<FormViewMenu value={view} onValueChange={setView} />
<FormLayout {...view}>
  <FormSection title="Başvuran">
    <Field label="TC kimlik no" required><TcknInput … /></Field>
    <Field label="Ad" required><Input … /></Field>
    …
  </FormSection>
  <FormSection title="İşyeri">
    <Field label="İşyeri unvanı" span={2} required><Input … /></Field>
    <CheckField label="Açık alan kullanıyor"><Checkbox … /></CheckField>
    <Field label="Adres" span="full"><Textarea … /></Field>
  </FormSection>
</FormLayout>`}
      >
        <div className="flex justify-end">
          <FormViewMenu value={view} onValueChange={setView} className="max-md:w-full" />
        </div>
        <FormLayout {...view}>
          <SampleSections sections={businessPermit} />
        </FormLayout>
      </Demo>

      <Demo
        title="Uygulamanın form düzeni"
        description="Uygulamanın çevresindeki FormViewProvider, kendi düzenini seçmeyen her forma aynı düzeni verir; ayar sayfasında FormViewPreview seçilen düzeni gösterir. Pencere, kolonlar sığacak kadar geniş açılır (formWindowSize). Ön izleme bir resimdir: dar yerde kolonları azalmaz, önce penceresi daralır, sonra resim küçülür."
        className="grid gap-(--section-gap)"
        code={`const [view, setView] = useState(() => parseFormView(saved));

<FormViewProvider value={view}>
  <App />
</FormViewProvider>

// Ayar sayfası
<FormViewOptions value={view} onValueChange={setView} />
<FormViewPreview value={view} />

// Kendi düzenini seçmeyen bir form
const size = formWindowSize(useFormView());
<WindowDialog open={open} onOpenChange={setOpen} size={size}>
  <WindowDialogForm onSubmit={save}>
    <WindowDialogBody>
      <FormGroup>
        <Field label="Mahalle"><Input /></Field>
        …
      </FormGroup>
    </WindowDialogBody>
  </WindowDialogForm>
</WindowDialog>`}
      >
        <FormViewProvider value={application}>
          <div className="grid items-start gap-(--section-gap) lg:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="grid gap-4">
              <FormViewOptions value={application} onValueChange={setApplication} mobile={false} />
              <ParcelDialog />
            </div>
            <FormViewPreview value={application} />
          </div>
        </FormViewProvider>
      </Demo>

      <Demo
        title="Kolonlar ve alan genişliği"
        description="columns en çok kaç kolon olacağını, span bir alanın kaç kolon kaplayacağını söyler. Yer daraldıkça kolonlar azalır, alanlar payını korur. short ile işaretlenen kısa alanlar telefonda ikişer ikişer dizilir. Bölümün eylemleri başlığının yanında durur; dar bir formda açıklama ikisinin altında bütün genişliği kaplar."
        code={`<FormLayout columns={4}>
  <FormSection
    title="Adres"
    description="Tebligat bu adrese gider. Haritada seçilen yapı ili, ilçeyi ve sokağı doldurur."
    actions={<Button type="button" variant="outline" size="sm">Haritada seç</Button>}
  >
    <Field label="İl"><Input /></Field>
    <Field label="İlçe"><Input /></Field>
    <Field label="Cadde ya da sokak" span={2}><Input /></Field>
    <Field label="Kapı no" short><Input /></Field>
    <Field label="Daire no" short><Input /></Field>
    <Field label="Posta kodu" short><Input /></Field>
    <Field label="Kat" short><Input /></Field>
    <Field label="Adres tarifi" span="full"><Textarea /></Field>
  </FormSection>
</FormLayout>`}
      >
        <FormLayout columns={4}>
          <FormSection
            id="fl-adres"
            title="Adres"
            description="Tebligat bu adrese gider. Haritada seçilen yapı ili, ilçeyi ve sokağı doldurur."
            actions={
              <Button type="button" variant="outline" size="sm">
                Haritada seç
              </Button>
            }
          >
            <Field label="İl">
              <Input defaultValue="Bursa" />
            </Field>
            <Field label="İlçe">
              <Input defaultValue="Nilüfer" />
            </Field>
            <Field label="Cadde ya da sokak" span={2}>
              <Input defaultValue="Gül Sokak" />
            </Field>
            <Field label="Kapı no" short>
              <Input defaultValue="14" />
            </Field>
            <Field label="Daire no" short>
              <Input defaultValue="3" />
            </Field>
            <Field label="Posta kodu" short>
              <Input defaultValue="16110" />
            </Field>
            <Field label="Kat" short>
              <Input defaultValue="2" />
            </Field>
            <Field label="Adres tarifi" span="full">
              <Textarea minRows={2} defaultValue="Parkın karşısı, yeşil kapı." />
            </Field>
          </FormSection>
        </FormLayout>
      </Demo>

      <Demo
        title="Etiketin yeri"
        description="Üstte: kısa ve çok kolonlu formlar, telefon. Solda: alt alta okunan ayar ve kayıt formları. Sağa yaslı: etiket kontrole değsin istenen dar formlar. Telefonda etiket her zaman üsttedir; geniş bir alan labels=&quot;top&quot; ile etiketini üstte tutar."
        className="grid gap-(--section-gap)"
        code={`<FormLayout labels="start" labelWidth="9rem" columns={2}>
  <FormSection title="Taşınmaz">
    <Field label="Ada" required><Input /></Field>
    …
    <Field label="Şerh ve beyanlar" labels="top" span="full"><Textarea /></Field>
  </FormSection>
</FormLayout>`}
      >
        <Segmented
          label="Etiketin yeri"
          value={labels}
          onValueChange={setLabels}
          options={[
            { value: "top", label: "Üstte" },
            { value: "start", label: "Solda" },
            { value: "end", label: "Sağa yaslı" },
          ]}
          className="max-w-sm"
        />
        <FormLayout labels={labels} labelWidth="8rem" columns={2}>
          <FormSection id="fl-etiket" title="Taşınmaz">
            <ParcelFields />
            <Field label="Nitelik" group>
              <RadioGroup defaultValue="arsa" className="flex min-h-9 flex-wrap items-center gap-x-5 gap-y-2">
                {["Arsa", "Bina", "Tarla"].map((n) => (
                  <div key={n} className="flex items-center gap-2">
                    <RadioGroupItem id={`fl-nitelik-${n}`} value={n.toLocaleLowerCase("tr")} />
                    <Label htmlFor={`fl-nitelik-${n}`} className="font-normal">
                      {n}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </Field>
            <CheckField label="Kat irtifakı kurulmuş">
              <Switch />
            </CheckField>
            <Field label="Şerh ve beyanlar" labels="top" span="full">
              <Textarea minRows={2} placeholder="Tapudaki şerhleri yazın" />
            </Field>
          </FormSection>
        </FormLayout>
      </Demo>

      <Demo
        title="Aralık"
        description="Sıkı: çok alan, az kaydırma. Standart: çoğu form. Rahat: az alanlı, herkese açık formlar. Kontrol yükseklikleri kullanıcının yoğunluk seçiminin üstüne uygulanır; dokunmatik ekranda hiçbiri parmak boyunun altına inmez."
        className="grid gap-(--section-gap)"
        code={`<FormLayout density="compact" columns={3}>…</FormLayout>
<FormLayout density="standard" columns={3}>…</FormLayout>
<FormLayout density="roomy" columns={3}>…</FormLayout>`}
      >
        <Segmented
          label="Aralık"
          value={density}
          onValueChange={setDensity}
          options={[
            { value: "compact", label: "Sıkı" },
            { value: "standard", label: "Standart" },
            { value: "roomy", label: "Rahat" },
          ]}
          className="max-w-sm"
        />
        <FormLayout density={density} columns={3}>
          <FormSection id="fl-aralik" title="Taşınmaz">
            <ParcelFields />
          </FormSection>
        </FormLayout>
      </Demo>

      <Demo
        title="Çizgili form"
        description="Basılı formun kutuları: alanlar çizgilerle ayrılır, kontroller kutuyu doldurur. Kâğıttan ekrana geçen beyannameler ve bir bakışta taranacak sıkı formlar için. Etiket üstteyse kutunun içinde, soldaysa gölgeli sütunda durur."
        className="grid gap-(--section-gap)"
        code={`<FormLayout variant="ruled" columns={4} density="compact">
  <FormSection title="1. Taşınmaz">…</FormSection>
</FormLayout>
<FormLayout variant="ruled" labels="start" columns={2}>
  <FormSection title="2. Beyan eden">…</FormSection>
</FormLayout>`}
      >
        <FormLayout variant="ruled" columns={4} density="compact">
          <FormSection id="fl-cizgili-1" title="1. Taşınmaz">
            <ParcelFields />
            <Field label="Arsa payı" short error="Payı 1/4 gibi yazın.">
              <Input defaultValue="14" />
            </Field>
            <Field label="Kullanım" short htmlFor="fl-kullanim">
              <Select defaultValue="konut">
                <SelectTrigger id="fl-kullanim" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="konut">Konut</SelectItem>
                  <SelectItem value="isyeri">İşyeri</SelectItem>
                  <SelectItem value="arsa">Arsa</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <CheckField label="Elektrik bağlı" short>
              <Checkbox defaultChecked />
            </CheckField>
            <CheckField label="Su bağlı" short>
              <Checkbox defaultChecked />
            </CheckField>
            <CheckField label="Doğal gaz bağlı">
              <Checkbox />
            </CheckField>
            <CheckField label="Asansör var">
              <Checkbox />
            </CheckField>
          </FormSection>
        </FormLayout>
        <FormLayout variant="ruled" labels="start" labelWidth="9rem" columns={2}>
          <FormSection id="fl-cizgili-2" title="2. Beyan eden">
            <Field label="Ad soyad" required>
              <Input defaultValue="Ayşe Yıldız" />
            </Field>
            <Field label="TC kimlik no" required>
              <Input defaultValue="10000000146" inputMode="numeric" />
            </Field>
            <Field label="Telefon" hint="Beyanla ilgili buradan aranırsınız.">
              <Input defaultValue="0532 123 45 67" />
            </Field>
            <Field label="E-posta">
              <Input defaultValue="ayse@ornek.com" />
            </Field>
            <Field label="Adres" span="full">
              <Textarea minRows={2} defaultValue="Özlüce Mah. Gül Sok. No: 14, Nilüfer/Bursa" />
            </Field>
          </FormSection>
        </FormLayout>
      </Demo>

      <Demo
        title="Bölümler"
        description="heading=&quot;start&quot; başlığı alanların soluna alır (ayar sayfaları). collapsible bölüm katlanır; katlı alanlar formda kalır, tarayıcının sayfada bul özelliği onları da bulup açar. FormGroup bölümün içinde küçük başlıklı bir grup kurar."
        code={`<FormLayout variant="card">
  <FormSection heading="start" title="Belediye" description="Çıktılarda görünen ad ve iletişim bilgileri.">…</FormSection>
  <FormSection title="Yapı denetimi" collapsible>
    <FormGroup title="Kuruluş" columns={3}>…</FormGroup>
    <FormGroup title="Sözleşme" columns={3}>…</FormGroup>
  </FormSection>
  <FormSection title="Şantiye" collapsible defaultOpen={false}>…</FormSection>
</FormLayout>`}
      >
        <FormLayout variant="card">
          <FormSection
            id="fl-belediye"
            heading="start"
            title="Belediye"
            description="Çıktılarda görünen ad ve iletişim bilgileri."
          >
            <Field label="Belediye adı" span="full">
              <Input defaultValue="Nilüfer Belediyesi" placeholder="Resmî yazışmalardaki adıyla" />
            </Field>
            <Field label="Telefon">
              <Input defaultValue="0224 441 00 00" />
            </Field>
            <Field label="KEP adresi">
              <Input defaultValue="belediye@hs01.kep.tr" />
            </Field>
          </FormSection>
          <FormSection id="fl-denetim" title="Yapı denetimi" collapsible>
            <FormGroup title="Kuruluş" columns={3}>
              <Field label="Unvan">
                <Input defaultValue="Nilüfer Yapı Denetim" />
              </Field>
              <Field label="İzin belge no" short>
                <Input defaultValue="1684" />
              </Field>
              <Field label="Vergi no" short>
                <Input defaultValue="6310254871" />
              </Field>
            </FormGroup>
            <FormGroup title="Sözleşme" columns={3}>
              <Field label="Sözleşme no">
                <Input defaultValue="YD-2026-402" />
              </Field>
              <Field label="Bedel">
                <Input defaultValue="286.400" inputMode="decimal" />
              </Field>
              <CheckField label="Damga vergisi ödendi">
                <Checkbox defaultChecked />
              </CheckField>
            </FormGroup>
          </FormSection>
          <FormSection id="fl-santiye" title="Şantiye" collapsible defaultOpen={false}>
            <Field label="Şantiye şefi">
              <Input defaultValue="Barış Tuncer" />
            </Field>
            <Field label="Oda sicil no">
              <Input defaultValue="77341" />
            </Field>
          </FormSection>
        </FormLayout>
      </Demo>

      <Demo
        title="Tekrarlanan kayıtlar"
        description="Hissedarlar, bağımsız bölümler, fatura kalemleri: yer varsa hücrelerine yazılan bir tablo, telefonda her kayıt etiketli bir kart. Satır eklenince imleç yeni satıra gider."
        code={`<FormRows
  label="Hissedarlar"
  rows={owners}
  rowKey={(o) => o.id}
  rowTitle={(o, i) => o.ad || \`\${i + 1}. hissedar\`}
  columns={[
    { id: "ad", header: "Ad soyad", width: "2fr", required: true, cell: (o, i) => <Input value={o.ad} … /> },
    { id: "tckn", header: "TC kimlik no", error: (o) => (o.tckn.length === 11 ? undefined : "11 hane yazın."), cell: … },
    { id: "hisse", header: "Hisse", width: "6rem", short: true, cell: … },
    { id: "bedel", header: "Bedel (₺)", width: "9rem", short: true, footer: formatMoney(total), cell: … },
  ]}
  onAdd={add}
  onRemove={remove}
  addLabel="Hissedar ekle"
/>`}
      >
        <Owners />
      </Demo>

      <Demo
        title="Hatalar ve alt çubuk"
        description="Boş gönderin: özet hataları sıralar, imleç ilk hataya gider, çubuktaki düğme sıradakine geçer. Bu formda Enter sonraki alana, Shift+Enter öncekine geçer (enterKey=&quot;next&quot;)."
        code={`<FormLayout variant="card" enterKey="next" onSubmit={save}>
  <FormErrorSummary />
  <FormSection title="Talep">
    <Field label="Ad soyad" required filled={isFilled(ad)} error={errors.ad}>
      <Input value={ad} onChange={…} />
    </Field>
    …
  </FormSection>
  <FormActions>
    <Button type="button" variant="outline">Vazgeç</Button>
    <Button type="submit">Gönder</Button>
  </FormActions>
</FormLayout>`}
      >
        <CheckedForm />
      </Demo>

      <Demo
        title="Formun bütünüyle ilgili hata"
        description="Hiçbir alana ait olmayan ileti, alanların üstünde durur. Formu aşağıdayken gönderin: sunucunun iletisi görünür yere gelir. Hatalı bir alan varsa önce ona gidilir."
        code={`<WindowDialogForm onSubmit={send}>
  <WindowDialogHeader icon={StoreIcon} title="İşyeri açma başvurusu" />
  <WindowDialogBody className="grid content-start gap-(--section-gap)">
    <FormError message={refusal} />
    <FormSection title="Başvuran">…</FormSection>
    <FormSection title="İşyeri">…</FormSection>
  </WindowDialogBody>
  <WindowDialogFooter>
    <Button type="submit" loading={sending}>Gönder</Button>
  </WindowDialogFooter>
</WindowDialogForm>`}
      >
        <PermitDialog />
      </Demo>

      <Demo
        title="Yüzlerce alan"
        description="nav bölüm menüsünü ve alan aramasını ekler: geniş ekranda formun solunda, telefonda alt çubuktaki düğmede. flow=&quot;paged&quot; bölümleri teker teker gösterir."
        code={`<FormLayout nav columns={4} density="compact" variant="card" enterKey="next" onSubmit={save}>
  <FormErrorSummary />
  <FormSection id="basvuru" title="Başvuru" collapsible>…</FormSection>
  <FormSection id="tasinmaz" title="Taşınmaz" collapsible>…</FormSection>
  …
  <FormActions>
    <Button type="submit">Kaydet</Button>
  </FormActions>
</FormLayout>`}
      >
        <p className="text-muted-foreground text-sm">
          Tam sayfa örneği: yaklaşık 280 alanlı bir yapı ruhsatı başvurusu.
        </p>
        <Button asChild variant="outline">
          <a href="#/big-form">Büyük formu aç</a>
        </Button>
      </Demo>
    </Page>
  );
}
