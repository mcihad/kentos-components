import { AssigneePicker } from "@kentos/components/common/assignee-picker";
import { CheckboxGroup, type CheckboxOption } from "@kentos/components/common/checkbox-group";
import { CheckboxCard, RadioCard, RadioCardGroup, SwitchCard } from "@kentos/components/common/choice-card";
import {
  Combobox,
  type ComboboxOption,
  MultiSelect,
  MultiSelectButton,
} from "@kentos/components/common/combobox";
import { Field } from "@kentos/components/common/field";
import { FilterBar } from "@kentos/components/common/filter-bar";
import { FormViewPicture } from "@kentos/components/common/form-view-preview";
import { SwitchList, SwitchRow } from "@kentos/components/common/switch-list";
import { TreeSelect } from "@kentos/components/common/tree-select";
import type { TreeNode } from "@kentos/components/common/tree-view";
import { defaultFormView, type FormLabels } from "@kentos/components/lib/form-layout";
import { type AssigneeRef, findOrgEntry, type OrgUnit } from "@kentos/components/lib/org";
import { matchesQuery } from "@kentos/components/lib/search";
import { Badge } from "@kentos/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@kentos/components/ui/select";
import {
  BellIcon,
  BuildingIcon,
  ClockIcon,
  DatabaseIcon,
  FolderIcon,
  HeartPulseIcon,
  MailIcon,
  MessageCircleIcon,
  ServerIcon,
  SmartphoneIcon,
  SoupIcon,
  SparklesIcon,
  UserIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Demo, Page } from "../demo";

const labelPlaces: { value: FormLabels; title: string }[] = [
  { value: "top", title: "Üstte" },
  { value: "start", title: "Solda" },
  { value: "end", title: "Sağa yaslı" },
];

const account = (code: string, label: string, children?: TreeNode[]): TreeNode => ({
  id: code,
  code,
  label,
  children,
});

// A part of the chart of accounts of local administrations.
const accounts: TreeNode[] = [
  account("1", "Dönen varlıklar", [
    account("10", "Hazır değerler", [
      account("100", "Kasa hesabı"),
      account("102", "Banka hesabı", [
        account("102.01", "Vadesiz mevduat"),
        account("102.02", "Vadeli mevduat"),
      ]),
      account("109", "Banka kredi kartlarından alacaklar"),
    ]),
    account("12", "Faaliyet alacakları", [
      account("120", "Gelirlerden alacaklar"),
      account("121", "Gelirlerden takipli alacaklar"),
      account("126", "Verilen depozito ve teminatlar"),
    ]),
    account("15", "Stoklar", [account("150", "İlk madde ve malzeme")]),
  ]),
  account("2", "Duran varlıklar", [
    account("25", "Maddi duran varlıklar", [
      account("250", "Arazi ve arsalar"),
      account("252", "Binalar"),
      account("254", "Taşıtlar"),
      account("255", "Demirbaşlar"),
    ]),
  ]),
  account("3", "Kısa vadeli yabancı kaynaklar", [
    account("32", "Faaliyet borçları", [account("320", "Bütçe emanetleri")]),
    account("33", "Emanet yabancı kaynaklar", [
      account("330", "Alınan depozito ve teminatlar"),
      account("333", "Emanetler"),
    ]),
  ]),
];

const departments: TreeNode[] = [
  {
    id: "fen",
    label: "Fen İşleri Müdürlüğü",
    children: [
      { id: "yol", label: "Yol Bakım Şefliği" },
      { id: "altyapi", label: "Altyapı Şefliği" },
      { id: "fen-idari", label: "İdari İşler" },
    ],
  },
  {
    id: "park",
    label: "Park ve Bahçeler Müdürlüğü",
    children: [
      { id: "bakim", label: "Bakım Şefliği" },
      { id: "park-idari", label: "İdari İşler" },
    ],
  },
  { id: "zabita", label: "Zabıta Müdürlüğü" },
  { id: "eski", label: "Karla Mücadele Şefliği", disabled: true, aside: "2025'te kapandı" },
];

