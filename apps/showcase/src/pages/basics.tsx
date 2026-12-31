import { Combobox } from "@kentos/components/common/combobox";
import { DescriptionItem, DescriptionList } from "@kentos/components/common/description-list";
import { Field } from "@kentos/components/common/field";
import {
  FilterBar,
  type FilterFacet,
  type FilterValue,
  type FilterValues,
} from "@kentos/components/common/filter-bar";
import { FilterChip, FilterChipGroup, FilterChipItem } from "@kentos/components/common/filter-chip";
import { SearchInput } from "@kentos/components/common/input-group";
import { RelativeTime } from "@kentos/components/common/relative-time";
import { EmptyState, SuccessState } from "@kentos/components/common/states";
import { Step, Stepper } from "@kentos/components/common/stepper";
import { TagInput } from "@kentos/components/common/tag-input";
import { filterTree, type TreeNode, TreeView } from "@kentos/components/common/tree-view";
import { Wizard, WizardStep } from "@kentos/components/common/wizard";
import { Badge } from "@kentos/components/ui/badge";
import { Button } from "@kentos/components/ui/button";
import { Checkbox } from "@kentos/components/ui/checkbox";
import { Input } from "@kentos/components/ui/input";
import { Label } from "@kentos/components/ui/label";
import {
  AppWindowIcon,
  BugIcon,
  CircleDotIcon,
  FileCodeIcon,
  FileJsonIcon,
  FolderIcon,
  LockIcon,
  SearchXIcon,
  SmartphoneIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Demo, Page } from "../demo";

const minute = 60_000;

const files: TreeNode[] = [
  {
    id: "src",
    label: "src",
    icon: FolderIcon,
    children: [
      {
        id: "src/api",
        label: "api",
        icon: FolderIcon,
        children: [
          { id: "src/api/client.ts", label: "client.ts", icon: FileCodeIcon, aside: "12" },
          { id: "src/api/events.ts", label: "events.ts", icon: FileCodeIcon, aside: "3" },
        ],
      },
      {
        id: "src/pages",
        label: "pages",
        icon: FolderIcon,
        children: [
          { id: "src/pages/issues.tsx", label: "issues.tsx", icon: FileCodeIcon },
          { id: "src/pages/settings.tsx", label: "settings.tsx", icon: FileCodeIcon },
        ],
      },
      { id: "src/main.tsx", label: "main.tsx", icon: FileCodeIcon },
    ],
  },
  { id: "package.json", label: "package.json", icon: FileJsonIcon },
  { id: "dist", label: "dist (yüklenmedi)", text: "dist", icon: FolderIcon, disabled: true },
];

/** Permissions by module and record type: [code, label] per action. */
const permissionModules: {
  id: string;
  label: string;
  types: { id: string; label: string; actions: [string, string][] }[];
}[] = [
  {
    id: "ruhsat",
    label: "Ruhsat",
    types: [
      {
        id: "basvuru",
        label: "Başvurular",
        actions: [
          ["listele", "Başvuruları listele"],
          ["goruntule", "Başvuruyu görüntüle"],
          ["onayla", "Başvuruyu onayla"],
          ["sil", "Başvuruyu sil"],
        ],
      },
      {
        id: "belge",
        label: "Ruhsat belgeleri",
        actions: [
          ["listele", "Belgeleri listele"],
          ["yazdir", "Belgeyi yazdır"],
        ],
      },
    ],
  },
  {
    id: "zabita",
    label: "Zabıta",
    types: [
      {
        id: "tutanak",
        label: "Tutanaklar",
        actions: [
          ["listele", "Tutanakları listele"],
          ["ekle", "Tutanak ekle"],
          ["iptal", "Tutanağı iptal et"],
        ],
      },
      {
        id: "denetim",
        label: "Denetimler",
        actions: [
          ["listele", "Denetimleri listele"],
          ["planla", "Denetim planla"],
        ],
      },
    ],
  },
  {
    id: "imar",
    label: "İmar",
    types: [
      {
        id: "parsel",
        label: "Parseller",
        actions: [
          ["listele", "Parselleri listele"],
          ["guncelle", "Parseli güncelle"],
        ],
      },
    ],
  },
];

/** The permission tree (module → record type → action) of the actions `keep` lets through; `leaf` adds what a leaf shows. */
function permissionTree(
  leaf: (code: string) => Partial<TreeNode>,
  keep: (code: string) => boolean = () => true,
) {
  const tree: TreeNode[] = [];
  for (const m of permissionModules) {
    const types: TreeNode[] = [];
    for (const t of m.types) {
      const actions = t.actions
        .map(([action, label]) => ({ code: `${m.id}.${t.id}.${action}`, label }))
        .filter((a) => keep(a.code))
        .map(({ code, label }) => ({ id: code, label, code, ...leaf(code) }));
      if (actions.length) types.push({ id: `${m.id}.${t.id}`, label: t.label, children: actions });
    }
    if (types.length) tree.push({ id: m.id, label: m.label, children: types });
  }
  return tree;
}

