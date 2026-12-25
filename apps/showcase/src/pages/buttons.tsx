import { ActionMenu, type MenuEntry } from "@kentos/components/common/action-menu";
import { ButtonGroup, SplitButton } from "@kentos/components/common/button-group";
import { DisabledReason } from "@kentos/components/common/disabled-reason";
import { PageAction, PageActionMenu, PageActionSeparator } from "@kentos/components/layout/page";
import { Button } from "@kentos/components/ui/button";
import { Label } from "@kentos/components/ui/label";
import { Switch } from "@kentos/components/ui/switch";
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  EllipsisIcon,
  FileCodeIcon,
  FileIcon,
  LinkIcon,
  PlayIcon,
  PlusIcon,
  PrinterIcon,
  RefreshCwIcon,
  SaveIcon,
  ScrollTextIcon,
  SettingsIcon,
  Trash2Icon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Demo, Page } from "../demo";

function copyLink() {
  navigator.clipboard.writeText(window.location.href).then(
    () => toast("Bağlantı kopyalandı"),
    () => toast("Bağlantı kopyalanamadı"),
  );
}

const downloads: MenuEntry[] = [
  { label: "Betik", icon: FileCodeIcon, onSelect: () => toast("Betik indiriliyor") },
  { label: "Günlük", icon: ScrollTextIcon, onSelect: () => toast("Günlük indiriliyor") },
];

const others: MenuEntry[] = [
  { label: "Kopyasını oluştur", icon: CopyIcon, onSelect: () => toast("Kopyası oluşturuldu") },
  { label: "Arşivle", icon: ArchiveIcon, onSelect: () => toast("Arşivlendi") },
];