const districts: ComboboxOption[] = [
  { value: "seyhan", label: "Seyhan", group: "Adana", keywords: ["01"] },
  { value: "cukurova", label: "Çukurova", group: "Adana" },
  { value: "yuregir", label: "Yüreğir", group: "Adana" },
  { value: "cankaya", label: "Çankaya", group: "Ankara", keywords: ["06"] },
  { value: "kecioren", label: "Keçiören", group: "Ankara" },
  { value: "yenimahalle", label: "Yenimahalle", group: "Ankara" },
  { value: "kadikoy", label: "Kadıköy", group: "İstanbul", keywords: ["34"] },
  { value: "uskudar", label: "Üsküdar", group: "İstanbul" },
  { value: "sisli", label: "Şişli", group: "İstanbul" },
  { value: "besiktas", label: "Beşiktaş", group: "İstanbul", disabled: true },
  { value: "konak", label: "Konak", group: "İzmir", keywords: ["35"] },
  { value: "bornova", label: "Bornova", group: "İzmir" },
];

const cities: ComboboxOption[] = [...new Set(districts.map((d) => d.group ?? ""))].map((city) => ({
  value: city,
  label: city,
}));

const projects: ComboboxOption[] = [
  { value: "kalem", label: "KentOS Kalem" },
  { value: "bildirim", label: "KentOS Bildirim" },
  { value: "platform", label: "KentOS Platform" },
  { value: "arsiv", label: "KentOS Arşiv" },
];

const people: ComboboxOption[] = [
  { value: "ayse", label: "Ayşe Yılmaz", description: "ayse@kentos.dev", icon: UserIcon },
  { value: "mehmet", label: "Mehmet Kaya", description: "mehmet@kentos.dev", icon: UserIcon },
  { value: "zeynep", label: "Zeynep Demir", description: "zeynep@kentos.dev", icon: UserIcon },
  { value: "ali", label: "Ali Çelik", description: "ali@kentos.dev", icon: UserIcon },
  { value: "elif", label: "Elif Şahin", description: "elif@kentos.dev", icon: UserIcon },
];

const tags: ComboboxOption[] = [
  "ödeme",
  "giriş",
  "e-belediye",
  "kent-kart",
  "su-faturası",
  "mobil",
  "performans",
  "güvenlik",
  "rapor",
].map((t) => ({ value: t, label: t }));

const municipalities = [
  "Adana Büyükşehir",
  "Ankara Büyükşehir",
  "Antalya Büyükşehir",
  "Bursa Büyükşehir",
  "İstanbul Büyükşehir",
  "İzmir Büyükşehir",
  "Kayseri Büyükşehir",
  "Konya Büyükşehir",
  "Mersin Büyükşehir",
  "Sivas Belediyesi",
  "Tokat Belediyesi",
];

/** Pretends to be a server search: answers 400 ms later. */
function useServerSearch() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      const q = query.toLocaleLowerCase("tr");
      setOptions(
        municipalities
          .filter((m) => m.toLocaleLowerCase("tr").includes(q))
          .map((m) => ({ value: m, label: m, icon: BuildingIcon })),
      );
      setLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [query]);
  return { setQuery, loading, options };
}

const streets: ComboboxOption[] = [
  { value: "ataturk", label: "ATATÜRK CAD.", description: "Merkez" },
  { value: "cumhuriyet", label: "CUMHURİYET CAD.", description: "Merkez" },
  { value: "lale", label: "LALE SK.", description: "Merkez" },
];

const flats: ComboboxOption[] = [1, 2, 3, 4].map((n) => ({ value: String(n), label: `No: ${n}` }));

/** One of a few beside a search, as in the `filters` of a page. */
function ComboboxRowDemo() {
  const [city, setCity] = useState<string | null>("Ankara");
  const [query, setQuery] = useState("");
  const shown = districts.filter((d) => d.group === city && matchesQuery(query, d.label, d.keywords));
  return (
    <Demo
      title="Combobox: filtrelerin yanında"
      description="Bir satırda alanın genişliğini className verir: md:w-60 ile 240 piksel olur, yanındaki arama kalan yeri alır, açılan liste de alan kadar geniştir. İkisine yer yoksa alan daralır, arama okunur kalır. Telefonda alan satırı doldurur. MultiSelect ve MultiSelectButton da böyledir."
      className="grid w-full gap-3"
      code={`<PageWrapper
  title="İlçeler"
  filters={
    <>
      <Combobox aria-label="İl" className="md:w-60" options={cities} value={city} onValueChange={setCity} />
      <FilterBar joined search={query} onSearchChange={setQuery} searchPlaceholder="İlçe ara" … />
    </>
  }
/>`}
    >
      <div className="grid gap-2 md:flex md:items-center">
        <Combobox
          aria-label="İl"
          title="İl"
          className="md:w-60"
          options={cities}
          value={city}
          onValueChange={setCity}
          searchPlaceholder="İllerde ara"
        />
        <FilterBar
          joined
          facets={[]}
          values={{}}
          onValuesChange={() => {}}
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="İlçe ara"
        />
      </div>
      <p aria-live="polite" className="text-muted-foreground text-sm">
        {shown.map((d) => d.label).join(", ") || "Eşleşen ilçe yok."}
      </p>
    </Demo>
  );
}

