// kit-lint-ignore-file hex-colour: the colour of an institution is a value
import { AppearancePanel } from "@kentos/components/common/appearance-panel";
import { ColorPicker } from "@kentos/components/common/color-picker";
import { Field } from "@kentos/components/common/field";
import {
  type Appearance,
  onAppearanceChange,
  restoreAppearance,
  setAppearance,
  setBrandColor,
  useAppearance,
} from "@kentos/components/lib/theme";
import { Button } from "@kentos/components/ui/button";
import { useEffect, useState } from "react";
import { Demo, Page } from "../demo";

/** The appearance choices and how applications wire them. */
export function ThemingPage() {
  const { appearance, resolved, resetAppearance } = useAppearance();
  return (
    <Page
      title="Görünüm ve temalar"
      description={
        <>
          Kullanıcı sekiz seçimle arayüzü kendine göre ayarlar. Her seçim{" "}
          <code className="font-mono">&lt;html&gt;</code> üzerinde bir sınıftır (
          <code className="font-mono">dark</code>, <code className="font-mono">font-inter</code>,{" "}
          <code className="font-mono">density-compact</code>, <code className="font-mono">radius-soft</code>,{" "}
          <code className="font-mono">accent-teal</code>, <code className="font-mono">elevation-raised</code>)
          ve tokenları değiştirir; bileşenlerde ek bir şey gerekmez.
        </>
      }
    >
      <Demo
        title="Görünüm paneli"
        description="AppearancePanel bütün seçimleri sunar; bir yan panele, diyaloğa ya da ayar sayfasına koyun."
        className="grid gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]"
        code={`import { AppearancePanel } from "@kentos/components/common/appearance-panel";

<Sheet open={open} onOpenChange={setOpen}>
  <SheetContent side="right">
    <SheetTitle>Görünüm</SheetTitle>
    <AppearancePanel className="px-(--panel-p) pb-6" />
  </SheetContent>
</Sheet>`}
      >
        <AppearancePanel className="card p-4" />
        <div className="grid content-start gap-3 text-sm">
          <p className="font-semibold">Geçerli seçimler</p>
          <pre className="whitespace-pre-wrap rounded-md bg-sunken p-3 font-mono text-xs wrap-anywhere">
            {JSON.stringify({ ...appearance, resolved }, null, 2)}
          </pre>
          <div>
            <Button variant="outline" size="sm" onClick={resetAppearance}>
              Varsayılanlara dön
            </Button>
          </div>
        </div>
      </Demo>
      <Demo
        title="Uygulamaya bağlama"
        description="Seçimler localStorage'da saklanır. theme-init.js ilk boyamadan önce sınıfları uygular; böylece sayfa yanlış temada parlamaz. Anahtar her iki tarafta aynı olmalıdır."
        code={`<!-- index.html, <head> içinde -->
<script src="/theme-init.js" data-storage-key="benim-uygulamam-gorunum"></script>

// main.tsx, render etmeden önce
import { configureAppearance } from "@kentos/components/lib/theme";
configureAppearance({ storageKey: "benim-uygulamam-gorunum" });

// Herhangi bir bileşende
const { appearance, resolved, setAppearance } = useAppearance();
setAppearance({ mode: "dark", accent: "teal" });`}
      >
        <p className="text-muted-foreground text-sm">
          theme-init.js paketin <code className="font-mono">src/theme-init.js</code> dosyasıdır; uygulamanın{" "}
          <code className="font-mono">public/</code> klasörüne kopyalanır.
        </p>
      </Demo>
      <BrandColor />
      <Demo
        title="Uygulamanın kararları"
        description="Bazı seçimler kullanıcıya kalmaz. defaults, uygulamanın hangi görünümle açılacağını söyler; choices, kullanıcıya hangi değerlerin sunulacağını. Tek değer kalan seçim panelde hiç görünmez ve daha önce saklanan değer de geçmez. Aynı değerleri theme-init.js etiketine de yazın ki ilk boyama doğru olsun."
        code={`configureAppearance({
  storageKey: "benim-uygulamam-gorunum",
  brandColor: "#7a1f3d",
  defaults: { density: "compact", elevation: "flat" },
  choices: { accent: ["brand"], font: ["jakarta", "plex"] },
});

<!-- index.html -->
<script
  src="/theme-init.js"
  data-storage-key="benim-uygulamam-gorunum"
  data-brand-color="#7a1f3d"
  data-defaults='{"density":"compact","elevation":"flat"}'
  data-choices='{"accent":["brand"],"font":["jakarta","plex"]}'
></script>`}
      >
        <p className="text-muted-foreground text-sm">
          Bu örnekte herkes kurumun rengini görür, iki yazı tipinden birini seçer ve sıkı yoğunlukla başlar;
          kalan seçimler kullanıcınındır.
        </p>
      </Demo>
      <KeptElsewhere />
    </Page>
  );
}

