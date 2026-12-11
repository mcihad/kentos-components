import { Field } from "@kentos/components/common/field";
import { Segmented } from "@kentos/components/common/segmented";
import {
  type SignatureData,
  SignaturePad,
  type SignaturePoint,
  type SignatureStroke,
  signatureToSvg,
} from "@kentos/components/common/signature-pad";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@kentos/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Switch } from "@kentos/components/ui/switch";
import { Textarea } from "@kentos/components/ui/textarea";
import { Toggle } from "@kentos/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@kentos/components/ui/toggle-group";
import { BoldIcon, ItalicIcon, ListIcon, MoonIcon, SunIcon, TableIcon, UnderlineIcon } from "lucide-react";
import { useState } from "react";
import { Demo, Page } from "../demo";

// A sample signature so the pad shows one without anybody drawing: a looped
// capital, a wavy name, an underline and a dot. Each stroke is x, y pairs as
// 0–1 fractions of the pad.
const strokeOf = (xy: number[]): SignatureStroke =>
  Array.from({ length: xy.length / 2 }, (_, i): SignaturePoint => [xy[2 * i] ?? 0, xy[2 * i + 1] ?? 0]);

const sampleSignature: SignatureData = {
  ratio: 2,
  strokes: [
    strokeOf([
      0.055, 0.367, 0.054, 0.489, 0.069, 0.604, 0.099, 0.692, 0.139, 0.741, 0.183, 0.741, 0.224, 0.695, 0.256,
      0.611, 0.274, 0.503, 0.275, 0.391, 0.26, 0.292, 0.232, 0.223, 0.195, 0.195, 0.158, 0.211, 0.126, 0.269,
      0.105, 0.357, 0.1, 0.46,
    ]),
    strokeOf([
      0.24, 0.58, 0.261, 0.699, 0.281, 0.723, 0.302, 0.635, 0.323, 0.502, 0.344, 0.421, 0.364, 0.448, 0.385,
      0.555, 0.406, 0.657, 0.426, 0.676, 0.447, 0.6, 0.468, 0.486, 0.489, 0.418, 0.509, 0.44, 0.53, 0.53,
      0.551, 0.615, 0.571, 0.63, 0.592, 0.566, 0.613, 0.471, 0.634, 0.414, 0.654, 0.433, 0.675, 0.505, 0.696,
      0.572, 0.716, 0.583, 0.737, 0.531, 0.758, 0.455, 0.779, 0.411, 0.799, 0.425, 0.82, 0.48,
    ]),
    strokeOf([0.08, 0.86, 0.2, 0.83, 0.34, 0.8, 0.5, 0.77, 0.66, 0.74, 0.8, 0.7, 0.92, 0.64]),
    strokeOf([0.58, 0.27]),
  ],
};