/** A Combobox that takes typed text, and one that opens by itself after the one before it. */
function ComboboxTypedDemo() {
  const [street, setStreet] = useState<string | null>(null);
  const [typed, setTyped] = useState<string>();
  const [streetOpen, setStreetOpen] = useState(false);
  const [door, setDoor] = useState<string | null>(null);
  const [doorOpen, setDoorOpen] = useState(false);
  return (
    <Demo
      title="Combobox: yazılan değer ve zincir"
      description="onCreate son satırda yazılanı alır; değer listede olmadığı için alan valueText'i gösterir. open ve onOpenChange bir alanı dışarıdan açar: sokağı seçince kapı no listesi kendiliğinden açılır."
      className="grid w-full max-w-xl gap-4"
      code={`<Combobox
  options={streets}
  value={street}
  onValueChange={(v) => { setStreet(v); setTyped(undefined); setDoorOpen(true); }}
  onCreate={(text) => { setStreet(text); setTyped(text); setDoorOpen(true); }}
  valueText={typed}
  open={streetOpen}
  onOpenChange={setStreetOpen}
/>`}
    >
      <Field label="Cadde veya sokak" htmlFor="cb-street">
        <Combobox
          id="cb-street"
          options={streets}
          value={street}
          onValueChange={(next) => {
            setStreet(next);
            setTyped(undefined);
            setDoorOpen(true);
          }}
          onCreate={(text) => {
            setStreet(text);
            setTyped(text);
            setDoorOpen(true);
          }}
          // A single letter is no name of a street.
          createLabel={(text) => (text.length > 1 ? `“${text}” olarak yaz` : null)}
          valueText={typed}
          open={streetOpen}
          onOpenChange={setStreetOpen}
          placeholder="Sokak seçin"
          searchPlaceholder="Sokak ara"
        />
      </Field>
      <Field label="Kapı no" htmlFor="cb-door">
        <Combobox
          id="cb-door"
          options={flats}
          value={door}
          onValueChange={setDoor}
          open={doorOpen}
          onOpenChange={setDoorOpen}
          placeholder="Kapı seçin"
          searchPlaceholder="Kapı ara"
        />
      </Field>
    </Demo>
  );
}