// Actions only a system administrator holds: shown, never given by a role.
const adminOnly = new Set(["ruhsat.basvuru.sil", "zabita.tutanak.iptal"]);
const editorTree = permissionTree((code) =>
  adminOnly.has(code)
    ? {
        disabled: true,
        aside: (
          <Badge variant="neutral" shape="square" icon={LockIcon}>
            Yalnız yönetici
          </Badge>
        ),
      }
    : {},
);

// Where a user holds each permission: everywhere or in some departments.
const scopes: Record<string, string> = {
  "ruhsat.basvuru.listele": "Her yerde",
  "ruhsat.basvuru.goruntule": "Her yerde",
  "ruhsat.basvuru.onayla": "Ruhsat ve Denetim Müdürlüğü",
  "ruhsat.belge.listele": "Her yerde",
  "zabita.tutanak.listele": "Zabıta Müdürlüğü",
  "zabita.denetim.listele": "Zabıta Müdürlüğü, Ruhsat ve Denetim Müdürlüğü",
  "imar.parsel.listele": "Her yerde",
};
const heldTree = permissionTree(
  (code) => ({
    aside: (
      <Badge variant={scopes[code] === "Her yerde" ? "brand" : "outline"} shape="square">
        <span className="truncate">{scopes[code]}</span>
      </Badge>
    ),
  }),
  (code) => code in scopes,
);

function PermissionEditor() {
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState(["ruhsat.basvuru.listele", "ruhsat.basvuru.goruntule"]);
  return (
    <div className="grid grid-cols-1 gap-3">
      <SearchInput value={query} onValueChange={setQuery} placeholder="İzin ara" aria-label="İzin ara" />
      <div className="card p-1.5">
        <TreeView
          label="Rolün izinleri"
          nodes={editorTree}
          checkable
          checked={checked}
          onCheckedChange={setChecked}
          defaultExpanded={["ruhsat", "ruhsat.basvuru"]}
          query={query}
          empty={
            <EmptyState icon={SearchXIcon} title="Eşleşen izin yok">
              Başka bir sözcükle arayın.
            </EmptyState>
          }
        />
      </div>
      <p className="text-muted-foreground text-sm">{checked.length} izin seçili</p>
    </div>
  );
}

function HeldPermissions() {
  const [query, setQuery] = useState("ruhsat onay");
  const count = filterTree(heldTree, query).length;
  return (
    <div className="grid grid-cols-1 gap-3">
      <SearchInput value={query} onValueChange={setQuery} placeholder="İzin ara" aria-label="İzin ara" />
      <div className="card p-1.5">
        {count === 0 ? (
          <EmptyState icon={SearchXIcon} title="Eşleşen izin yok">
            “{query.trim()}” hiçbir izinle eşleşmedi. Başka bir sözcükle arayın.
          </EmptyState>
        ) : (
          <TreeView label="İzinlerim" nodes={heldTree} query={query} sections />
        )}
      </div>
    </div>
  );
}

const isEmail = (t: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);

const accountFacets: FilterFacet[] = [
  {
    id: "status",
    label: "Durum",
    icon: CircleDotIcon,
    options: [
      { value: "active", label: "Aktif" },
      { value: "passive", label: "Pasif" },
    ],
  },
  {
    id: "app",
    label: "Uygulama",
    icon: AppWindowIcon,
    type: "multiple",
    options: [
      "Belediye portalı",
      "e-Belediye",
      "İmar ve şehircilik",
      "Kent rehberi",
      "Muhtar uygulaması",
      "Personel otomasyonu",
      "Su abonelik",
      "Zabıta mobil",
    ].map((label) => ({ value: label, label })),
  },
  {
    id: "group",
    label: "Grup",
    icon: UsersIcon,
    options: [
      { value: "it", label: "Bilgi işlem", description: "14 kişi" },
      { value: "zabita", label: "Zabıta", description: "62 kişi" },
      { value: "fen", label: "Fen işleri", description: "38 kişi" },
    ],
  },
  { id: "locked", label: "Kilitli", icon: LockIcon, type: "toggle" },
];

const accounts = [
  { name: "Ayşe Yılmaz", status: "active", app: "e-Belediye", group: "it", locked: false },
  { name: "Mehmet Kaya", status: "active", app: "Zabıta mobil", group: "zabita", locked: true },
  { name: "Elif Demir", status: "passive", app: "Kent rehberi", group: "fen", locked: false },
  { name: "Can Öztürk", status: "active", app: "e-Belediye", group: "zabita", locked: false },
  { name: "Zeynep Şahin", status: "active", app: "Su abonelik", group: "fen", locked: false },
];

