import { CurrencyInput } from "@kentos/components/common/currency-input";
import { DatePicker } from "@kentos/components/common/date-picker";
import { CheckField, Field } from "@kentos/components/common/field";
import { PhoneInput } from "@kentos/components/common/phone-input";
import { TcknInput } from "@kentos/components/common/tckn-input";
import { type FormSpan, isFilled } from "@kentos/components/lib/form-layout";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import { Textarea } from "@kentos/components/ui/textarea";
import { memo } from "react";

/*
 * Sample forms for the form layout pages. A real application has its fields
 * as components or in its own schema; here one line per field keeps a
 * 250-field form readable:
 *
 *   Ada no* ~ @n =1204      required, short, a number, filled with 1204
 *   Adres ^f @t             the whole row, a text area
 *   Yakıt @s(Doğal gaz/Kömür)  a select
 *
 * Types: @n number, @m money, @d date, @t text area, @c check box, @p phone,
 * @k TC kimlik no, @s(…) select; text without one.
 */

export type SampleValue = string | number | boolean | Date | null;

export type SampleField = {
  id: string;
  label: string;
  type: "text" | "number" | "money" | "date" | "area" | "check" | "phone" | "tckn" | "select";
  options: string[];
  required: boolean;
  short: boolean;
  span: FormSpan;
  initial: SampleValue;
};

export type SampleGroup = { title?: string; fields: SampleField[] };
export type SampleSection = { id: string; title: string; description?: string; groups: SampleGroup[] };

const types: Record<string, SampleField["type"]> = {
  n: "number",
  m: "money",
  d: "date",
  t: "area",
  c: "check",
  p: "phone",
  k: "tckn",
  s: "select",
};

/** Reads one line of a sample form. */
export function parseField(line: string, prefix: string, at: number): SampleField {
  const [spec = "", given] = line.split(" =");
  const type = types[/@(\w)/.exec(spec)?.[1] ?? ""] ?? "text";
  const span = /\^(\w)/.exec(spec)?.[1];
  return {
    id: `${prefix}-${at}`,
    label: spec.replace(/\s*(?:@\w(?:\([^)]*\))?|\^\w|~|\*)/g, "").trim(),
    type,
    options: /@s\(([^)]*)\)/.exec(spec)?.[1]?.split("/") ?? [],
    required: spec.includes("*"),
    short: spec.includes("~"),
    span: span === "f" ? "full" : span ? (Number(span) as FormSpan) : 1,
    initial:
      given === undefined
        ? type === "check"
          ? false
          : type === "date" || type === "money"
            ? null
            : ""
        : type === "check"
          ? true
          : type === "date"
            ? new Date(given)
            : type === "money"
              ? Number(given)
              : given,
  };
}

/** Reads a sample section: a line per field, "# Başlık" starts a group. */
export function parseSection(id: string, title: string, lines: string, description?: string): SampleSection {
  const groups: SampleGroup[] = [];
  let at = 0;
  for (const line of lines.split("\n").map((l) => l.trim())) {
    if (!line) continue;
    if (line.startsWith("# ")) {
      groups.push({ title: line.slice(2), fields: [] });
      continue;
    }
    if (!groups.length) groups.push({ fields: [] });
    groups.at(-1)?.fields.push(parseField(line, id, at));
    at += 1;
  }
  return { id, title, description, groups };
}

/** One field of a sample form. Memoised: typing in one of 250 renders that one. */
export const SampleFormField = memo(function SampleFormField({
  field,
  value,
  error,
  onChange,
}: {
  field: SampleField;
  value: SampleValue;
  error?: string;
  onChange: (id: string, value: SampleValue) => void;
}) {
  const placement = {
    label: field.label,
    span: field.span,
    short: field.short,
    required: field.required,
    filled: isFilled(value),
    error,
  };
  const set = (next: SampleValue) => onChange(field.id, next);
  if (field.type === "check") {
    return (
      <CheckField {...placement}>
        <Checkbox checked={value === true} onCheckedChange={(on) => set(on === true)} />
      </CheckField>
    );
  }
  if (field.type === "select") {
    return (
      <Field {...placement} htmlFor={field.id}>
        <Select value={String(value ?? "")} onValueChange={set}>
          <SelectTrigger id={field.id} className="w-full" aria-invalid={!!error}>
            <SelectValue placeholder="Seçin" />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    );
  }
  return (
    <Field {...placement}>
      {field.type === "date" ? (
        <DatePicker value={value instanceof Date ? value : null} onValueChange={set} editable clearable />
      ) : field.type === "money" ? (
        <CurrencyInput value={typeof value === "number" ? value : null} onValueChange={set} />
      ) : field.type === "area" ? (
        <Textarea minRows={2} value={String(value ?? "")} onChange={(e) => set(e.target.value)} />
      ) : field.type === "phone" ? (
        <PhoneInput value={String(value ?? "")} onValueChange={set} />
      ) : field.type === "tckn" ? (
        <TcknInput value={String(value ?? "")} onValueChange={set} />
      ) : (
        <Input
          inputMode={field.type === "number" ? "decimal" : undefined}
          value={String(value ?? "")}
          onChange={(e) => set(e.target.value)}
          autoComplete="off"
        />
      )}
    </Field>
  );
});