/** Choice cards, check box lists, settings, Combobox and MultiSelect. */
export function ChoicesPage() {
  const [plan, setPlan] = useState("team");
  const [retention, setRetention] = useState("30");
  const [labels, setLabels] = useState<FormLabels>("top");
  const [channels, setChannels] = useState({ mail: true, sms: false, push: true });
  const [weekly, setWeekly] = useState(true);
  const [digest, setDigest] = useState(false);
  const [district, setDistrict] = useState<string | null>("cankaya");
  const [owner, setOwner] = useState<string | null>(null);
  const [municipality, setMunicipality] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>(["ödeme", "mobil"]);
  const [team, setTeam] = useState<string[]>(["ayse", "mehmet", "zeynep", "ali", "elif"]);
  const [scope, setScope] = useState<string[]>([]);
  const [period, setPeriod] = useState("24h");
  const server = useServerSearch();

  return (
    <Page
      title="Seçim bileşenleri"
      description={
        <>
          Açıklama gerektiren seçenekler kart olarak sunulur; uzun listelerden seçim için aranabilir{" "}
          <code className="font-mono">Combobox</code> ve <code className="font-mono">MultiSelect</code>{" "}
          kullanılır. Bunlar masaüstünde açılır liste, telefonda alttan açılan sayfadır. Arama Türkçe
          karakterlere duyarlıdır: "cankaya" yazınca "Çankaya" bulunur.
        </>
      }
    >
      <Demo
        title="Radyo kartları"
        description="Birbirini dışlayan, her biri bir cümle açıklama isteyen seçenekler. Kartın tamamı tıklanır; ok tuşları kartlar arasında gezer."
        className="grid w-full gap-6"
        code={`<RadioCardGroup value={plan} onValueChange={setPlan} columns={3} aria-label="Plan">
  <RadioCard value="free" title="Ücretsiz" description="3 proje, 7 gün saklama" aside="₺0" />
  <RadioCard value="team" title="Ekip" description="Sınırsız proje, 90 gün saklama" aside="₺490/ay" />
  <RadioCard value="kurum" title="Kurum" description="Kendi sunucunuzda" aside="Teklif" />
</RadioCardGroup>`}
      >
        <RadioCardGroup value={plan} onValueChange={setPlan} columns={3} aria-label="Plan">
          <RadioCard value="free" title="Ücretsiz" description="3 proje, 7 gün saklama" aside="₺0" />
          <RadioCard
            value="team"
            title="Ekip"
            description="Sınırsız proje, 90 gün saklama"
            aside={<Badge variant="secondary">Önerilen</Badge>}
          />
          <RadioCard
            value="kurum"
            title="Kurum"
            description="Kendi sunucunuzda, sınırsız saklama"
            aside="Teklif"
          />
        </RadioCardGroup>
        <RadioCardGroup
          value={retention}
          onValueChange={setRetention}
          columns={2}
          aria-label="Saklama süresi"
        >
          <RadioCard value="30" icon={ClockIcon} title="30 gün" description="Çoğu proje için yeterli." />
          <RadioCard
            value="90"
            icon={DatabaseIcon}
            title="90 gün"
            description="Mevsimsel hataları görmek için."
          />
          <RadioCard
            value="365"
            icon={ServerIcon}
            title="1 yıl"
            description="Yalnız kurum planında."
            disabled
          />
        </RadioCardGroup>
      </Demo>

      <Demo
        title="Resimli kartlar"
        description="Okumaktan çok görerek seçilen seçenekler, örneğin bir yerleşim. picture kartı doldurur, kısa başlık altında ortalanır; telefonda da yan yana dururlar. Resim yazı rengiyle çizilir ve seçilen kartta kurumun rengini alır. Nokta resmi kapatacağı için seçilen kartın çizgisi kalınlaşır."
        className="block max-w-lg"
        code={`<RadioCardGroup value={labels} onValueChange={setLabels} columns={3} aria-label="Etiketlerin yeri">
  <RadioCard value="top" title="Üstte" picture={<FormViewPicture value={{ ...view, labels: "top" }} />} />
  <RadioCard value="start" title="Solda" picture={<FormViewPicture value={{ ...view, labels: "start" }} />} />
  <RadioCard value="end" title="Sağa yaslı" picture={<FormViewPicture value={{ ...view, labels: "end" }} />} />
</RadioCardGroup>`}
      >
        <RadioCardGroup
          value={labels}
          onValueChange={(value) => setLabels(value as FormLabels)}
          columns={3}
          aria-label="Etiketlerin yeri"
        >
          {labelPlaces.map(({ value, title }) => (
            <RadioCard
              key={value}
              value={value}
              title={title}
              picture={<FormViewPicture value={{ ...defaultFormView, columns: 1, labels: value }} />}
            />
          ))}
        </RadioCardGroup>
      </Demo>

      <Demo
        title="Onay kutusu kartları"
        description="Birden çok seçilebilen seçenekler. Izgara içinde dizilir; ızgara, bulunduğu kutu yeterince genişse yan yana durur."
        className="@container block"
        code={`<div className="@container">
  <div className="grid gap-2.5 @xl:grid-cols-3">
    <CheckboxCard
      icon={MailIcon}
      title="E-posta"
      description="Her yeni hata için"
      checked={channels.mail}
      onCheckedChange={(v) => setChannels({ ...channels, mail: v === true })}
    />
    …
  </div>
</div>`}
      >
        <div className="grid gap-2.5 @xl:grid-cols-3">
          <CheckboxCard
            icon={MailIcon}
            title="E-posta"
            description="Her yeni hata için bir ileti."
            checked={channels.mail}
            onCheckedChange={(v) => setChannels({ ...channels, mail: v === true })}
          />
          <CheckboxCard
            icon={MessageCircleIcon}
            title="SMS"
            description="Yalnız kritik hatalarda."
            checked={channels.sms}
            onCheckedChange={(v) => setChannels({ ...channels, sms: v === true })}
          />
          <CheckboxCard
            icon={SmartphoneIcon}
            title="Mobil bildirim"
            description="Uygulama yüklü telefonlara."
            checked={channels.push}
            onCheckedChange={(v) => setChannels({ ...channels, push: v === true })}
          />
        </div>
      </Demo>

      <CheckboxGroupDemo />
      <Demo
        title="Anahtar kartları"
        description="Hemen etkili olan ayarlar için. Anahtar kartın sonunda durur."
        className="grid w-full max-w-xl gap-2.5"
        code={`<SwitchCard
  icon={BellIcon}
  title="Haftalık özet"
  description="Pazartesi sabahı, geçen haftanın hataları."
  checked={weekly}
  onCheckedChange={setWeekly}
/>`}
      >
        <SwitchCard
          icon={BellIcon}
          title="Haftalık özet"
          description="Pazartesi sabahı, geçen haftanın hataları."
          checked={weekly}
          onCheckedChange={setWeekly}
        />
        <SwitchCard
          title="Günlük özet"
          description="Her sabah 09:00'da e-posta."
          checked={digest}
          onCheckedChange={setDigest}
        />
        <SwitchCard title="Sesli uyarı" description="Kurum planında açılır." disabled />
      </Demo>
      <SwitchListDemo />

      <Demo
        title="Combobox"
        description="Tek seçim. Seçenekler gruplanabilir, açıklama ve simge alabilir; keywords ile kod gibi gizli sözcükler de aranır (ör. 06). clearable seçimi temizleyen × ekler."
        className="grid w-full max-w-xl gap-4"
        code={`<Combobox
  options={districts}   // { value, label, group?, keywords?, description?, icon?, disabled? }
  value={district}
  onValueChange={setDistrict}
  placeholder="İlçe seçin"
  searchPlaceholder="İlçe ya da plaka ara"
  clearable
/>

// Sunucu tarafı arama
<Combobox options={results} onSearchChange={setQuery} loading={isFetching} … />`}
      >
        <Field label="İlçe" htmlFor="cb-district" hint={district ? `Değer: ${district}` : "Seçim yok"}>
          <Combobox
            id="cb-district"
            options={districts}
            value={district}
            onValueChange={setDistrict}
            placeholder="İlçe seçin"
            searchPlaceholder="İlçe ya da plaka ara"
            clearable
          />
        </Field>
        <Field label="Sorumlu" htmlFor="cb-owner">
          <Combobox
            id="cb-owner"
            options={people}
            value={owner}
            onValueChange={setOwner}
            placeholder="Kişi seçin"
            searchPlaceholder="Ad ya da e-posta"
          />
        </Field>
        <Field
          label="Belediye (sunucudan)"
          htmlFor="cb-server"
          hint="Her aramada 400 ms bekleyen sahte bir sunucu."
        >
          <Combobox
            id="cb-server"
            options={server.options}
            onSearchChange={server.setQuery}
            loading={server.loading}
            value={municipality}
            onValueChange={setMunicipality}
            placeholder="Belediye seçin"
            clearable
          />
        </Field>
        <Field label="Hatalı ve devre dışı" htmlFor="cb-bad" error="Bir ilçe seçin.">
          <Combobox id="cb-bad" options={districts} value={null} onValueChange={() => {}} aria-invalid />
        </Field>
        <Combobox
          options={districts}
          value="seyhan"
          onValueChange={() => {}}
          disabled
          aria-label="Devre dışı ilçe"
        />
      </Demo>

      <ComboboxTypedDemo />

      <ComboboxRowDemo />

      <TreeSelectDemo />

      <Demo
        title="Çoklu seçim"
        description="Seçimler rozet olarak görünür; her rozetin kendi kaldır düğmesi vardır. maxBadges'ten fazlası +n olarak toplanır. Liste seçerken açık kalır."
        className="grid w-full max-w-xl gap-4"
        code={`<MultiSelect
  options={tags}
  value={picked}
  onValueChange={setPicked}
  placeholder="Etiket ekleyin"
/>
<MultiSelect options={people} value={team} onValueChange={setTeam} maxBadges={2} />`}
      >
        <Field label="Etiketler" htmlFor="ms-tags">
          <MultiSelect
            id="ms-tags"
            options={tags}
            value={picked}
            onValueChange={setPicked}
            placeholder="Etiket ekleyin"
          />
        </Field>
        <Field label="Ekip" htmlFor="ms-team" hint={`${team.length} kişi seçili`}>
          <MultiSelect
            id="ms-team"
            options={people}
            value={team}
            onValueChange={setTeam}
            placeholder="Kişi ekleyin"
            maxBadges={2}
          />
        </Field>
      </Demo>

      <Demo
        title="Araç çubuğunda çoklu seçim"
        description="MultiSelectButton, sayfa filtrelerinde ve araç çubuklarında Select ile aynı boyda durur; seçim rozet yerine sözle yazılır. Hiçbiri seçili değilken hepsi geçerlidir. Telefonda alttan açılır."
        className="flex w-full flex-wrap items-center gap-2"
        code={`<MultiSelectButton
  label="Proje"
  allLabel="Tüm projeler"
  countLabel={(n) => \`\${n} proje\`}
  icon={FolderIcon}
  options={projects}
  value={scope}
  onValueChange={setScope}
/>`}
      >
        <MultiSelectButton
          label="Proje"
          allLabel="Tüm projeler"
          countLabel={(n) => `${n} proje`}
          icon={FolderIcon}
          options={projects}
          value={scope}
          onValueChange={setScope}
        />
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger size="sm" aria-label="Dönem">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="24h">Son 24 saat</SelectItem>
            <SelectItem value="7d">Son 7 gün</SelectItem>
          </SelectContent>
        </Select>
      </Demo>

      <AssigneeDemo />
    </Page>
  );
}