const brandSwatches = [
  { value: "#7a1f3d", name: "Bordo" },
  { value: "#c8102e", name: "Kırmızı" },
  { value: "#f07d00", name: "Turuncu" },
  { value: "#ffd500", name: "Sarı" },
  { value: "#00573f", name: "Koyu yeşil" },
  { value: "#00a3ad", name: "Turkuaz" },
  { value: "#0033a0", name: "Mavi" },
  { value: "#6a1b9a", name: "Mor" },
];

/** One colour for the whole interface, as a municipality would give it. */
function BrandColor() {
  const [color, setColor] = useState<string | null>(
    () => document.documentElement.style.getPropertyValue("--brand-seed") || null,
  );
  const choose = (next: string | null) => {
    setColor(next);
    setBrandColor(next);
    setAppearance({ accent: next ? "brand" : "navy" });
  };
  return (
    <Demo
      title="Kurum rengi"
      description="Kurumun tek rengi verilir; düğme, bağlantı, menü, seçili satır ve koyu temanın zeminleri ondan türetilir. Yazılar her renkte okunur: açık bir renk (sarı gibi) düğmede koyulaşır, sıcak renkler koyu temada sakinleşir ki uyarılar öne çıksın. Durum renkleri (başarı, uyarı, hata) hiç değişmez. Renk derlemede bilinmiyorsa sunucudan gelince setBrandColor ile verilir; tarayıcı sonraki açılış için saklar."
      className="grid content-start gap-(--form-gap)"
      code={`import { configureAppearance, setBrandColor } from "@kentos/components/lib/theme";

// Derlemede bilinen renk
configureAppearance({ storageKey: "benim-uygulamam-gorunum", brandColor: "#7a1f3d" });

// Kurum bilgisi sunucudan gelince
setBrandColor(institution.color);`}
    >
      <Field label="Kurumun rengi" className="max-w-xs">
        <ColorPicker
          value={color}
          onValueChange={choose}
          swatches={brandSwatches}
          placeholder="Renk seçin"
          clearable
        />
      </Field>
      <p className="text-muted-foreground text-sm">Seçtiğiniz renk bütün vitrine uygulanır.</p>
    </Demo>
  );
}

/** The two calls of an application that keeps the appearance in its own user settings. */
function KeptElsewhere() {
  const { appearance } = useAppearance();
  const [saved, setSaved] = useState<Partial<Appearance>[]>([]);
  useEffect(() => onAppearanceChange((_, chosen) => setSaved((list) => [chosen, ...list].slice(0, 3))), []);
  return (
    <Demo
      title="Sunucuda saklama"
      description="Seçim kullanıcıyla her bilgisayara gelsin diye uygulama onu kendi kullanıcı ayarlarında tutabilir: onAppearanceChange her değişikliği bildirir, restoreAppearance oturum açılınca kayıtlı değeri uygular. Yalnızca kullanıcının seçtikleri saklanır; gerisi uygulamayı izler, örneğin kurum rengi sonradan verildiğinde. Geri yükleme dinleyicileri çağırmaz, tarayıcıdaki kopyayı da günceller."
      className="grid content-start gap-3 text-sm"
      code={`import { onAppearanceChange, restoreAppearance } from "@kentos/components/lib/theme";

// Oturum açılınca
const saved = await loadSetting("appearance"); // uygulamanın kendi çağrısı
if (saved !== undefined) restoreAppearance(saved);

// Her değişiklikte, son tıklamadan kısa süre sonra
const stop = onAppearanceChange((_, chosen) => saveSoon("appearance", chosen));`}
    >
      <p className="font-semibold">Kaydedilecek değerler</p>
      {saved.length ? (
        <pre className="min-w-0 whitespace-pre-wrap rounded-md bg-sunken p-3 font-mono text-xs [overflow-wrap:anywhere]">
          {saved.map((value) => JSON.stringify(value)).join("\n")}
        </pre>
      ) : (
        <p className="text-muted-foreground">
          Yukarıdaki panelde bir seçimi değiştirin; sunucuya gidecek değer burada görünür.
        </p>
      )}
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => restoreAppearance({ mode: appearance.mode, density: "compact", accent: "teal" })}
        >
          Kayıtlı değeri uygula (sıkı, petrol)
        </Button>
      </div>
    </Demo>
  );
}