/** Form controls and the Field wrapper. */
export function FormsPage() {
  const [view, setView] = useState<"list" | "table">("list");
  const [some, setSome] = useState<boolean | "indeterminate">("indeterminate");
  const [notify, setNotify] = useState(true);
  const [signature, setSignature] = useState<SignatureData | null>(sampleSignature);
  return (
    <Page
      title="Form elemanları"
      description={
        <>
          Her kontrol bir etiketle gelir; <code className="font-mono">Field</code> etiketi, kontrolü ve
          altındaki ipucunu ya da hata mesajını bir arada tutar. Hata mesajları ne olduğunu ve nasıl
          düzeltileceğini söyler. Form genişliği okunur kalması için{" "}
          <code className="font-mono">max-w-2xl</code> civarında tutulur.
        </>
      }
    >
      <Demo
        title="Metin alanları ve Field"
        className="grid w-full max-w-xl gap-4"
        code={`<Field label="Proje adı" htmlFor="name" hint="Hata kısa kimlikleri bu adla başlar.">
  <Input id="name" placeholder="Kalem" />
</Field>
<Field label="E-posta" htmlFor="email" error="Geçerli bir e-posta adresi yazın.">
  <Input id="email" type="email" aria-invalid />
</Field>
<Field label="Notlar" htmlFor="notes">
  <Textarea id="notes" />
</Field>`}
      >
        <Field label="Proje adı" htmlFor="f-name" hint="Hata kısa kimlikleri bu adla başlar.">
          <Input id="f-name" placeholder="Kalem" />
        </Field>
        <Field label="E-posta" htmlFor="f-email" error="Geçerli bir e-posta adresi yazın.">
          <Input id="f-email" type="email" defaultValue="ayse@" aria-invalid />
        </Field>
        <Field label="Notlar" htmlFor="f-notes">
          <Textarea id="f-notes" placeholder="Müşteriyle ilgili notlar" />
        </Field>
        <Field label="Devre dışı" htmlFor="f-off">
          <Input id="f-off" disabled defaultValue="Değiştirilemez" />
        </Field>
      </Demo>
      <Demo
        title="Seçim kutusu"
        description="Kısa seçenek listeleri için. Telefonda liste alttan açılan bir sayfa olur; uzun ya da aranabilir listeler için Combobox kullanın."
        className="grid w-full max-w-xl gap-4"
        code={`<Field label="Ortam" htmlFor="ortam">
<Select defaultValue="production">
  <SelectTrigger id="ortam" className="w-full"><SelectValue /></SelectTrigger>
  <SelectContent>
    <SelectItem value="production">production</SelectItem>
    <SelectItem value="staging">staging</SelectItem>
  </SelectContent>
</Select>
</Field>`}
      >
        <Field label="Ortam" htmlFor="ortam">
          <Select defaultValue="production">
            <SelectTrigger id="ortam" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="production">production</SelectItem>
              <SelectItem value="staging">staging</SelectItem>
              <SelectItem value="development">development</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </Demo>
      <Demo
        title="Onay kutusu, anahtar ve radyo grubu"
        description="Hemen etkili olan ayarlarda anahtar (Switch), formla kaydedilenlerde onay kutusu kullanın."
        className="grid gap-5"
        code={`<div className="flex items-center gap-2.5">
  <Checkbox id="mail" defaultChecked />
  <Label htmlFor="mail">Bağlantıyı e-postayla da gönder</Label>
</div>
<div className="flex items-center gap-2.5">
  <Switch id="notify" checked={notify} onCheckedChange={setNotify} />
  <Label htmlFor="notify">Bildirimleri aç</Label>
</div>
<Switch size="lg" onIcon={MoonIcon} offIcon={SunIcon} aria-label="Gece görünümü" />
<Switch pending checked aria-label="Kaydediliyor" />
<RadioGroup defaultValue="full">
  <div className="flex items-center gap-2.5">
    <RadioGroupItem value="full" id="ip-full" />
    <Label htmlFor="ip-full">Tam adres</Label>
  </div>
</RadioGroup>`}
      >
        <div className="flex items-center gap-2.5">
          <Checkbox id="f-mail" defaultChecked />
          <Label htmlFor="f-mail" className="font-normal">
            Bağlantıyı e-postayla da gönder
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Checkbox id="f-some" checked={some} onCheckedChange={setSome} />
          <Label htmlFor="f-some" className="font-normal">
            Bir kısmı seçili
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch id="f-notify" checked={notify} onCheckedChange={setNotify} />
          <Label htmlFor="f-notify" className="font-normal">
            Bildirimleri aç ({notify ? "açık" : "kapalı"})
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch id="f-night" onIcon={MoonIcon} offIcon={SunIcon} size="lg" defaultChecked />
          <Label htmlFor="f-night" className="font-normal">
            Gece görünümü
          </Label>
        </div>
        <div className="flex items-center gap-2.5">
          <Switch id="f-saving" pending checked />
          <Label htmlFor="f-saving" className="font-normal">
            Kaydediliyor
          </Label>
        </div>
        <RadioGroup defaultValue="full" className="gap-2.5">
          {[
            ["full", "Tam adres"],
            ["anon", "Anonimleştirilmiş"],
            ["none", "Saklanmasın"],
          ].map(([v, l]) => (
            <div key={v} className="flex items-center gap-2.5">
              <RadioGroupItem value={v ?? ""} id={`f-ip-${v}`} />
              <Label htmlFor={`f-ip-${v}`} className="font-normal">
                {l}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </Demo>
      <Demo
        title="Segment seçici"
        description="Segmented, birkaç seçenekten birini seçen yerel radyo düğmeleridir; klavyeyle ok tuşlarıyla gezilir."
        code={`<Segmented
  label="Görünüm"
  value={view}
  onChange={setView}
  options={[
    { value: "list", label: "Liste", icon: ListIcon },
    { value: "table", label: "Tablo", icon: TableIcon },
  ]}
/>`}
      >
        <Segmented
          label="Görünüm"
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: "Liste", icon: ListIcon },
            { value: "table", label: "Tablo", icon: TableIcon },
          ]}
        />
      </Demo>
      <Demo
        title="Geçiş düğmeleri"
        code={`<Toggle aria-label="Kalın"><BoldIcon /></Toggle>
<ToggleGroup type="multiple" variant="outline">
  <ToggleGroupItem value="i" aria-label="İtalik"><ItalicIcon /></ToggleGroupItem>
  <ToggleGroupItem value="u" aria-label="Altı çizili"><UnderlineIcon /></ToggleGroupItem>
</ToggleGroup>`}
      >
        <Toggle aria-label="Kalın">
          <BoldIcon />
        </Toggle>
        <ToggleGroup type="multiple" variant="outline">
          <ToggleGroupItem value="i" aria-label="İtalik">
            <ItalicIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="u" aria-label="Altı çizili">
            <UnderlineIcon />
          </ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" defaultValue="person">
          <ToggleGroupItem value="person" className="px-4">
            Kişi
          </ToggleGroupItem>
          <ToggleGroupItem value="customer" className="px-4">
            Müşteri
          </ToggleGroupItem>
        </ToggleGroup>
      </Demo>
      <Demo
        title="İmza alanı"
        description="Teslim ve tebligat tutanakları için: parmak, kalem ya da fareyle imzalanır. Telefonda yalnızca imza yüzeyi kaydırmayı durdurur, sayfanın geri kalanı normal kayar; Geri al ve Temizle düğmeleri 40 piksel yüksekliktedir. Değer düz çizgi verisidir (boşken null) ve signatureToSvg ile kaydedilecek ya da gösterilecek bir SVG'ye çevrilir."
        className="grid w-full max-w-xl gap-4"
        code={`const [signature, setSignature] = useState<SignatureData | null>(…);

<p id="receiver-label" className="font-medium text-sm">Teslim alan imzası</p>
<SignaturePad
  aria-labelledby="receiver-label"
  value={signature}
  onValueChange={setSignature}
/>
<div dangerouslySetInnerHTML={{ __html: signatureToSvg(signature) }} />`}
      >
        <div className="grid gap-1.5">
          <p id="f-sig-label" className="font-medium text-sm">
            Teslim alan imzası
          </p>
          <SignaturePad aria-labelledby="f-sig-label" value={signature} onValueChange={setSignature} />
        </div>
        <div className="grid gap-1.5">
          <p className="text-muted-foreground text-xs">
            Kaydedilecek SVG
            {signature ? ` · ${signature.strokes.length} çizgi` : ""}
          </p>
          {signature ? (
            <div
              className="h-16 text-strong [&_svg]:h-full [&_svg]:w-auto"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: signatureToSvg builds the markup from numbers and escaped attributes.
              dangerouslySetInnerHTML={{ __html: signatureToSvg(signature) }}
            />
          ) : (
            <p className="text-sm text-subtle">İmza atılmadı.</p>
          )}
        </div>
      </Demo>
      <Demo
        title="İmza alanı: boş ve zorunlu"
        description="Boşken yüzeyde çizgi ve “Buraya imzalayın” yazar; ilk çizgiyle yazı kaybolur. Zorunlu bir alan aria-invalid ile kırmızı çerçeve alır, hata metni Field gibi altında durur."
        className="grid w-full max-w-xl gap-5"
        code={`<SignaturePad aria-label="Tebliğ alan imzası" height={9} />

<SignaturePad aria-label="Zorunlu imza" height={9} aria-invalid aria-describedby="sig-error" />
<p id="sig-error" role="alert" className="text-destructive text-xs">İmza gerekli.</p>`}
      >
        <SignaturePad aria-label="Tebliğ alan imzası" height={9} />
        <div className="grid gap-1.5">
          <SignaturePad aria-label="Zorunlu imza" height={9} aria-invalid aria-describedby="f-sig-error" />
          <p id="f-sig-error" role="alert" className="text-destructive text-xs">
            İmza gerekli.
          </p>
        </div>
      </Demo>
      <Demo
        title="İmza alanı: devre dışı ve salt okunur"
        description="disabled soluk görünür ve çizdirmez; düğmeler kapalı kalır. readOnly kayıtlı imzayı düğmesiz gösterir, kayıt ekranları için."
        className="grid w-full gap-5 md:grid-cols-2"
        code={`<SignaturePad aria-label="Devre dışı imza" height={9} disabled />
<SignaturePad aria-label="Kayıtlı imza" height={9} readOnly value={saved} />`}
      >
        <SignaturePad aria-label="Devre dışı imza" height={9} disabled />
        <SignaturePad aria-label="Kayıtlı imza" height={9} readOnly value={sampleSignature} />
      </Demo>
    </Page>
  );
}