const org: OrgUnit[] = [
  {
    id: "fen",
    name: "Fen İşleri Müdürlüğü",
    people: [
      { id: "p1", name: "Hakan Yıldız", title: "Müdür" },
      { id: "p2", name: "Selin Koç", title: "Müdür Yardımcısı" },
    ],
    units: [
      {
        id: "yol",
        name: "Yol Bakım Şefliği",
        people: [
          { id: "p3", name: "Emre Aydın", title: "Şef" },
          { id: "p4", name: "Burak Çelik", title: "İnşaat Mühendisi" },
          { id: "p5", name: "Gül Şahin", title: "Tekniker", disabled: true },
        ],
      },
      {
        id: "park",
        name: "Park ve Bahçeler Şefliği",
        people: [
          { id: "p6", name: "Merve Özdemir", title: "Peyzaj Mimarı" },
          { id: "p7", name: "Okan Arslan", title: "Tekniker" },
        ],
      },
    ],
  },
  {
    id: "imar",
    name: "İmar ve Şehircilik Müdürlüğü",
    people: [{ id: "p8", name: "Ayşe Demir", title: "Müdür" }],
    units: [
      {
        id: "ruhsat",
        name: "Yapı Ruhsat Şefliği",
        people: [
          { id: "p9", name: "Can Öztürk", title: "Mimar" },
          { id: "p10", name: "Zeynep Arslan", title: "Harita Mühendisi" },
        ],
      },
    ],
  },
  {
    id: "zabita",
    name: "Zabıta Müdürlüğü",
    people: [
      { id: "p11", name: "Murat Kaya", title: "Zabıta Amiri" },
      { id: "p12", name: "Elif Şahin", title: "Zabıta Memuru" },
    ],
  },
];