type PermitForm = {
  name: string;
  phone: string;
  district: string | null;
  shop: string;
  taxNo: string;
  consent: boolean;
};
const emptyPermit: PermitForm = { name: "", phone: "", district: null, shop: "", taxNo: "", consent: false };
const districts = ["Altındağ", "Çankaya", "Keçiören", "Mamak", "Yenimahalle"].map((name) => ({
  value: name,
  label: name,
}));
const digits = (text: string) => text.replace(/\D/g, "");
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A three-step business permit application that ends in a SuccessState. */
function PermitWizard({ startAt = 0, initial }: { startAt?: number; initial?: Partial<PermitForm> }) {
  const id = useId();
  const [step, setStep] = useState(startAt);
  const [form, setForm] = useState<PermitForm>({ ...emptyPermit, ...initial });
  const [errors, setErrors] = useState<{ name?: string; phone?: string; district?: string }>({});
  const [reference, setReference] = useState<string | null>(null);
  const set = (patch: Partial<PermitForm>) => setForm((f) => ({ ...f, ...patch }));

  if (reference) {
    return (
      <SuccessState
        autoFocus
        className="card w-full"
        title="Başvurunuz alındı"
        reference={{ label: "Takip no", value: reference }}
        actions={
          <Button
            variant="outline"
            onClick={() => {
              setForm(emptyPermit);
              setErrors({});
              setStep(0);
              setReference(null);
            }}
          >
            Yeni başvuru
          </Button>
        }
      >
        Ruhsat başvurunuzu aldık. Sonucu e-posta ile bildireceğiz; takip numaranızla durumu
        sorgulayabilirsiniz.
      </SuccessState>
    );
  }

  return (
    <Wizard
      value={step}
      onValueChange={setStep}
      label="Ruhsat başvurusu"
      className="w-full max-w-2xl"
      onComplete={async () => {
        await wait(700);
        setReference("2026-000123");
      }}
    >
      <WizardStep
        title="Başvuran"
        description="Başvuruyu yapan kişinin bilgileri."
        validate={() => {
          const next = {
            name: form.name.trim() ? undefined : "Ad soyadı yazın.",
            phone: digits(form.phone).length >= 10 ? undefined : "Telefonu alan koduyla, 10 haneli yazın.",
            district: form.district ? undefined : "İlçeyi seçin.",
          };
          setErrors(next);
          // false blocks without a message: the fields show their own errors.
          return !next.name && !next.phone && !next.district;
        }}
      >
        <Field label="Ad soyad" htmlFor={`${id}-name`} error={errors.name}>
          <Input
            id={`${id}-name`}
            autoComplete="name"
            value={form.name}
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => {
              set({ name: e.target.value });
              setErrors((x) => ({ ...x, name: undefined }));
            }}
          />
        </Field>
        <Field label="Cep telefonu" htmlFor={`${id}-phone`} error={errors.phone}>
          <Input
            id={`${id}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Örneğin 0532 123 45 67"
            value={form.phone}
            aria-invalid={Boolean(errors.phone)}
            onChange={(e) => {
              set({ phone: e.target.value });
              setErrors((x) => ({ ...x, phone: undefined }));
            }}
          />
        </Field>
        <Field label="Oturduğu ilçe" error={errors.district}>
          <Combobox
            title="İlçe"
            options={districts}
            value={form.district}
            onValueChange={(district) => {
              set({ district });
              setErrors((x) => ({ ...x, district: undefined }));
            }}
          />
        </Field>
      </WizardStep>
      <WizardStep
        title="İşyeri"
        description="Ruhsat alınacak işyeri."
        validate={async () => {
          if (!form.shop.trim()) return "İşyeri adını yazın.";
          if (digits(form.taxNo).length !== 10) return "Vergi numarası 10 haneli olmalı.";
          await wait(600); // the lookup that shows the button's loading state
          return form.taxNo.endsWith("0000")
            ? "Bu vergi numarasıyla kayıtlı bir işyeri bulunamadı."
            : undefined;
        }}
      >
        <Field label="İşyeri adı" htmlFor={`${id}-shop`}>
          <Input id={`${id}-shop`} value={form.shop} onChange={(e) => set({ shop: e.target.value })} />
        </Field>
        <Field label="Vergi numarası" htmlFor={`${id}-tax`}>
          <Input
            id={`${id}-tax`}
            inputMode="numeric"
            maxLength={10}
            placeholder="10 rakam"
            value={form.taxNo}
            onChange={(e) => set({ taxNo: digits(e.target.value) })}
          />
        </Field>
      </WizardStep>
      <WizardStep
        title="Onay"
        description="Bilgileri kontrol edin ve gönderin."
        validate={() => (form.consent ? undefined : "Göndermek için onay kutusunu işaretleyin.")}
      >
        <DescriptionList divided labelWidth="8rem" className="rounded-lg border px-4">
          <DescriptionItem label="Ad soyad">{form.name}</DescriptionItem>
          <DescriptionItem label="Telefon">{form.phone}</DescriptionItem>
          <DescriptionItem label="İlçe">{form.district}</DescriptionItem>
          <DescriptionItem label="İşyeri">{form.shop}</DescriptionItem>
          <DescriptionItem label="Vergi no" mono>
            {form.taxNo}
          </DescriptionItem>
        </DescriptionList>
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${id}-consent`}
            checked={form.consent}
            onCheckedChange={(checked) => set({ consent: checked === true })}
          />
          <Label htmlFor={`${id}-consent`} className="text-sm leading-snug">
            Bilgilerin doğruluğunu onaylıyor, KVKK aydınlatma metnini okuduğumu kabul ediyorum.
          </Label>
        </div>
      </WizardStep>
    </Wizard>
  );
}