/** Buttons: variants, sizes and icons. */
export function ButtonsPage() {
  const [saving, setSaving] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [approved, setApproved] = useState(false);
  const obstacle = approved ? undefined : "Önce bir sürümü onaylayın.";
  const run = () => {
    setSaving(true);
    setTimeout(() => setSaving(false), 1800);
  };
  return (
    <Page
      title="Düğmeler"
      description="Düğme çeşitleri, boyutları ve simgeli düğmeler."
      showHeader={false}
      actions={
        <>
          <PageAction icon={RefreshCwIcon} label="Yenile" onClick={() => toast("Sayfa yenilendi")} />
          <PageAction icon={DownloadIcon} label="Dışa aktar" onClick={() => toast("Dışa aktarma başladı")} />
          <PageActionSeparator />
          <PageActionMenu icon={EllipsisIcon} label="Diğer işlemler" hideLabel>
            <PageAction icon={LinkIcon} label="Bağlantıyı kopyala" onClick={copyLink} />
            <PageAction icon={PrinterIcon} label="Yazdır" onClick={() => window.print()} />
          </PageActionMenu>
          <PageAction
            icon={PlusIcon}
            label="Yeni kayıt"
            variant="default"
            onClick={() => toast("Yeni kayıt açıldı")}
          />
        </>
      }
    >
      <p className="max-w-3xl text-muted-foreground text-sm leading-relaxed">
        Bir sayfada tek bir birincil düğme olur; diğer eylemler <code className="font-mono">outline</code> ya
        da <code className="font-mono">ghost</code> kullanır. Düğme metni eylemi söyler ("Kaydet", "Hatayı
        çöz"); "Tamam" ya da "Gönder" gibi belirsiz metinlerden kaçının. Yükseklikler yoğunluk seçimine uyar;
        dokunmatik ekranlarda en az 36-44 piksel kalır.
      </p>
      <Demo
        title="Varyantlar"
        description="default birincil eylemdir; destructive geri alınamaz işlemler (silme) içindir."
        code={`<Button>Kaydet</Button>
<Button variant="soft">Yanındaki işlem</Button>
<Button variant="secondary">İkincil</Button>
<Button variant="outline">Vazgeç</Button>
<Button variant="ghost">Daha fazla</Button>
<Button variant="destructive">Sil</Button>
<Button variant="link">Belgeleri aç</Button>`}
      >
        <Button>Kaydet</Button>
        <Button variant="soft">Yanındaki işlem</Button>
        <Button variant="secondary">İkincil</Button>
        <Button variant="outline">Vazgeç</Button>
        <Button variant="ghost">Daha fazla</Button>
        <Button variant="destructive">Sil</Button>
        <Button variant="link">Belgeleri aç</Button>
      </Demo>
      <Demo
        title="Boyutlar"
        description="sm araç çubukları ve tablolar, lg öne çıkan eylemler içindir."
        code={`<Button size="xs">Çok küçük</Button>
<Button size="sm">Küçük</Button>
<Button>Varsayılan</Button>
<Button size="lg">Büyük</Button>`}
      >
        <Button size="xs">Çok küçük</Button>
        <Button size="sm">Küçük</Button>
        <Button>Varsayılan</Button>
        <Button size="lg">Büyük</Button>
      </Demo>
      <Demo
        title="Simgeli düğmeler"
        description="Simgeler lucide-react'tan gelir ve boyutu düğmeye göre ayarlanır. Yalnız simge olan düğmelerde aria-label zorunludur."
        code={`<Button><PlusIcon />Proje oluştur</Button>
<Button variant="outline" size="sm"><DownloadIcon />CSV</Button>
<Button variant="ghost" size="icon" aria-label="Ayarlar"><SettingsIcon /></Button>
<Button variant="outline" size="icon-sm" aria-label="Sil"><Trash2Icon /></Button>`}
      >
        <Button>
          <PlusIcon />
          Proje oluştur
        </Button>
        <Button variant="outline" size="sm">
          <DownloadIcon />
          CSV
        </Button>
        <Button variant="ghost" size="icon" aria-label="Ayarlar">
          <SettingsIcon />
        </Button>
        <Button variant="outline" size="icon-sm" aria-label="Sil">
          <Trash2Icon />
        </Button>
        <Button variant="secondary" size="icon-lg" aria-label="Onayla">
          <CheckIcon />
        </Button>
      </Demo>
      <Demo
        title="Yükleniyor durumu"
        description="loading düğmeyi kilitler, simgenin yerine dönen bir gösterge koyar ve aria-busy ekler. Düğmede simge varsa gösterge onun yerine geçer; loadingText verilirse metin de değişir."
        code={`<Button loading={saving} onClick={save}>Kaydet</Button>
<Button loading={saving} loadingText="Kaydediliyor…"><SaveIcon />Kaydet</Button>
<Button variant="outline" loading>Yenile</Button>
<Button disabled>Kaydet</Button>
<Button asChild variant="link" disabled={!page}><Link to={page}>Sayfası</Link></Button>`}
      >
        <Button loading={saving} onClick={run}>
          Kaydet
        </Button>
        <Button loading={saving} loadingText="Kaydediliyor…" onClick={run}>
          <SaveIcon />
          Kaydet
        </Button>
        <Button variant="outline" size="sm" loading={saving} onClick={run}>
          <RefreshCwIcon />
          Yenile
        </Button>
        <Button disabled>Devre dışı</Button>
        <Button asChild variant="link">
          <a href="#/input">Bağlantı olarak</a>
        </Button>
        <Button asChild variant="link" disabled>
          <a href="#/input">Devre dışı bağlantı</a>
        </Button>
      </Demo>
      <Demo
        title="Devre dışı düğmenin nedeni"
        description="Şimdilik kullanılamayan düğme nedenini söyler: üzerine gelince, klavyeyle odaklanınca, basınca ya da dokununca. Ekran okuyucu nedeni adından sonra okur. Düğme soluktur ve bir şey yapmaz, ama Tab ile ulaşılır; açılıp kapanınca odak üzerinde kalır. Menü açan bir düğmenin menüsü de açılmaz. ToolbarButton (disabledReason) ve PageAction (description) bunu kendiliğinden yapar."
        code={`const obstacle = approved ? undefined : "Önce bir sürümü onaylayın.";

<DisabledReason reason={obstacle}>
  <Button onClick={run}><PlayIcon />Çalıştır</Button>
</DisabledReason>

// Yalnız simge: ipucunda adı da yazar
<DisabledReason reason={obstacle} label="Yazdır">
  <Button variant="outline" size="icon" aria-label="Yazdır" onClick={print}><PrinterIcon /></Button>
</DisabledReason>

// Menü: düğmesinin çevresinde de olur, menünün çevresinde de
<ActionMenu entries={downloads} title="İndir">
  <DisabledReason reason={obstacle}>
    <Button variant="outline">İndir<ChevronDownIcon /></Button>
  </DisabledReason>
</ActionMenu>
<DisabledReason reason={obstacle} label="Diğer işlemler">
  <ActionMenu entries={others} title="Diğer işlemler">
    <Button variant="ghost" size="icon" aria-label="Diğer işlemler"><EllipsisIcon /></Button>
  </ActionMenu>
</DisabledReason>`}
      >
        <DisabledReason reason={obstacle}>
          <Button onClick={() => toast("Çalıştırıldı")}>
            <PlayIcon />
            Çalıştır
          </Button>
        </DisabledReason>
        <DisabledReason reason={obstacle} label="Yazdır">
          <Button
            variant="outline"
            size="icon"
            aria-label="Yazdır"
            onClick={() => toast("Yazıcıya gönderildi")}
          >
            <PrinterIcon />
          </Button>
        </DisabledReason>
        <DisabledReason reason={obstacle}>
          <Button asChild variant="link">
            <a href="#/toolbar">Sürümün sayfası</a>
          </Button>
        </DisabledReason>
        <ActionMenu entries={downloads} title="İndir">
          <DisabledReason reason={obstacle}>
            <Button variant="outline">
              İndir
              <ChevronDownIcon />
            </Button>
          </DisabledReason>
        </ActionMenu>
        <DisabledReason reason={obstacle} label="Diğer işlemler">
          <ActionMenu entries={others} title="Diğer işlemler">
            <Button variant="ghost" size="icon" aria-label="Diğer işlemler">
              <EllipsisIcon />
            </Button>
          </ActionMenu>
        </DisabledReason>
        <div className="flex items-center gap-2.5">
          <Switch id="approved" checked={approved} onCheckedChange={setApproved} />
          <Label htmlFor="approved">Sürüm onaylandı</Label>
        </div>
      </Demo>
      <Demo
        title="Düğme grubu"
        description="Birlikte çalışan düğmeler tek bir kontrol gibi çizilir: kenarlıklar birleşir, yalnız dış köşeler yuvarlak kalır. Dikey de dizilebilir."
        code={`<ButtonGroup>
  <Button variant="outline" size="icon-sm" aria-label="Uzaklaş"><ZoomOutIcon /></Button>
  <Button variant="outline" size="sm" className="tabular">%{zoom}</Button>
  <Button variant="outline" size="icon-sm" aria-label="Yakınlaş"><ZoomInIcon /></Button>
</ButtonGroup>
<ButtonGroup orientation="vertical">…</ButtonGroup>`}
      >
        <ButtonGroup>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Uzaklaş"
            disabled={zoom <= 50}
            onClick={() => setZoom((z) => z - 25)}
          >
            <ZoomOutIcon />
          </Button>
          <Button variant="outline" size="sm" className="w-16 tabular" onClick={() => setZoom(100)}>
            %{zoom}
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Yakınlaş"
            disabled={zoom >= 200}
            onClick={() => setZoom((z) => z + 25)}
          >
            <ZoomInIcon />
          </Button>
        </ButtonGroup>
        <ButtonGroup>
          <Button variant="outline" size="sm">
            <ChevronLeftIcon />
            Önceki
          </Button>
          <Button variant="outline" size="sm">
            Sonraki
            <ChevronRightIcon />
          </Button>
        </ButtonGroup>
        <ButtonGroup orientation="vertical">
          <Button variant="outline" size="icon-sm" aria-label="Yukarı taşı">
            <ArrowUpIcon />
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Aşağı taşı">
            <ArrowDownIcon />
          </Button>
        </ButtonGroup>
      </Demo>
      <Demo
        title="Bölünmüş düğme"
        description="Ana eylem solda, seçenekleri sağdaki okla açılan menüde. Menü masaüstünde açılır liste, telefonda alttan açılan sayfadır."
        code={`<SplitButton
  label="Kaydet"
  icon={SaveIcon}
  onClick={save}
  loading={saving}
  entries={[
    { label: "Kaydet ve yeni ekle", icon: PlusIcon, onSelect: saveAndNew },
    { label: "Taslak olarak kaydet", icon: FileIcon, onSelect: saveDraft },
    { type: "separator" },
    { label: "Değişiklikleri at", icon: Trash2Icon, variant: "destructive", onSelect: discard },
  ]}
/>`}
      >
        <SplitButton
          label="Kaydet"
          icon={SaveIcon}
          onClick={() => toast.success("Kaydedildi")}
          entries={[
            {
              label: "Kaydet ve yeni ekle",
              icon: PlusIcon,
              onSelect: () => toast("Kaydedildi, yeni kayıt açıldı"),
            },
            { label: "Taslak olarak kaydet", icon: FileIcon, onSelect: () => toast("Taslak kaydedildi") },
            { type: "separator" },
            {
              label: "Değişiklikleri at",
              icon: Trash2Icon,
              variant: "destructive",
              onSelect: () => toast("Değişiklikler atıldı"),
            },
          ]}
        />
        <SplitButton
          variant="outline"
          size="sm"
          label="Dışa aktar"
          icon={DownloadIcon}
          onClick={() => toast("CSV indiriliyor")}
          menuLabel="Biçim seç"
          entries={[
            { label: "CSV", onSelect: () => toast("CSV indiriliyor") },
            { label: "JSON", onSelect: () => toast("JSON indiriliyor") },
            { label: "Excel", onSelect: () => toast("Excel indiriliyor") },
          ]}
        />
        <SplitButton
          label="Yayınla"
          loading={saving}
          loadingText="Yayınlanıyor…"
          onClick={run}
          entries={[{ label: "Yayını zamanla", onSelect: () => toast("Zamanlama açıldı") }]}
        />
      </Demo>
    </Page>
  );
}