const refNames = (refs: readonly AssigneeRef[]) =>
  refs
    .map((ref) => {
      const entry = findOrgEntry(org, ref);
      return entry ? (entry.kind === "unit" ? entry.unit.name : entry.person.name) : ref.id;
    })
    .join(", ");

function AssigneeDemo() {
  const [forward, setForward] = useState<AssigneeRef[]>([{ kind: "unit", id: "ruhsat" }]);
  const [owner, setOwner] = useState<AssigneeRef[]>([{ kind: "person", id: "p4" }]);
  return (
    <Demo
      title="Personel ve birim seçici"
      description="AssigneePicker havale ve atama için müdürlük ağacından kişi ya da birim seçer. Ağaç uygulamadan gelir; liste herkesi biriminin yolu altında gruplar (“Fen İşleri Müdürlüğü › Yol Bakım Şefliği”). Arama ad, unvan ve birim adlarında Türkçe duyarlı çalışır: “muhendis” iki mühendisi, “zabita” Zabıta Müdürlüğü'nü bulur. select ile kişi, birim ya da ikisi seçilir; birimlerin yanında kişi sayısı yazar. İzinli gibi seçilemeyen kişiler soluk görünür. Telefonda liste alttan açılan sayfadır."
      className="grid w-full max-w-xl gap-4 sm:grid-cols-2"
      code={`<Field label="Havale" htmlFor="havale" hint={…}>
  <AssigneePicker id="havale" units={org} value={forward} onValueChange={setForward} select="both" />
</Field>
<Field label="Sorumlu" htmlFor="sorumlu">
  <AssigneePicker id="sorumlu" units={org} value={owner} onValueChange={setOwner} multiple={false} />
</Field>`}
    >
      <Field
        label="Havale"
        htmlFor="as-forward"
        hint={forward.length ? refNames(forward) : "Kimse seçilmedi."}
      >
        <AssigneePicker
          id="as-forward"
          units={org}
          value={forward}
          onValueChange={setForward}
          select="both"
        />
      </Field>
      <Field label="Sorumlu" htmlFor="as-owner">
        <AssigneePicker id="as-owner" units={org} value={owner} onValueChange={setOwner} multiple={false} />
      </Field>
    </Demo>
  );
}