/** The demo accounts that the search and the filters let through. */
function matchAccounts(query: string, f: FilterValues) {
  const apps = (f.app as string[] | undefined) ?? [];
  return accounts.filter(
    (a) =>
      a.name.toLocaleLowerCase("tr-TR").includes(query.trim().toLocaleLowerCase("tr-TR")) &&
      (!f.status || a.status === f.status) &&
      (apps.length === 0 || apps.includes(a.app)) &&
      (!f.group || a.group === f.group) &&
      (!f.locked || a.locked),
  );
}

const people = [
  { name: "Ayşe Yılmaz", city: "Ankara", job: "Mimar" },
  { name: "Ayşe Yılmaz", city: "Antalya", job: "Öğretmen" },
  { name: "Ayşe Yılmaz", city: "İzmir", job: "Mimar" },
  { name: "Mehmet Demir", city: "Ankara", job: "Harita mühendisi" },
  { name: "Mehmet Demir", city: "Trabzon", job: "Muhasebeci" },
];

const peopleFacets: FilterFacet[] = [
  { id: "city", label: "Şehir", type: "text", maxLength: 40 },
  { id: "job", label: "Meslek", type: "text", maxLength: 40 },
];

/** Whether a text of the list starts with what was typed. */
const startsWith = (text: string, typed: FilterValue) =>
  text.toLocaleLowerCase("tr-TR").startsWith(
    String(typed ?? "")
      .trim()
      .toLocaleLowerCase("tr-TR"),
  );