/** The values a sample form starts with, by field id. */
export function initialValues(sections: readonly SampleSection[]): Record<string, SampleValue> {
  return Object.fromEntries(
    sections.flatMap((s) => s.groups.flatMap((g) => g.fields.map((f) => [f.id, f.initial]))),
  );
}

/** A building permit application, as municipalities ask for it. */
export const buildingPermit: SampleSection[] = [
  parseSection(
    "basvuru",
    "Başvuru",
    `Başvuru no =2026/1184
     Başvuru tarihi* @d =2026-11-26
     Ruhsat türü* @s(Yeni yapı/İlave yapı/Tadilat/Güçlendirme/İstinat duvarı/Yenileme) =Yeni yapı
     Başvuru şekli* @s(e-Devlet/Şahsen/Vekâleten) =e-Devlet
     Evrak kayıt no =48213
     Evrak tarihi @d =2026-11-26
     İlgili birim @s(İmar ve Şehircilik/Yapı Kontrol/Plan ve Proje) =İmar ve Şehircilik
     Dosya sorumlusu =Elif Aydın
     Öncelik @s(Normal/Acele/Süreli) =Normal
     Son işlem tarihi @d
     Başvuru açıklaması @t ^f`,
  ),
  parseSection(
    "sahip",
    "Başvuru sahibi",
    `Kişi türü* @s(Gerçek kişi/Tüzel kişi/Kamu kurumu) =Gerçek kişi
     TC kimlik no* @k =10000000146
     Ad* =Mehmet
     Soyad* =Korkmaz
     Doğum tarihi @d =1974-03-12
     Vergi dairesi
     Vergi no ~
     Uyruk @s(T.C./Diğer) =T.C.
     Cep telefonu* @p =5321234567
     Sabit telefon @p
     E-posta* =m.korkmaz@ornek.com
     KEP adresi
     İl* =Bursa
     İlçe* =Nilüfer
     Mahalle* =Özlüce
     Cadde ya da sokak ^2 =Gül Sokak
     Kapı no* ~ =14
     Daire no ~ =3
     Posta kodu ~ =16110
     Tebligat adresi @t ^f
     SMS ile bilgilendir @c =1
     E-posta ile bilgilendir @c =1
     KEP ile tebligat istiyor @c`,
    "Ruhsatın düzenleneceği kişi ya da kurum.",
  ),
  parseSection(
    "vekil",
    "Vekil",
    `TC kimlik no @k
     Ad soyad
     Vekâletname tarihi @d
     Yevmiye no ~
     Noter ^2
     Cep telefonu @p
     E-posta
     Vekâlet kapsamı @t ^f`,
    "Başvuru vekâleten yapılıyorsa doldurulur.",
  ),
  parseSection(
    "tasinmaz",
    "Taşınmaz",
    `İl* =Bursa
     İlçe* =Nilüfer
     Mahalle* =Özlüce
     Mevkii =Değirmenüstü
     Pafta ~ =H21C
     Ada* ~ =1204
     Parsel* ~ =7
     Tapu alanı (m²)* ~ @n =842,50
     Tapu cinsi @s(Arsa/Tarla/Bahçe/Kargir bina) =Arsa
     Tapu tarihi @d =2019-06-04
     Yevmiye no ~ =11872
     Cilt no ~ =94
     Sahife no ~ =9288
     Hisse oranı ~ =1/1
     Arsa payı ~
     Kat irtifakı tarihi @d
     Kat irtifakı kurulmuş @c
     İpotek var @c
     Kamulaştırma şerhi var @c
     Paylı mülkiyet @c
     Şerh ve beyanlar @t ^f`,
    "Tapu kaydındaki bilgiler.",
  ),
  parseSection(
    "imar",
    "İmar durumu",
    `Plan adı ^2 =Özlüce 1/1000 uygulama imar planı
     Plan ölçeği @s(1:1000/1:5000/1:25000) =1:1000
     Plan onay tarihi @d =2021-02-18
     Fonksiyon* @s(Konut/Ticaret/Konut ve ticaret/Sanayi/Sosyal tesis) =Konut
     Yapı nizamı* @s(Ayrık/Bitişik/Blok) =Ayrık
     TAKS* ~ @n =0,30
     KAKS* ~ @n =1,20
     En çok yükseklik (m)* ~ @n =15,50
     En çok kat ~ @n =5
     Ön bahçe (m) ~ @n =5
     Yan bahçe (m) ~ @n =3
     Arka bahçe (m) ~ @n =3
     Bina derinliği (m) ~ @n
     Terk alanı (m²) ~ @n
     İhdas alanı (m²) ~ @n
     İmar durumu no =2026/771
     İmar durumu tarihi @d =2026-10-02
     18. madde uygulaması yapılmış @c =1
     Sit alanında @c
     Kıyı kanunu kapsamında @c
     Hava mania hattında @c`,
  ),
  parseSection(
    "yapi",
    "Yapı",
    `Yapı adı =Gül Apartmanı
     Blok no ~ =A
     Yapı sınıfı* @s(I/II/III/IV/V) =III
     Yapı grubu* @s(A/B/C) =B
     Kullanım amacı* @s(Konut/Ticaret/Ofis/Eğitim/Sağlık/Sanayi) =Konut
     Taşıyıcı sistem* @s(Betonarme karkas/Çelik/Yığma/Prefabrik/Ahşap) =Betonarme karkas
     Döşeme @s(Plak/Asmolen/Kirişsiz) =Plak
     Duvar dolgusu @s(Tuğla/Gazbeton/Bims) =Gazbeton
     Çatı @s(Kiremit/Teras/Metal kaplama) =Kiremit
     Dış cephe @s(Mantolama/Giydirme cephe/Sıva) =Mantolama
     Yol altı kat ~ @n =1
     Yol üstü kat* ~ @n =5
     Toplam kat* ~ @n =6
     Yapı yüksekliği (m)* ~ @n =15,20
     Bina oturum kotu ~ @n
     Subasman kotu ~ @n
     Bağımsız bölüm* ~ @n =10
     Konut sayısı ~ @n =10
     İşyeri sayısı ~ @n =0
     Asansör sayısı ~ @n =1
     Kapalı otopark ~ @n =8
     Açık otopark ~ @n =4
     Sığınak var @c =1
     Yüzme havuzu var @c
     Su deposu var @c =1
     Hidrofor var @c =1`,
  ),
  parseSection(
    "alan",
    "Yapı alanları (m²)",
    `Taban alanı* ~ @n =248,40
     Toplam inşaat alanı* ~ @n =1684
     Emsale giren alan* ~ @n =1011
     Emsal dışı alan ~ @n =673
     Konut alanı ~ @n =1380
     Ticari alan ~ @n
     Ofis alanı ~ @n
     Ortak alan ~ @n =196
     Kapalı otopark alanı ~ @n =212
     Açık otopark alanı ~ @n =60
     Sığınak alanı ~ @n =48
     Depo alanı ~ @n
     Tesisat alanı ~ @n =22
     Merdiven ve asansör ~ @n =94
     Balkon alanı ~ @n =160
     Teras alanı ~ @n
     Bahçe alanı ~ @n =534
     Yeşil alan ~ @n =380`,
  ),
  parseSection(
    "muellif",
    "Proje müellifleri",
    ["Mimari", "Statik", "Elektrik", "Mekanik"]
      .map(
        (title, i) => `# ${title} proje
     Ad soyad* ${["=Selin Arıkan", "=Barış Tuncer", "", ""][i]}
     TC kimlik no* @k
     Oda sicil no* ~ ${["=48120", "=77341", "", ""][i]}
     Büro tescil no ~
     Proje tarihi @d
     Onay tarihi @d`,
      )
      .join("\n"),
  ),
  parseSection(
    "denetim",
    "Yapı denetimi",
    `Kuruluş unvanı* ^2 =Nilüfer Yapı Denetim Ltd. Şti.
     İzin belge no* ~ =1684
     Vergi no ~
     Sözleşme no =YD-2026-402
     Sözleşme tarihi @d
     Hizmet bedeli @m =286400
     Denetçi mimar
     Denetçi inşaat mühendisi
     Denetçi elektrik mühendisi
     Denetçi makine mühendisi
     Kontrol elemanı
     Laboratuvar ^2
     Laboratuvar izin no ~`,
  ),
  parseSection(
    "yuklenici",
    "Yüklenici",
    `Unvan* ^2
     Vergi dairesi
     Vergi no* ~
     Yetki belge no* ~
     Yetki belgesi grubu @s(A/B/C/D/E/F/G/H)
     Ticaret sicil no ~
     SGK işyeri no
     Telefon* @p
     E-posta
     Sözleşme tarihi @d
     Sözleşme bedeli @m
     Adres @t ^f`,
  ),
  parseSection(
    "santiye",
    "Şantiye",
    `Şantiye şefi*
     TC kimlik no* @k
     Oda sicil no ~
     Sözleşme tarihi @d
     İşe başlama tarihi @d
     Öngörülen bitiş @d
     İş güvenliği uzmanı
     Uzman belge no ~
     Şantiye elektriği bağlandı @c
     Şantiye suyu bağlandı @c
     İş yeri bildirgesi verildi @c
     Çevre duvarı yapıldı @c`,
  ),
  parseSection(
    "zemin",
    "Zemin ve deprem",
    `Zemin etüdü firması* ^2
     Etüt tarihi* @d
     Rapor no ~
     Yerel zemin sınıfı* @s(ZA/ZB/ZC/ZD/ZE/ZF)
     Deprem tasarım sınıfı @s(1/2/3/4)
     Bina önem katsayısı ~ @n
     Yeraltı su seviyesi (m) ~ @n
     Taşıma gücü (kN/m²) ~ @n
     Temel türü @s(Radyal/Sürekli/Tekil/Kazıklı)
     Temel derinliği (m) ~ @n
     Sıvılaşma riski var @c
     Zemin iyileştirmesi gerekli @c
     İksa projesi var @c`,
  ),
  parseSection(
    "yangin",
    "Yangın güvenliği",
    `Bina tehlike sınıfı @s(Düşük/Orta/Yüksek)
     Yangın merdiveni sayısı ~ @n
     Kaçış yolu uzunluğu (m) ~ @n
     Yangın dolabı sayısı ~ @n
     Söndürme sistemi @s(Yok/Yağmurlama/Gazlı)
     İtfaiye görüş tarihi @d
     İtfaiye görüş no
     Yangın su deposu (m³) ~ @n
     Yangın algılama sistemi var @c
     Acil aydınlatma var @c
     İtfaiye su alma ağzı var @c
     Paratoner var @c`,
  ),
  parseSection(
    "enerji",
    "Enerji ve çevre",
    `Isıtma sistemi @s(Bireysel/Merkezi/Bölgesel) =Merkezi
     Yakıt @s(Doğal gaz/Elektrik/Güneş/Kömür) =Doğal gaz
     Soğutma sistemi @s(Yok/Bireysel/Merkezi)
     Sıcak su @s(Kombi/Merkezi/Güneş)
     Enerji sınıfı @s(A/B/C/D)
     Enerji kimlik belgesi no
     Isı yalıtım kalınlığı (cm) ~ @n
     Güneş paneli gücü (kW) ~ @n
     Yağmur suyu deposu (m³) ~ @n
     Ağaç sayısı ~ @n
     Kesilecek ağaç ~ @n
     Atık yönetim planı no
     ÇED gerekli değil belgesi var @c
     Elektrikli araç şarjı var @c`,
  ),
  parseSection(
    "erisim",
    "Engelsiz erişim",
    `Rampa eğimi (%) ~ @n
     Rampa genişliği (cm) ~ @n
     Asansör kabin genişliği (cm) ~ @n
     Engelli otoparkı ~ @n
     Hissedilebilir yüzey var @c
     Sesli uyarı sistemi var @c
     Engelli tuvaleti var @c
     Korkuluk ve tutunma barı var @c`,
  ),
  parseSection(
    "altyapi",
    "Altyapı bağlantıları",
    `İçme suyu abone no
     İçme suyu bağlantı çapı (mm) ~ @n
     Kanal bağlantı izni no
     Kanal izin tarihi @d
     Elektrik abone gücü (kW) ~ @n
     Trafo yeri gerekli @c
     Doğal gaz görüş no
     Doğal gaz görüş tarihi @d
     Telekom görüş no
     Yol kotu tutanağı no
     Yol kotu tarihi @d
     Geçiş yolu izni var @c`,
  ),
  parseSection(
    "harc",
    "Harç ve ücretler",
    `Bina inşaat harcı* @m =42180
     İmar ve parselasyon harcı @m =6240
     Plan ve proje tasdik harcı @m =3150
     Zemin açma izni @m
     Toprak hafriyat harcı @m
     Otopark bedeli @m =118000
     Yol harcamalarına katılım @m
     Kanalizasyon katılım payı @m
     Su tesisi katılım payı @m
     Numarataj ücreti @m =980
     Ödeme tarihi* @d
     Makbuz no* ~
     Ödeme şekli @s(Vezne/Banka/e-Belediye)
     Taksitli @c`,
  ),
  parseSection(
    "beyan",
    "Belgeler ve beyan",
    `Tapu senedi @c =1
     İmar durum belgesi @c =1
     Aplikasyon krokisi @c
     Mimari proje @c =1
     Statik proje @c
     Elektrik projesi @c
     Mekanik proje @c
     Zemin etüdü raporu @c
     Yapı denetim sözleşmesi @c
     Müteahhit sözleşmesi @c
     Harç makbuzu @c
     Vekâletname @c
     Beyan eden*
     Beyan tarihi* @d
     Bilgilerin doğru olduğunu beyan ederim* @c ^f
     Memur notu @t ^f`,
  ),
];