// ── Check box lists ─────────────────────────────────────────────────────

const papers: CheckboxOption[] = [
  { value: "dilekce", label: "Başvuru dilekçesi", group: "Başvuru sahibi" },
  { value: "kimlik", label: "Kimlik fotokopisi", group: "Başvuru sahibi" },
  {
    value: "vekalet",
    label: "Vekâletname",
    description: "Başvuruyu vekil yapıyorsa",
    group: "Başvuru sahibi",
  },
  { value: "tapu", label: "Tapu senedi", group: "Yapı" },
  { value: "proje", label: "Onaylı mimari proje", group: "Yapı" },
  {
    value: "iskan",
    label: "Yapı kullanma izin belgesi",
    description: "Sistemde kayıtlı",
    group: "Yapı",
    disabled: true,
  },
];
const services: CheckboxOption[] = [
  {
    value: "temizlik",
    label: "Ev temizliği",
    description: "İki haftada bir",
    icon: SparklesIcon,
    aside: "128 kişi",
  },
  {
    value: "yemek",
    label: "Sıcak yemek",
    description: "Hafta içi her gün",
    icon: SoupIcon,
    aside: "342 kişi",
  },
  {
    value: "saglik",
    label: "Evde sağlık",
    description: "Hemşire ziyareti",
    icon: HeartPulseIcon,
    aside: "86 kişi",
  },
];
const days: CheckboxOption[] = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((label) => ({
  value: label,
  label,
}));

function CheckboxGroupDemo() {
  const [given, setGiven] = useState(["dilekce", "iskan"]);
  const [wanted, setWanted] = useState(["yemek"]);
  const [open, setOpen] = useState(["Pzt", "Çar", "Cum"]);
  return (
    <Demo
      title="Onay kutusu listesi"
      description="Birden çok seçimin hepsi gözün önündeyse. Satırın tamamı tıklanır; Shift ile tıklamak aradaki satırları da seçer. Grup başlığı gruptakilerin tümünü seçer, max en çok kaç seçileceğini sınırlar."
      className="grid w-full items-start gap-6 lg:grid-cols-2"
      code={`<Field label="Verilen belgeler" group>
  <CheckboxGroup
    options={papers}   // { value, label, description?, icon?, aside?, group?, disabled? }
    value={given}
    onValueChange={setGiven}
    selectAll
  />
</Field>
<CheckboxGroup variant="list" options={services} value={wanted} onValueChange={setWanted} />
<CheckboxGroup variant="chips" options={days} value={open} onValueChange={setOpen} max={4} />`}
    >
      <Field label="Verilen belgeler" group>
        <CheckboxGroup options={papers} value={given} onValueChange={setGiven} selectAll />
      </Field>
      <div className="grid content-start gap-6">
        <Field label="İstenen hizmetler" group>
          <CheckboxGroup variant="list" options={services} value={wanted} onValueChange={setWanted} />
        </Field>
        <Field label="Ziyaret günleri" hint="En çok dört gün" group>
          <CheckboxGroup variant="chips" options={days} value={open} onValueChange={setOpen} max={4} />
        </Field>
      </div>
    </Demo>
  );
}