/** RelativeTime, FilterBar, FilterChip, TagInput, Stepper, Wizard and TreeView. */
export function BasicsPage() {
  const [filters, setFilters] = useState<string[]>(["open"]);
  const [level, setLevel] = useState("all");
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState("");
  const [accountFilters, setAccountFilters] = useState<FilterValues>({ status: "active" });
  const shownAccounts = useMemo(() => matchAccounts(query, accountFilters), [accountFilters, query]);
  const [joinedQuery, setJoinedQuery] = useState("");
  const [joinedFilters, setJoinedFilters] = useState<FilterValues>({ app: ["e-Belediye"] });
  const joinedCount = matchAccounts(joinedQuery, joinedFilters).length;
  const [personQuery, setPersonQuery] = useState("");
  const [personFilters, setPersonFilters] = useState<FilterValues>({});
  const shownPeople = people.filter(
    (person) =>
      startsWith(person.name, personQuery) &&
      startsWith(person.city, personFilters.city) &&
      startsWith(person.job, personFilters.job),
  );
  const [tags, setTags] = useState(["ödeme", "mobil"]);
  const [emails, setEmails] = useState(["ayse.yilmaz@kentos.gov.tr"]);
  const [step, setStep] = useState(1);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>("src/api/client.ts");
  const [now] = useState(() => Date.now());

  return (
    <Page
      title="Temel parçalar"
      description="Listelerde, filtre çubuklarında ve sihirbazlarda tekrar tekrar kullanılan küçük bileşenler: kendini güncelleyen göreli zaman, filtre çubuğu ve çipleri, etiket alanı, adım göstergesi ve ağaç görünümü."
    >
      <Demo
        title="Göreli zaman"
        description="“3 dk önce” gibi yazar ve kendini günceller; tüm örnekler tek bir saati paylaşır (15 saniyede bir, sekme görünürken). Üzerine gelince tam tarih ve saat görünür. live={false} ilk çizimdeki hâlinde dondurur."
        className="grid gap-2 text-sm"
        code={`<RelativeTime date={issue.lastSeen} />
<RelativeTime date={deploy.at} tooltip={false} />`}
      >
        {[
          ["Son olay", now - 20_000],
          ["İlk görülme", now - 7 * minute],
          ["Son yayın", now - 5 * 60 * minute],
          ["Atanma", now - 3 * 24 * 60 * minute],
          ["Oluşturulma", now - 80 * 24 * 60 * minute],
          ["Planlı bakım", now + 2 * 60 * minute],
        ].map(([label, at]) => (
          <div key={label} className="flex items-baseline justify-between gap-6">
            <span className="text-muted-foreground">{label}</span>
            <RelativeTime date={at as number} />
          </div>
        ))}
      </Demo>

      <Demo
        title="Filtre çipleri"
        description="Listenin üstündeki aç–kapa filtreler. type=&quot;multiple&quot; bağımsız filtreler, type=&quot;single&quot; seçeneklerden biri için. Grup tek sekme durağıdır, ok tuşlarıyla gezilir. Tek başına FilterChip bir aç–kapa düğmesidir; menu ile açılır menü tetikleyicisi olur."
        className="grid gap-4"
        code={`<FilterChipGroup type="multiple" value={filters} onValueChange={setFilters} aria-label="Durum">
  <FilterChipItem value="open" count={42}>Açık</FilterChipItem>
  <FilterChipItem value="regressed" icon={BugIcon} count={3}>Geri dönen</FilterChipItem>
</FilterChipGroup>

<FilterChip selected={mine} onClick={() => setMine(!mine)} icon={UserIcon}>Bana atanan</FilterChip>
<FilterChip menu selected>Platform: Android</FilterChip>`}
      >
        <FilterChipGroup type="multiple" value={filters} onValueChange={setFilters} aria-label="Durum">
          <FilterChipItem value="open" count={42}>
            Açık
          </FilterChipItem>
          <FilterChipItem value="regressed" icon={BugIcon} count={3}>
            Geri dönen
          </FilterChipItem>
          <FilterChipItem value="ignored" count={118}>
            Yok sayılan
          </FilterChipItem>
          <FilterChipItem value="resolved">Çözülen</FilterChipItem>
        </FilterChipGroup>
        <FilterChipGroup
          type="single"
          value={level}
          onValueChange={(v) => v && setLevel(v)}
          aria-label="Seviye"
        >
          <FilterChipItem value="all">Tümü</FilterChipItem>
          <FilterChipItem value="error">Hata</FilterChipItem>
          <FilterChipItem value="warning">Uyarı</FilterChipItem>
          <FilterChipItem value="info">Bilgi</FilterChipItem>
        </FilterChipGroup>
        <div className="flex flex-wrap gap-2">
          <FilterChip selected={mine} onClick={() => setMine(!mine)} icon={UserIcon}>
            Bana atanan
          </FilterChip>
          <FilterChip menu icon={SmartphoneIcon}>
            Platform
          </FilterChip>
          <FilterChip menu selected>
            Sürüm: 1.4.2
          </FilterChip>
          <FilterChip disabled>Devre dışı</FilterChip>
        </div>
      </Demo>

      <Demo
        title="Filtre çubuğu"
        description="Bir listenin üstündeki arama ve filtreler tek satırda: her boyut bir çiptir. Boştaki çip yalnızca adını, uygulanmış çip değerini de yazar (“Durum: Aktif”) ve kendi × düğmesiyle kaldırılır; satırın kendisi neyin uygulandığının özetidir. Uzun listeler arama kutusuyla açılır, type=&quot;multiple&quot; birden çok seçim, type=&quot;toggle&quot; aç–kapa. Masaüstünde açılır menü, telefonda alt sayfa; telefonda çipler arama alanının altında tek satırda yana kayar. searchDelay sunucu aramalarında yazmayı bekler; summary sonuç sayısını ekran okuyucuya da duyurur."
        className="grid gap-3"
        code={`<FilterBar
  search={query}
  onSearchChange={setQuery}
  searchDelay={300}
  searchPlaceholder="Ad veya e-posta ara"
  facets={[
    { id: "status", label: "Durum", icon: CircleDotIcon, options: [{ value: "active", label: "Aktif" }, …] },
    { id: "app", label: "Uygulama", icon: AppWindowIcon, type: "multiple", options: apps },
    { id: "group", label: "Grup", icon: UsersIcon, options: groups },
    { id: "locked", label: "Kilitli", icon: LockIcon, type: "toggle" },
  ]}
  values={filters}
  onValuesChange={setFilters}
  summary={\`\${formatNumber(total)} kullanıcı\`}
/>`}
      >
        <FilterBar
          search={query}
          onSearchChange={setQuery}
          searchPlaceholder="Ad ara"
          facets={accountFacets}
          values={accountFilters}
          onValuesChange={setAccountFilters}
          summary={`${shownAccounts.length} kullanıcı`}
        />
        <ul className="card divide-y text-sm">
          {shownAccounts.length ? (
            shownAccounts.map((a) => (
              <li key={a.name} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="font-medium text-strong">{a.name}</span>
                <span className="truncate text-muted-foreground">{a.app}</span>
              </li>
            ))
          ) : (
            <li className="px-4 py-6 text-center text-muted-foreground">
              Bu filtrelerle eşleşen kullanıcı yok.
            </li>
          )}
        </ul>
      </Demo>

      <Demo
        title="Filtre çubuğu: bitişik"
        description="joined, arama alanını ve çipleri aradaki boşluk olmadan tek bir denetim olarak çizer: tek çerçeve, ince çizgilerle ayrılmış köşesiz çipler. Masaüstünde çipler alanın yanında, telefonda altında yana kayan bir satırdadır. Arama alanı olmayan çubukta çipler yine tek çerçevededir. “Filtreleri temizle” masaüstünde çerçevenin yanında durur, telefonda “Temizle” adıyla çiplerin satırının sonundadır; sonuç sayısı çerçevenin dışında kalır. searchMaxLength alanın alacağı en çok karakteri sınırlar. Uygulama aramayı kırpılmış saklasa da alan yazılan boşluğu korur."
        className="grid gap-3"
        code={`<FilterBar
  joined
  search={query}
  onSearchChange={(text) => setQuery(text.trim())}
  searchMaxLength={100}
  searchPlaceholder="Ad ara"
  facets={facets}
  values={filters}
  onValuesChange={setFilters}
  summary={\`\${formatNumber(total)} kullanıcı\`}
/>

<FilterBar joined facets={facets.slice(0, 2)} values={filters} onValuesChange={setFilters} />`}
      >
        <FilterBar
          joined
          search={joinedQuery}
          onSearchChange={(text) => setJoinedQuery(text.trim())}
          searchMaxLength={100}
          searchPlaceholder="Ad ara"
          facets={accountFacets}
          values={joinedFilters}
          onValuesChange={setJoinedFilters}
          summary={`${joinedCount} kullanıcı`}
        />
        <FilterBar
          joined
          facets={accountFacets.slice(0, 2)}
          values={joinedFilters}
          onValuesChange={setJoinedFilters}
        />
      </Demo>

      <Demo
        title="Filtre çubuğu: yazılan filtre"
        description="type=&quot;text&quot; çubuğun kendisinde küçük bir alandır: seçenekleri sayılamayan ve seçmekten çabuk yazılan bir değer için, örneğin aynı adlı kişileri ayıran şehir. Adı hep görünür, yazılan arkasında durur; genişliği yazarken değişmez, yer daralınca satır kaymadan önce kısalır. Tab bir sonraki alana geçer, Escape ve × alanı boşaltır. searchDelay bu alanlarda da yazmanın bitmesini bekler."
        className="grid gap-3"
        code={`<FilterBar
  joined
  search={query}
  onSearchChange={setQuery}
  searchDelay={300}
  searchPlaceholder="Ad ara"
  facets={[
    { id: "city", label: "Şehir", type: "text", maxLength: 40 },
    { id: "job", label: "Meslek", type: "text", maxLength: 40 },
  ]}
  values={filters}
  onValuesChange={setFilters}
/>`}
      >
        <FilterBar
          joined
          search={personQuery}
          onSearchChange={setPersonQuery}
          searchDelay={300}
          searchPlaceholder="Kişi ara"
          facets={peopleFacets}
          values={personFilters}
          onValuesChange={setPersonFilters}
          summary={`${shownPeople.length} kişi`}
        />
        <FilterBar
          label="Ayrı duran filtreler"
          facets={peopleFacets}
          values={personFilters}
          onValuesChange={setPersonFilters}
        />
      </Demo>

      <Demo
        title="Etiket alanı"
        description="Serbest metinden etiketler: Enter ya da virgül ekler, virgül veya satırla ayrılmış bir liste yapıştırınca her biri eklenir. Boş alanda Backspace son etiketi seçer, ikinci Backspace siler. Aynı etiket (büyük–küçük harf farkı gözetmeden) ikinci kez eklenmez. validate bir hata cümlesi döndürürse etiket eklenmez. Bilinen bir listeden seçim için MultiSelect kullanın."
        className="grid w-full max-w-lg gap-4"
        code={`<TagInput value={tags} onValueChange={setTags} placeholder="Etiket ekleyin" max={8} />

<TagInput
  value={emails}
  onValueChange={setEmails}
  placeholder="E-posta adresleri"
  validate={(t) => (isEmail(t) ? undefined : \`“\${t}” geçerli bir e-posta adresi değil.\`)}
/>`}
      >
        <TagInput
          value={tags}
          onValueChange={setTags}
          placeholder="Etiket ekleyin"
          max={8}
          aria-label="Etiketler"
        />
        <TagInput
          value={emails}
          onValueChange={setEmails}
          placeholder="E-posta adresleri"
          aria-label="Bildirim alıcıları"
          validate={(t) => (isEmail(t) ? undefined : `“${t}” geçerli bir e-posta adresi değil.`)}
        />
      </Demo>

      <Demo
        title="Adımlar"
        description="Çok adımlı akışlar: kurulum sihirbazı, içe aktarma. current'tan önceki adımlar tamamlanmış sayılır; state ile tek tek değiştirilebilir (hata). Telefonda yatay adımların yalnızca daireleri kalır, şu anki adımın başlığı ve açıklaması altta yazar. Dikey adımlar şu anki adımın altında içerik gösterebilir."
        className="grid w-full gap-8"
        code={`<Stepper current={step}>
  <Step title="Proje" description="Ad ve platform" />
  <Step title="SDK" description="Paketi kurun" state={failed ? "error" : undefined} />
  <Step title="İlk olay" />
  <Step title="Bildirimler" />
</Stepper>

<Stepper orientation="vertical" current={step}>
  <Step title="SDK'yı kurun">…</Step>
</Stepper>`}
      >
        <Stepper current={step} label="Proje kurulumu">
          <Step title="Proje" description="Ad ve platform" />
          <Step title="SDK" description="Paketi kurun" state={failed && step === 1 ? "error" : undefined} />
          <Step title="İlk olay" description="Bağlantıyı doğrulayın" />
          <Step title="Bildirimler" />
        </Stepper>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
            Geri
          </Button>
          <Button size="sm" disabled={step === 4} onClick={() => setStep((s) => s + 1)}>
            İleri
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setFailed((f) => !f)}>
            {failed ? "Hatayı kaldır" : "SDK adımında hata"}
          </Button>
        </div>
        <Stepper orientation="vertical" current={step} label="Proje kurulumu (dikey)" className="max-w-md">
          <Step title="Proje oluşturun" description="Ad, platform ve ekip">
            <p className="text-muted-foreground">e-Belediye · .NET · Bilgi İşlem</p>
          </Step>
          <Step title="SDK'yı kurun" description="Sentry .NET SDK'sını ekleyin">
            <code className="block rounded-md bg-(--surface-muted) px-3 py-2 font-mono text-xs">
              dotnet add package Sentry.AspNetCore
            </code>
          </Step>
          <Step title="İlk olayı gönderin" description="Bağlantıyı doğrulayın">
            <p className="text-muted-foreground">
              Uygulamada bir hata oluşturun; birkaç saniye içinde burada görünür.
            </p>
          </Step>
          <Step title="Bildirimleri açın">
            <p className="text-muted-foreground">Yeni hatalar için e-posta ve Slack.</p>
          </Step>
        </Stepper>
      </Demo>

      <Demo
        title="Sihirbaz"
        description="Uzun ya da adımları birbirine bağlı formlar için: adım başına doğrulamalı çok adımlı form. validate mesaj döndürürse İleri durur ve mesaj düğmelerin üstünde görünür; false döndürürse alanlar kendi hatasını gösterir; async olursa düğme yüklenir (İşyeri adımı). Geçmeyen adımda odak ilk hatalı alana gider; son hata düzelince adımın mesajı da kalkar. Geçilen adımlara Stepper'dan dönülebilir; yeni adımda odak başlığa gider. Son adım Gönder: onComplete bitince sihirbazın yerine SuccessState gelir ve odak onun başlığına geçer (autoFocus), çünkü formla birlikte odak da kaybolur. Telefonda Stepper yerine “Adım 1 / 3”, adım başlığı ve ince bir ilerleme çubuğu görünür; düğmeler yarı yarıya bölünür ve kaydırma alanının altına yapışır."
        className="grid w-full"
        code={`<Wizard
  value={step}
  onValueChange={setStep}
  label="Ruhsat başvurusu"
  onComplete={async () => {
    await submit(form);
    setReference("2026-000123");
  }}
>
  <WizardStep
    title="Başvuran"
    description="Başvuruyu yapan kişinin bilgileri."
    validate={() => {
      const next = validatePerson(form);
      setErrors(next);
      return !next.name && !next.phone; // false: alanlar kendi hatasını gösterir
    }}
  >
    <Field label="Ad soyad" htmlFor="name" error={errors.name}>
      <Input id="name" value={form.name} onChange={…} />
    </Field>
    …
  </WizardStep>
  <WizardStep
    title="İşyeri"
    validate={async () => {
      if (!form.shop.trim()) return "İşyeri adını yazın.";
      return (await findTaxpayer(form.taxNo)) ? undefined : "Vergi numarası bulunamadı.";
    }}
  >
    …
  </WizardStep>
  <WizardStep
    title="Onay"
    validate={() => (form.consent ? undefined : "Göndermek için onay kutusunu işaretleyin.")}
  >
    <DescriptionList divided>…</DescriptionList>
    <Checkbox … />
  </WizardStep>
</Wizard>

{reference ? (
  <SuccessState
    autoFocus
    title="Başvurunuz alındı"
    reference={{ label: "Takip no", value: reference }}
    actions={<Button variant="outline" onClick={reset}>Yeni başvuru</Button>}
  >
    …
  </SuccessState>
) : null}`}
      >
        <PermitWizard />
      </Demo>

      <Demo
        title="Sihirbaz: ikinci adım"
        description="İkinci adımdan başlayan örnek (defaultValue ya da value={1}): ilerleme çubuğu yarıda, Geri görünür ve Stepper'da ilk adım tamamlanmış, tıklanabilir. Telefonda kaydırma alanının kendi yüksekliği olduğu için düğmeler alanın altında yapışık kalır; ekran kenarına değil bu alanın altına yapışması için sarmalayıcıda --wizard-bottom: 0px verilir."
        className="grid w-full"
        code={`<div className="relative [--wizard-bottom:0px] max-md:h-[26rem] max-md:overflow-y-auto">
  <Wizard value={step} onValueChange={setStep} label="Ruhsat başvurusu" onComplete={submit}>
    <WizardStep title="Başvuran">…</WizardStep>
    <WizardStep title="İşyeri" description="Ruhsat alınacak işyeri.">…</WizardStep>
    <WizardStep title="Onay">…</WizardStep>
  </Wizard>
</div>`}
      >
        <div className="relative w-full max-md:h-[26rem] max-md:overflow-y-auto max-md:rounded-md max-md:border max-md:px-3 max-md:pt-3 max-md:[--wizard-bottom:0px]">
          <PermitWizard
            startAt={1}
            initial={{ name: "Ayşe Yılmaz", phone: "0532 123 45 67", district: "Çankaya" }}
          />
        </div>
      </Demo>

      <Demo
        title="Ağaç görünümü"
        description="Açılır dallar: kaynak dosyalar, ekipler, iç içe kategoriler. Tek sekme durağıdır: yukarı–aşağı oklar görünen öğelerde gezer, sağ ok dalı açar ya da içine girer, sol ok kapatır ya da üst öğeye çıkar, Home/End uçlara gider, * kardeş dalların hepsini açar, bir harf yazmak o harfle başlayan öğeye atlar, Enter seçer. Seçilenin yanında anlatıldığı bir ağaçta selectOnFocus tuşların geldiği öğeyi hemen seçer."
        className="flex w-full flex-wrap items-start gap-3"
        code={`<TreeView
  label="Kaynak dosyalar"
  nodes={[{ id: "src", label: "src", icon: FolderIcon, children: [
    { id: "src/main.tsx", label: "main.tsx", icon: FileCodeIcon, aside: "12" },
  ] }]}
  defaultExpanded={["src"]}
  selected={selected}
  onSelect={(node) => setSelected(node.id)}
  selectOnFocus
/>`}
      >
        <div className="card grow basis-72 p-1.5 sm:max-w-72">
          <TreeView
            label="Kaynak dosyalar"
            nodes={files}
            defaultExpanded={["src", "src/api"]}
            selected={selected}
            onSelect={(node) => setSelected(node.id)}
            selectOnFocus
          />
        </div>
        <div className="flex items-start gap-2 text-sm">
          <span className="text-muted-foreground">Seçili:</span>
          {selected ? (
            <Badge variant="secondary" shape="square" className="font-mono">
              {selected}
            </Badge>
          ) : (
            "—"
          )}
        </div>
      </Demo>

      <Demo
        title="Ağaç görünümü: işaret kutuları"
        description="checkable her öğeye bir işaret kutusu koyar; değer işaretli yaprakların kimlikleridir. Dal kutusu, kullanılabilir yapraklarının hepsi işaretliyse işaretli, bir kısmıysa yarım görünür; ona basmak hepsini işaretler ya da kaldırır. Kullanılamayan yapraklar (disabled) durumlarını korur, nedenleri aside'da yazar. Boşluk tuşu kutuyu değiştirir, Enter dalı açar ya da yaprağı işaretler; yaprak satırına basmak da işaretler. Arama sürerken dal kutusu yine bütün dalın ne kadarının işaretli olduğunu gösterir, ona basmak ise yalnız görünen yaprakları değiştirir. Telefonda izin adı ile kodu iki satıra iner."
        className="grid w-full max-w-2xl grid-cols-1"
        code={`<SearchInput value={query} onValueChange={setQuery} placeholder="İzin ara" aria-label="İzin ara" />
<TreeView
  label="Rolün izinleri"
  nodes={[{ id: "ruhsat", label: "Ruhsat", children: [{ id: "ruhsat.basvuru", label: "Başvurular", children: [
    { id: "ruhsat.basvuru.listele", label: "Başvuruları listele", code: "ruhsat.basvuru.listele" },
    { id: "ruhsat.basvuru.sil", label: "Başvuruyu sil", code: "ruhsat.basvuru.sil", disabled: true,
      aside: <Badge variant="neutral" shape="square" icon={LockIcon}>Yalnız yönetici</Badge> },
  ] }] }]}
  checkable
  checked={checked}
  onCheckedChange={setChecked}
  query={query}
  empty={<EmptyState icon={SearchXIcon} title="Eşleşen izin yok">Başka bir sözcükle arayın.</EmptyState>}
/>`}
      >
        <PermissionEditor />
      </Demo>

      <Demo
        title="Ağaç görünümü: arama"
        description="query ağacı filtreler: her sözcük öğenin metninde, kodunda, keywords'ünde ya da bir üst öğesinde geçmelidir; Türkçe harf ve büyük-küçük farkı gözetilmez. Eşleşenlerin üst öğeleri kalır, eşleşen bir dalın bütün alt ağacı görünür, eşleşmeye giden dallar açılır ve sözcükler işaretlenir. Aramayı temizlemek ağacı önceki açık hâline döndürür. sections en üstteki öğeleri başlık gibi ayırır: birkaç büyük kümesi olan uzun bir ağaç için. Hiçbir şey eşleşmezse empty gösterilir; ya da filterTree ile sonucu önceden bilip kendi boş durumunuzu çizersiniz (bu örnekte olduğu gibi)."
        className="grid w-full max-w-2xl grid-cols-1"
        code={`const shown = filterTree(nodes, query);

<SearchInput value={query} onValueChange={setQuery} placeholder="İzin ara" aria-label="İzin ara" />
{shown.length === 0 ? (
  <EmptyState icon={SearchXIcon} title="Eşleşen izin yok">…</EmptyState>
) : (
  <TreeView label="İzinlerim" nodes={nodes} query={query} sections />
)}`}
      >
        <HeldPermissions />
      </Demo>
    </Page>
  );
}