// ── Settings ────────────────────────────────────────────────────────────

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function SwitchListDemo() {
  const [sms, setSms] = useState(true);
  const [mail, setMail] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [from, setFrom] = useState<string | null>("22");
  return (
    <Demo
      title="Ayar listesi"
      description="Hemen geçerli olan ayarlar. Satırın tamamı tıklanır. onCheckedChange söz (Promise) döndürürse anahtar hemen döner ve kaydedilene kadar bekler; kaydedilemezse geri döner. Açık ayarın ayrıntısı altında görünür."
      className="grid w-full max-w-xl gap-4"
      code={`<SwitchList title="Bildirimler">
  <SwitchRow
    icon={MessageCircleIcon}
    title="SMS"
    description="Borç ve randevu hatırlatmaları"
    checked={sms}
    onCheckedChange={(on) => api.save({ sms: on }).then(() => setSms(on))}
  />
  <SwitchRow title="Sessiz saatler" checked={quiet} onCheckedChange={setQuiet}>
    <Field label="Başlangıç"><Combobox … /></Field>
  </SwitchRow>
</SwitchList>`}
    >
      <SwitchList title="Bildirimler" description="Size nasıl haber verelim?">
        <SwitchRow
          icon={MessageCircleIcon}
          title="SMS"
          description="Borç ve randevu hatırlatmaları"
          checked={sms}
          onCheckedChange={(on) => wait(1200).then(() => setSms(on))}
        />
        <SwitchRow
          icon={MailIcon}
          title="E-posta"
          description="Bu örnekte kaydedilemez"
          checked={mail}
          onCheckedChange={() => wait(1200).then(() => Promise.reject(new Error("offline")))}
        />
        <SwitchRow
          icon={BellIcon}
          title="Sessiz saatler"
          description="Gece bildirim gelmez"
          checked={quiet}
          onCheckedChange={setQuiet}
        >
          <Field label="Başlangıç" className="max-w-52">
            <Combobox
              options={["21", "22", "23"].map((h) => ({ value: h, label: `${h}.00` }))}
              value={from}
              onValueChange={setFrom}
            />
          </Field>
        </SwitchRow>
        <SwitchRow
          icon={ServerIcon}
          title="Acil durum duyuruları"
          description="Valilik kararıyla her zaman açık"
          checked
          onCheckedChange={setMail}
          disabled
        />
      </SwitchList>
    </Demo>
  );
}

function TreeSelectDemo() {
  const [chosen, setChosen] = useState<string | null>("102.01");
  const [unit, setUnit] = useState<string | null>("park-idari");
  return (
    <Demo
      title="Ağaçtan seçim"
      description="Seçenekleri bir ağaçta duran alan: hesap planı, birim ağacı, dosya planı. Alan, seçili satır görünecek biçimde açılır. Arama ada ve koda bakar, bulunanları üst satırlarıyla gösterir; tek sonuç kaldıysa Enter onu seçer. leavesOnly ile yalnızca altında başka satır olmayanlar seçilir, ötekiler tıklanınca açılır. Aynı adlı iki satırın yeri, alanın üzerinde bekleyince görünür. Telefonda alttan açılan sayfadır."
      className="grid w-full max-w-xl gap-4"
      code={`const accounts: TreeNode[] = [
  { id: "10", code: "10", label: "Hazır değerler", children: [
    { id: "100", code: "100", label: "Kasa hesabı" }, …
  ] },
];

<TreeSelect
  nodes={accounts}
  value={account}
  onValueChange={setAccount}
  leavesOnly                             // yalnızca kayıt girilebilen hesaplar
  placeholder="Hesap seçin"
  searchPlaceholder="Hesap adı ya da kodu"
  clearable
/>

// Dalları istendikçe yükleyen ağaç: hasChildren ve onExpandedChange; seçili satır henüz yoksa valueText.
<TreeSelect nodes={units} value={unit} onValueChange={setUnit} onExpandedChange={loadBelow} valueText={record.unitName} />`}
    >
      <Field label="Hesap" hint={chosen ? `Değer: ${chosen}` : "Seçim yok"}>
        <TreeSelect
          nodes={accounts}
          value={chosen}
          onValueChange={setChosen}
          leavesOnly
          placeholder="Hesap seçin"
          searchPlaceholder="Hesap adı ya da kodu"
          clearable
        />
      </Field>
      <Field label="Birim">
        <TreeSelect
          nodes={departments}
          value={unit}
          onValueChange={setUnit}
          placeholder="Birim seçin"
          searchPlaceholder="Birim ara"
        />
      </Field>
    </Demo>
  );
}
